import "server-only";
import { z } from "zod";
import type { CompanionMatchPref, Prisma, User } from "@prisma/client";
import { assertParent } from "./access";
import { HttpError } from "./api";
import { canReview } from "./booking-state";
import { BRAND, service } from "./catalog";
import { db } from "./db";
import { firstName, fmtDay } from "./format";
import { notifyFamily, notifyOther } from "./notifications";
import { STAMPS, meanRating, needsFollowUp, overallFromAxes } from "./review-rules";
import { contactOf } from "./phone";

const stars = z.number().int().min(1).max(5);
export const reviewSchema = z.object({
  bookingId: z.string(),
  parentSentiment: z.enum(["WARM", "GOOD", "NOT_COMFORTABLE"]).optional(),
  axes: z.object({ punctuality: stars, empathy: stars, navigation: stars, reportClarity: stars, communication: stars }).optional(),
  commentText: z.string().trim().max(1000).optional(),
  companionSafetyNote: z.string().trim().min(5, "please say a little more").max(1000).optional(),
  preference: z.enum(["NEUTRAL", "FAVORITE", "BACKUP", "DO_NOT_MATCH"]).optional(),
  privateReason: z.string().trim().max(500).optional(),
});
export type ReviewInput = z.infer<typeof reviewSchema>;

/** The public rating is always recounted from the reviews themselves, never nudged. */
export async function recountRating(tx: Prisma.TransactionClient, companionId: string) {
  const rows = await tx.visitReview.findMany({ where: { companionId, overallRating: { not: null } }, select: { overallRating: true } });
  const rating = meanRating(rows.map((r) => r.overallRating!));
  await tx.companionProfile.update({ where: { id: companionId }, data: { rating, reviewCount: rows.length } });
  return { rating, reviewCount: rows.length };
}

export async function submitReview(user: User, d: ReviewInput, saveVoice?: () => Promise<string | undefined>) {
  const b = await db.booking.findUnique({ where: { id: d.bookingId }, include: { parent: true, companion: { include: { user: true } } } });
  if (!b) throw new HttpError(404, "Visit not found.");
  if (user.role === "COMPANION") {
    if (b.companion?.userId !== user.id) throw new HttpError(403, "That visit is not yours.");
  } else await assertParent(user, b.parentId);
  if (!canReview(b.status) || !b.companionId || !b.companion) throw new HttpError(400, "A visit can be reviewed once it is finished.");
  const key = { bookingId_reviewerRole: { bookingId: b.id, reviewerRole: user.role } };
  const base = { bookingId: b.id, parentId: b.parentId, companionId: b.companionId, reviewerRole: user.role };

  if (user.role === "COMPANION") {
    if (!d.companionSafetyNote) throw new HttpError(400, "Please write what you noticed.");
    const note = { companionSafetyNote: d.companionSafetyNote, opsResolvedAt: null, opsNote: null };
    const review = await db.visitReview.upsert({ where: key, create: { ...base, ...note }, update: note });
    await notifyOther(`${BRAND} Ops Desk`, `Home-safety note from ${user.name} about ${b.parent.fullName}: ${d.companionSafetyNote}`, { parentId: b.parentId, bookingId: b.id });
    return { review };
  }

  const overall = d.axes ? overallFromAxes(d.axes) : d.parentSentiment ? STAMPS.find((s) => s.id === d.parentSentiment)!.stars : null;
  if (overall === null) throw new HttpError(400, "Please choose a stamp or give a rating.");
  const voiceNoteUrl = await saveVoice?.(); // stored only once the review is known to be allowed
  const flagged = needsFollowUp(overall, d.parentSentiment);
  const data = {
    overallRating: overall, parentSentiment: d.parentSentiment ?? null, commentText: d.commentText || null, requiresOpsFollowUp: flagged, opsResolvedAt: null, opsNote: null,
    ...(voiceNoteUrl && { voiceNoteUrl }), ...d.axes,
  };
  const { review, rating } = await db.$transaction(async (tx) => {
    const review = await tx.visitReview.upsert({ where: key, create: { ...base, ...data }, update: data });
    return { review, rating: await recountRating(tx, b.companionId!) };
  });
  if (d.preference) await setPreference(user, b.parentId, b.companionId, d.preference, d.privateReason);
  if (flagged)
    await notifyOther(`${BRAND} Ops Desk`, `Quality follow-up: ${b.parent.fullName}'s ${service(b.serviceType).name.toLowerCase()} on ${fmtDay(b.scheduledAt)} was rated ${overall} by ${user.name}. Please call them.`, { parentId: b.parentId, bookingId: b.id });
  return { review, companion: rating };
}

/** DO_NOT_MATCH takes effect at once: upcoming visits with that companion go back to dispatch. */
export async function setPreference(user: User, parentId: string, companionId: string, preference: CompanionMatchPref, privateReason?: string) {
  const parent = await assertParent(user, parentId);
  const c = await db.companionProfile.findUnique({ where: { id: companionId }, include: { user: true } });
  if (!c) throw new HttpError(404, "Companion not found.");
  if (!(await db.booking.findFirst({ where: { parentId, companionId } }))) throw new HttpError(400, "You can choose this after a companion has been booked for you.");
  const freed = await db.$transaction(async (tx) => {
    await tx.companionPreference.upsert({
      where: { parentId_companionId: { parentId, companionId } },
      create: { parentId, companionId, preference, privateReason: privateReason || null },
      update: { preference, privateReason: privateReason || null },
    });
    if (preference !== "DO_NOT_MATCH") return 0;
    return (await tx.booking.updateMany({ where: { parentId, companionId, status: "ASSIGNED" }, data: { companionId: null, status: "PENDING", assignedAt: null } })).count;
  });
  if (freed) {
    await notifyFamily(parent, `We are choosing a different companion for ${firstName(parent.fullName)}'s next visit.`);
    // The companion is told only that the schedule changed.
    await notifyOther(contactOf(c.user), `Your schedule changed: ${freed} upcoming ${freed === 1 ? "visit has" : "visits have"} been moved to someone else.`);
  }
  return { preference, movedVisits: freed };
}
