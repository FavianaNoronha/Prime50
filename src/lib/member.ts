import "server-only";
import type { ParentProfile, User } from "@prisma/client";
import { redirect } from "next/navigation";
import { cache } from "react";
import { currentParent } from "./access";
import { requirePage } from "./auth";
import { sharedWith } from "./circle";
import { CITIES, service } from "./catalog";
import { db } from "./db";
import { firstName, fmtDay, fmtDayLong, fmtTime, istClock, istDate } from "./format";
import { engine } from "./ai/config";
import { canReview } from "./booking-state";
import { todaysChai } from "./chai";
import { toMedView } from "./meds";
import { weatherLine } from "./weather";
import { promptFor } from "./yaadein";
import { startCode } from "./start-code";
import type { SeniorProps } from "@/components/SeniorHome";

/** For every dashboard page: the signed-in person, their members and the one selected. */
export const memberContext = cache(async () => {
  const user = await requirePage("PAYER", "PARENT");
  return { user, ...(await currentParent(user)) };
});

/** Someone who was only invited to another family's circle goes there, not to "add a member". */
export async function goWithoutParent(user: User): Promise<never> {
  const [first] = user.role === "PAYER" ? await sharedWith(user.id) : [];
  redirect(first ? `/dashboard/shared/${first.parent.id}` : "/dashboard/members/new");
}

export async function withParent() {
  const ctx = await memberContext();
  if (!ctx.parent) return goWithoutParent(ctx.user);
  return { ...ctx, parent: ctx.parent };
}

export const nextVisit = (parentId: string) =>
  db.booking.findFirst({
    where: { parentId, status: { in: ["PENDING", "ASSIGNED", "EN_ROUTE", "IN_PROGRESS"] } }, orderBy: { scheduledAt: "asc" },
    include: { companion: { include: { user: true } } },
  });

/** The visit that may be on the map now: a companion travelling to the member or already with them. */
export async function liveVisit(parentId: string) {
  const b = await db.booking.findFirst({ where: { parentId, status: { in: ["EN_ROUTE", "IN_PROGRESS"] }, companionId: { not: null } }, orderBy: { scheduledAt: "desc" }, include: { companion: { include: { user: true } } } });
  return b && { id: b.id, status: b.status, companion: firstName(b.companion!.user.name) };
}

export async function seniorProps(user: User, parent: ParentProfile): Promise<SeniorProps> {
  const [b, rows, chai, weather, reply, last] = await Promise.all([
    nextVisit(parent.id),
    db.medication.findMany({ where: { parentId: parent.id, isActive: true }, orderBy: { name: "asc" } }),
    todaysChai(parent.id),
    weatherLine(parent.city),
    db.voiceReply.findFirst({ where: { postcard: { parentId: parent.id }, heardAt: null }, orderBy: { createdAt: "desc" } }),
    db.booking.findFirst({ where: { parentId: parent.id, companionId: { not: null }, scheduledAt: { gt: new Date(Date.now() - 30 * 86400_000) }, status: { in: ["COMPLETED", "REPORT_SENT"] } }, orderBy: { scheduledAt: "desc" }, include: { companion: { include: { user: true } }, reviews: true } }),
  ]);
  const meds = rows.map(toMedView), left = meds.filter((m) => !m.taken).length, hour = istClock().getUTCHours();
  const isToday = b && istDate(b.scheduledAt) === istDate();
  const lines = [
    `Good ${hour < 12 ? "morning" : hour < 17 ? "afternoon" : "evening"}, ${firstName(parent.fullName)}. It is ${fmtDayLong(new Date())}.`,
    weather && `In ${CITIES[parent.city].label.split(" (")[0]}: ${weather}`,
    meds.length ? (left ? `You have ${left} ${left === 1 ? "medicine" : "medicines"} left to take today.` : "All of today's medicines are taken.") : null,
    b && `${b.companion ? firstName(b.companion.user.name) : "Your companion"} is with you ${isToday ? "today" : `on ${fmtDayLong(b.scheduledAt)}`} at ${fmtTime(b.scheduledAt)}.`,
  ].filter((x): x is string => !!x);
  const toReview = last && canReview(last.status) && !last.reviews.some((r) => r.reviewerRole === user.role) ? last : null;
  return {
    chai: { done: chai?.checkedInAt ? { at: chai.checkedInAt.toISOString(), mood: chai.moodNote } : null, lines, weather: !!weather, note: reply && { id: reply.id, from: firstName(reply.fromName), text: reply.text, audioUrl: reply.audioUrl } },
    review: toReview && { bookingId: toReview.id, companion: firstName(toReview.companion!.user.name), when: fmtDay(toReview.scheduledAt) },
    yaadein: { prompt: promptFor(), canTranslate: engine() !== "local" },
    parentId: parent.id, own: user.role === "PARENT" || parent.relation === "Self", name: firstName(parent.fullName), meds, contactName: parent.emergencyContactName, contactPhone: parent.emergencyContactPhone,
    visit: b && {
      id: b.id, when: b.scheduledAt.toISOString(), where: b.hospitalOrLocation, service: service(b.serviceType).name, status: b.status,
      companion: b.companion && { name: b.companion.user.name, phone: b.companion.user.phone, qualification: b.companion.qualification, photo: b.companion.photoUrl },
      code: b.companion && ["ASSIGNED", "EN_ROUTE"].includes(b.status) && isToday ? startCode(b) : null, eta: b.etaAt && fmtTime(b.etaAt), note: b.helperNote,
    },
  };
}
