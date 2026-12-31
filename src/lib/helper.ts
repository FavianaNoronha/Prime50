import "server-only";
import { z } from "zod";
import type { CompanionProfile, User } from "@prisma/client";
import { HttpError } from "./api";
import { BRAND } from "./catalog";
import { db } from "./db";
import { fmtDate, firstName, istDate, istDayStart } from "./format";
import { ANSWERS } from "./lesson-answers";
import { LESSONS } from "./lessons";
import { notifyOps, notifyOther } from "./notifications";
import { contactOf } from "./phone";
import { removeUpload, saveUpload, seal, unseal } from "./storage";
import { ALL_DAY, PAPERS, PAPER_KINDS, isAccount, isIfsc, isUpi, worksAt, type PaperKind } from "./work-rules";
import { weekFrom } from "./pay-rules";
import { readRules } from "./pay";
import { letGo } from "./let-go";
import { roughly, type Point } from "./zones";

export const mine = (user: User) => db.companionProfile.findUniqueOrThrow({ where: { userId: user.id } });
/** Somebody who applied by themselves and has not been let in yet. */
export const stillApplying = (c: Pick<CompanionProfile, "appliedAt" | "approvedAt">) => !!c.appliedAt && !c.approvedAt;

export async function startState(c: CompanionProfile) {
  const [papers, lessons] = await Promise.all([db.helperPaper.findMany({ where: { companionId: c.id }, orderBy: { createdAt: "desc" } }), db.helperLesson.findMany({ where: { companionId: c.id } })]);
  const newest = Object.fromEntries(PAPER_KINDS.map((k) => [k, papers.find((p) => p.kind === k)])) as Record<PaperKind, (typeof papers)[number] | undefined>;
  const passed = new Set(lessons.map((l) => l.lesson));
  const missing = [...PAPER_KINDS.filter((k) => !newest[k] || newest[k]!.status === "REFUSED").map((k) => PAPERS[k].name.toLowerCase()), ...LESSONS.filter((l) => !passed.has(l.id)).map((l) => `the lesson “${l.title}”`)];
  return { newest, passed, missing };
}

export async function addPaper(user: User, kind: PaperKind, file: File) {
  const c = await mine(user), fileUrl = await saveUpload(file, kind === "PHOTO" ? "image" : "document");
  // Only what is needed is kept: a new paper replaces one that was not approved yet.
  const old = await db.helperPaper.findMany({ where: { companionId: c.id, kind, status: { not: "APPROVED" } } });
  await db.$transaction([db.helperPaper.deleteMany({ where: { id: { in: old.map((o) => o.id) } } }), db.helperPaper.create({ data: { companionId: c.id, kind, fileUrl } })]);
  for (const o of old) await removeUpload(o.fileUrl);
  if (!stillApplying(c) || c.submittedAt) await notifyOps(`${user.name} sent a new paper: ${PAPERS[kind].name.toLowerCase()}. Please check it under Companions.`);
}

const FLAG = { IDENTITY: { aadhaarVerified: true }, POLICE: { policeVerified: true }, TRAINING: { credentialChecked: true }, PHOTO: {} } as const;
export async function checkPaper(staff: User, id: string, ok: boolean, note?: string, until?: string) {
  const p = await db.helperPaper.findUnique({ where: { id }, include: { companion: { include: { user: true } } } });
  if (!p) throw new HttpError(404, "That paper is not here any more.");
  if (!ok && !note) throw new HttpError(400, "Please say what is wrong, so they can fix it.");
  const expires = ok && p.kind === "POLICE" && until ? new Date(`${until}T23:59:59+05:30`) : null;
  if (expires && (expires < new Date() || expires.getTime() > Date.now() + 5 * 366 * 86400_000)) throw new HttpError(400, "Please check the date the certificate runs out.");
  const name = PAPERS[p.kind as PaperKind].name.toLowerCase();
  const older = ok ? await db.helperPaper.findMany({ where: { companionId: p.companionId, kind: p.kind, status: "APPROVED", id: { not: id } } }) : [];
  await db.$transaction(async (tx) => {
    const done = await tx.helperPaper.updateMany({ where: { id, status: "WAITING" }, data: { status: ok ? "APPROVED" : "REFUSED", note: note || null, checkedBy: staff.name, checkedAt: new Date() } });
    if (!done.count) throw new HttpError(409, "Someone has already checked this paper.");
    await tx.helperPaper.deleteMany({ where: { id: { in: older.map((o) => o.id) } } });
    if (ok) await tx.companionProfile.update({ where: { id: p.companionId }, data: { ...FLAG[p.kind as PaperKind], ...(p.kind === "POLICE" && { policeVerifiedAt: new Date(), policeExpiresAt: expires }), ...(p.kind === "PHOTO" && { photoUrl: p.fileUrl }) } });
  });
  for (const o of older) await removeUpload(o.fileUrl);
  if (!ok) await notifyOther(contactOf(p.companion.user), `Please send this again in ${BRAND}: ${name}. ${note}`);
}

export async function passLesson(user: User, lesson: string, answers: number[]) {
  const right = ANSWERS[lesson];
  if (!right) throw new HttpError(404, "That lesson is not here.");
  if (right.length !== answers.length || right.some((r, i) => r !== answers[i])) throw new HttpError(400, "Not quite. Please read the points again and try once more.");
  const c = await mine(user), key = { companionId: c.id, lesson };
  await db.helperLesson.upsert({ where: { companionId_lesson: key }, create: key, update: {} });
}

export async function submitApplication(user: User) {
  const c = await mine(user), { missing } = await startState(c);
  if (missing.length) throw new HttpError(400, `Still needed: ${missing.join(", ")}.`);
  const first = await db.companionProfile.updateMany({ where: { id: c.id, submittedAt: null }, data: { submittedAt: new Date() } });
  if (first.count) await notifyOps(`${user.name} has finished their application and is waiting for your checks. See Companions.`);
}

/** What stops our desk from letting this person start. Empty when they may. */
export async function whyNotYet(c: CompanionProfile) {
  const out = [!c.aadhaarVerified && "ID check", !c.policeVerified && "police check", !c.credentialChecked && "qualification"].filter(Boolean) as string[];
  if (stillApplying(c)) { const { passed } = await startState(c); if (!c.photoUrl) out.push("approved photo"); if (passed.size < LESSONS.length) out.push("lessons"); }
  return out;
}

export const hoursSchema = z.object({ workDays: z.array(z.coerce.number().int().min(0).max(6)).min(1, "please choose at least one day"), workFrom: z.number().int().min(0).max(1410), workTo: z.number().int().min(30).max(ALL_DAY) });
export async function setHours(user: User, d: z.infer<typeof hoursSchema>) {
  if (d.workTo - d.workFrom < 60) throw new HttpError(400, "The end must be at least an hour after the start.");
  await notGuaranteed(user);
  await db.companionProfile.update({ where: { userId: user.id }, data: { ...d, week: null, workDays: [...new Set(d.workDays)].sort().join(",") } });
}
const notGuaranteed = async (user: User) => { if ((await mine(user)).workType === "GUARANTEED") throw new HttpError(400, "You have a guaranteed minimum, so your days are fixed. Please ask our desk to change them, or add leave."); };
export const slotsSchema = z.object({ picks: z.array(z.string().regex(/^[0-6]-\d$/)).min(1, "please choose at least one slot").max(42) });
export async function setSlots(user: User, picks: string[]) {
  await notGuaranteed(user);
  const hours = weekFrom(await readRules(), picks);
  if (!hours.week) throw new HttpError(400, "Please choose at least one slot.");
  await db.companionProfile.update({ where: { userId: user.id }, data: hours });
}
/** Roughly where they set out from. Kept to about 100 metres, and empty takes it away. */
export const setBase = (user: User, at: Point | null) => { const p = at && roughly(at); return db.companionProfile.update({ where: { userId: user.id }, data: { baseLat: p?.lat ?? null, baseLng: p?.lng ?? null } }); };
export const leaveSchema = z.object({ fromDay: z.iso.date("please choose the first day"), toDay: z.iso.date("please choose the last day"), sick: z.boolean().optional() });
export async function addLeave(user: User, d: z.infer<typeof leaveSchema>) {
  if (d.toDay < d.fromDay || d.fromDay < istDate()) throw new HttpError(400, "Please check the two dates.");
  const c = await mine(user), from = new Date(`${d.fromDay}T00:00:00+05:30`), to = new Date(new Date(`${d.toDay}T00:00:00+05:30`).getTime() + 86400_000);
  if (to.getTime() - from.getTime() > 90 * 86400_000) throw new HttpError(400, "For more than 90 days, please talk to our desk.");
  if (d.sick && d.fromDay > istDate(new Date(Date.now() + 86400_000))) throw new HttpError(400, "For days later than tomorrow, please add planned leave.");
  const visits = await db.booking.findMany({ where: { companionId: c.id, status: { in: ["ASSIGNED", "EN_ROUTE"] }, scheduledAt: { gte: from, lt: to } }, include: { parent: true }, orderBy: { scheduledAt: "asc" } });
  const onTheWay = visits.find((v) => v.status === "EN_ROUTE");
  if (onTheWay) throw new HttpError(409, `You are on the way to ${firstName(onTheWay.parent.fullName)}. Please call our desk, so someone else can go.`);
  const { noticeDays } = await readRules(), first = visits[0];
  if (first && !d.sick && d.fromDay < istDate(new Date(Date.now() + noticeDays * 86400_000))) throw new HttpError(409, `You have already accepted a visit with ${firstName(first.parent.fullName)} on ${fmtDate(first.scheduledAt)}. We need ${noticeDays} days to find someone else. If you are ill, choose “I am ill”. For anything else, please ask our desk under Help.`);
  await db.helperLeave.create({ data: { ...d, companionId: c.id } });
  // The leave is saved first, so nobody offers the same person their own visit again.
  for (const v of visits) await letGo(v, user.name);
  if (d.sick) await notifyOps(`${user.name} is ill until ${fmtDate(new Date(`${d.toDay}T12:00:00+05:30`))}.${visits.length ? ` ${visits.length === 1 ? "1 visit needs" : `${visits.length} visits need`} someone else.` : ""}`);
  return { moved: visits.length };
}
export const dropLeave = async (user: User, id: string) => db.helperLeave.deleteMany({ where: { id, companion: { userId: user.id } } });

export const bankSchema = z.discriminatedUnion("kind", [
  z.object({ kind: z.literal("UPI"), holder: z.string().trim().min(2, "please enter the name on the account").max(80), upi: z.string().trim().refine(isUpi, "please check the UPI ID. It looks like name@bank") }),
  z.object({ kind: z.literal("BANK"), holder: z.string().trim().min(2, "please enter the name on the account").max(80), account: z.string().transform((s) => s.replace(/\s/g, "")).refine(isAccount, "please check the account number"), ifsc: z.string().transform((s) => s.trim().toUpperCase()).refine(isIfsc, "please check the IFSC. It has 11 letters and numbers") }),
]);
export async function setBank(user: User, d: z.infer<typeof bankSchema>) {
  const c = await mine(user), hint = d.kind === "UPI" ? `UPI, ending ${d.upi.slice(-4)}` : `Account ending ${d.account.slice(-4)}`;
  const data = { sealed: seal(Buffer.from(JSON.stringify(d))).toString("base64"), hint, holder: d.holder }, before = await db.helperBank.findUnique({ where: { companionId: c.id } });
  await db.helperBank.upsert({ where: { companionId: c.id }, create: { ...data, companionId: c.id }, update: data });
  // Changing where money goes is what a thief would do first, so the owner always hears of it.
  if (before) await notifyOther(contactOf(user), `Your payout details in ${BRAND} were changed (${hint}). If this was not you, please call our desk now.`);
}
export const openBank = (sealed: string) => JSON.parse(unseal(Buffer.from(sealed, "base64")).toString()) as z.infer<typeof bankSchema>;

/** Leave that still matters, for choosing who is free. */
export const comingLeave = () => ({ leave: { where: { toDay: { gte: istDate(istDayStart()) } } } });
export { worksAt };
