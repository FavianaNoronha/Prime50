import "server-only";
import { z } from "zod";
import { ServiceType, type ParentProfile, type User } from "@prisma/client";
import { db } from "../db";
import { HttpError } from "../api";
import { assertParent, parentsFor } from "../access";
import { needsRide } from "../rides";
import { graceApplies } from "../booking-rules";
import { activePlan } from "../bookings";
import { CITIES, CITY_KEYS, MIN_AGE, STATUS_LABEL, regionOf, service, servicePrice } from "../catalog";
import { firstName, fmtDate, fmtDateTime, istDate, list, money, parseJson } from "../format";
import { checkInChai } from "../chai";
import { rankCompanions } from "../match";
import { policeOk } from "../work-rules";
import { toMedView } from "../meds";
import { checkEligibility } from "../membership";
import { notifyFamily } from "../notifications";
import { analyzeScam } from "./scam";
import type { Card, Pending } from "./cards";
import { assertOffered, isOn } from "../switches";

export interface ToolCtx {
  user: User;
  /** The member selected on screen. Used when the person does not say who they mean. */
  parentId: string;
  /** Set by create_booking and trigger_sos_alert. Nothing happens until the person says yes. */
  propose: (p: Pending) => Promise<void>;
}
export interface ToolResult {
  data: unknown;
  card?: Card;
}

export async function recordScamCheck(parent: ParentProfile, text: string, callerNumber?: string) {
  const v = analyzeScam(text, callerNumber);
  // The warning itself is always given. Our team only calls back while Scam Shield is on.
  const needsHuman = v.level !== "LOW" && (await isOn("scam_shield", parent.city));
  if (needsHuman) {
    await db.scamCheckRequest.create({
      data: { parentId: parent.id, submittedText: text, callerNumber: callerNumber || null, aiRiskLevel: v.level, aiExplanation: [...v.reasons, v.advice].join(" ") },
    });
    if (v.level === "HIGH") await notifyFamily(parent, `Scam Shield: ${firstName(parent.fullName)} checked a message that looks like a scam. We told them not to reply or pay, and our team will call them.`);
  }
  const card: Card = { kind: "scam", level: v.level, headline: v.headline, reasons: v.reasons, advice: v.advice, callback: needsHuman };
  return { ...v, callback: needsHuman, card };
}

/** Finds the reports, medicines and records that best match a question. Search only: nothing is invented. */
export async function searchVault(parentId: string, question: string) {
  const [parent, bookings, meds, docs, vitals] = await Promise.all([
    db.parentProfile.findUniqueOrThrow({ where: { id: parentId } }),
    db.booking.findMany({ where: { parentId, report: { publishedToFamilyAt: { not: null } } }, include: { report: true }, orderBy: { scheduledAt: "desc" }, take: 25 }),
    db.medication.findMany({ where: { parentId, isActive: true } }),
    db.emergencyVaultDoc.findMany({ where: { parentId } }),
    db.vitalLog.findMany({ where: { parentId }, orderBy: { recordedAt: "desc" }, take: 5 }),
  ]);
  const q = question.toLowerCase();
  const stop = new Set("what when did does was were the and for with about last month week dad mom mum father mother his her their have has from this that you tell change changed medicine medication doctor show report".split(" "));
  const words = q.split(/[^a-z0-9]+/).filter((w) => w.length > 2 && !stop.has(w));
  const reports = bookings
    .map((b) => {
      const hay = `${b.report!.aiSummaryEn} ${b.report!.rawNotes} ${b.hospitalOrLocation}`.toLowerCase();
      return { b, score: words.filter((w) => hay.includes(w)).length };
    })
    .sort((a, z) => z.score - a.score || z.b.scheduledAt.getTime() - a.b.scheduledAt.getTime());
  const best = reports.filter((r) => r.score > 0 || !words.length);
  return {
    parent, docs, vitals, meds,
    /** False when no report mentions what was asked, so callers can say so instead of passing off a guess. */
    matched: best.length > 0,
    reports: (best.length ? best : reports).slice(0, 3).map(({ b }) => ({
      bookingId: b.id, date: fmtDate(b.scheduledAt), place: b.hospitalOrLocation, summary: b.report!.aiSummaryEn,
      medicines: parseJson<{ name: string; dosage: string; change: string; note?: string }[]>(b.report!.extractedMedsJson, []),
      redFlags: parseJson<string[]>(b.report!.redFlagsJson, []),
      followUp: b.report!.nextFollowUpDate ? fmtDate(b.report!.nextFollowUpDate) : null,
    })),
  };
}

const parentArg = z.string().optional().describe("Member id from the member list. Leave out to use the member selected on screen.");

function tool<S extends z.ZodObject>(description: string, schema: S, run: (a: z.infer<S>, ctx: ToolCtx, parent: () => Promise<ParentProfile>) => Promise<ToolResult>) {
  return {
    description, schema,
    run: async (raw: unknown, ctx: ToolCtx) => {
      const args = schema.parse(raw);
      const id = (args as { parentId?: string }).parentId || ctx.parentId;
      return run(args, ctx, () => assertParent(ctx.user, id)); // every member lookup is access-checked here
    },
  };
}

export const TOOLS = {
  check_50_plus_eligibility: tool(
    "Check whether someone qualifies for membership (50 or older) and get the benefits.",
    z.object({ age_or_dob: z.union([z.string(), z.number()]).describe("An age such as 62, or a date of birth as YYYY-MM-DD") }),
    async ({ age_or_dob }) => {
      const check = checkEligibility(age_or_dob);
      if (!check) throw new HttpError(400, "An age or a date of birth is needed.");
      const { age: years, eligible } = check;
      return {
        data: { age: years, eligible, minimumAge: MIN_AGE, benefits: ["Digital member card with emergency details", "Accompanied doctor visits", "Medicine tracker", "Scam Shield", "Club meetups"] },
        card: { kind: "eligibility", age: years, eligible },
      };
    },
  ),
  list_available_companions: tool(
    "Find verified companions near a member who are free on a date and speak a language.",
    z.object({ city: z.enum(CITY_KEYS).optional(), date: z.string().optional().describe("YYYY-MM-DD"), language: z.string().optional(), parentId: parentArg }),
    async ({ city, date, language }, _ctx, parent) => {
      const member = await parent();
      const where = city ?? member.city;
      const region = regionOf(where);
      const [prefs, all] = await Promise.all([db.companionPreference.findMany({ where: { parentId: member.id } }), db.companionProfile.findMany({
        where: { isActive: true, aadhaarVerified: true, policeVerified: true, city: { in: CITY_KEYS.filter((c) => regionOf(c) === region) } },
        include: { user: true, bookings: { where: { status: { in: ["ASSIGNED", "EN_ROUTE", "IN_PROGRESS"] } } } }, orderBy: { rating: "desc" },
      })]);
      // The family's private wishes are applied here and never mentioned in the answer.
      const free = rankCompanions({ city: where, languages: member.languages }, all.filter((c) => policeOk(c)), prefs)
        .map(({ c, favourite }) => ({ ...c, favourite }))
        .filter((c) => !language || c.languages.toLowerCase().includes(language.toLowerCase()))
        .filter((c) => !date || c.bookings.filter((b) => istDate(b.scheduledAt) === date).length < 2);
      const people = free.map((c) => ({ name: c.user.name, qualification: c.qualification, languages: c.languages, rating: c.rating, reviewCount: c.reviewCount, favourite: c.favourite }));
      return { data: { city: CITIES[where].label, count: people.length, people }, card: { kind: "companions", city: CITIES[where].label, people } };
    },
  ),
  create_booking: tool(
    "Draft a visit booking. This does NOT book: it shows the person a card with a Confirm button, and the visit is booked only after they confirm. Call it once you know the service, date, time and place.",
    z.object({
      parentId: parentArg,
      serviceType: z.enum(ServiceType),
      scheduledAt: z.iso.datetime({ offset: true, local: true }).describe("Date and time in IST, for example 2026-02-03T10:00:00+05:30"),
      hospitalOrLocation: z.string().min(2).max(160),
      specialNotes: z.string().max(500).optional().describe("Needs such as a wheelchair, fasting, or papers to carry"),
    }),
    async (a, ctx, getParent) => {
      const parent = await getParent();
      const at = new Date(/[zZ]|[+-]\d\d:?\d\d$/.test(a.scheduledAt) ? a.scheduledAt : `${a.scheduledAt}+05:30`);
      if (at.getTime() < Date.now() + 30 * 60_000) throw new HttpError(400, "That time has passed or is too soon. Ask for a time at least 30 minutes from now.");
      await assertOffered(a.serviceType, parent.city);
      const payer = await db.user.findUniqueOrThrow({ where: { id: parent.payerId } });
      const sub = await activePlan(payer.id);
      const amount = a.serviceType === "EMERGENCY_SUPPORT" && sub ? 0 : servicePrice(a.serviceType, payer.currency);
      const s = service(a.serviceType);
      const price = s.quote ? "Free assessment" : amount === 0 ? "Included in your plan"
        : sub && sub.creditsRemaining >= 1 ? `1 plan visit (${sub.creditsRemaining} left)` : `${money(amount, payer.currency)}, pay ${graceApplies(a.serviceType, !!sub) ? "after" : "before"} the visit`;
      const fare = needsRide(a.serviceType) ? ". The cab or auto fare is separate" : "";
      await ctx.propose({ type: "booking", parentId: parent.id, serviceType: a.serviceType, scheduledAt: at.toISOString(), hospitalOrLocation: a.hospitalOrLocation, specialNotes: a.specialNotes });
      const card: Card = { kind: "booking_draft", parentName: parent.fullName, service: s.name, when: fmtDateTime(at), where: a.hospitalOrLocation, notes: a.specialNotes, price: price + fare };
      return { data: { status: "DRAFT_WAITING_FOR_CONFIRMATION", ...card }, card };
    },
  ),
  get_today_medicines: tool(
    "List today's medicines for a member and which ones are already taken.",
    z.object({ parentId: parentArg }),
    async (_a, _ctx, getParent) => {
      const parent = await getParent();
      const meds = (await db.medication.findMany({ where: { parentId: parent.id, isActive: true }, orderBy: { name: "asc" } })).map(toMedView);
      return { data: { member: parent.fullName, meds }, card: { kind: "medicines", parentName: parent.fullName, meds } };
    },
  ),
  mark_medicine_taken: tool(
    "Mark one medicine as taken today. Use the id returned by get_today_medicines.",
    z.object({ medicationId: z.string() }),
    async ({ medicationId }, ctx) => {
      const med = await db.medication.findUnique({ where: { id: medicationId } });
      if (!med) throw new HttpError(404, "Medicine not found.");
      const parent = await assertParent(ctx.user, med.parentId);
      await db.medication.update({ where: { id: med.id }, data: { takenToday: true, takenOn: istDate() } });
      const meds = (await db.medication.findMany({ where: { parentId: parent.id, isActive: true }, orderBy: { name: "asc" } })).map(toMedView);
      return { data: { marked: `${med.name} ${med.dosage}` }, card: { kind: "medicines", parentName: parent.fullName, meds } };
    },
  ),
  submit_chai_checkin: tool(
    "Record the member's morning chai check-in, which tells the family all is well. Use it when they say they are having their chai or coffee, or that they are fine this morning.",
    z.object({ parentId: parentArg, moodNote: z.string().max(200).optional().describe("How they feel, in their own words") }),
    async ({ moodNote }, ctx, getParent) => {
      const p = await getParent();
      const { row, repeated } = await checkInChai(ctx.user, p, moodNote);
      return { data: { member: p.fullName, checkedInAt: fmtDateTime(row.checkedInAt!), repeated }, card: { kind: "chai", parentName: p.fullName, at: fmtDateTime(row.checkedInAt!), note: row.moodNote } };
    },
  ),
  analyze_scam_risk: tool(
    "Check a suspicious call, message, link or phone number for scams. Medium and high risk are also sent to our team for a call-back.",
    z.object({ messageOrPhone: z.string().min(3).max(4000), parentId: parentArg }),
    async ({ messageOrPhone }, _ctx, getParent) => {
      const { card, ...data } = await recordScamCheck(await getParent(), messageOrPhone);
      return { data, card };
    },
  ),
  query_health_vault: tool(
    "Search a member's visit reports, medicines, readings and emergency documents to answer a question. Answer only from what this returns, and give the visit date.",
    z.object({ question: z.string().min(2).max(500), parentId: parentArg }),
    async ({ question }, _ctx, getParent) => {
      const p = await getParent();
      const v = await searchVault(p.id, question);
      return {
        data: {
          member: p.fullName, matchedTheQuestion: v.matched, reports: v.reports,
          currentMedicines: v.meds.map((m) => `${m.name} ${m.dosage}, ${m.scheduleSlot.toLowerCase()}${m.changeNote ? ` (${m.changeNote})` : ""}`),
          recentReadings: v.vitals.map((x) => ({ date: fmtDate(x.recordedAt), bp: x.systolic ? `${x.systolic}/${x.diastolic}` : null, sugar: x.bloodSugar })),
          documents: v.docs.map((d) => `${d.title}${d.providerOrPolicyNo ? ` (${d.providerOrPolicyNo})` : ""}`),
          bloodGroup: p.bloodGroup, allergies: p.allergies, conditions: p.chronicConditions, preferredHospital: p.preferredHospital,
        },
        card: v.reports.length ? { kind: "vault", items: v.reports.slice(0, 2).map((r) => ({ title: `${r.place}, ${r.date}`, text: r.summary, bookingId: r.bookingId })) } : undefined,
      };
    },
  ),
  get_upcoming_visits: tool(
    "List a member's upcoming visits and their status.",
    z.object({ parentId: parentArg }),
    async (_a, _ctx, getParent) => {
      const p = await getParent();
      const rows = await db.booking.findMany({
        where: { parentId: p.id, status: { in: ["PENDING", "ASSIGNED", "EN_ROUTE", "IN_PROGRESS"] } }, orderBy: { scheduledAt: "asc" }, take: 5,
        include: { companion: { include: { user: true } } },
      });
      const items = rows.map((b) => ({ id: b.id, title: `${service(b.serviceType).name}, ${b.hospitalOrLocation}`, when: fmtDateTime(b.scheduledAt), status: b.companion ? `${STATUS_LABEL[b.status]}: ${b.companion.user.name}` : "Choosing a companion" }));
      return { data: { member: p.fullName, visits: items }, card: items.length ? { kind: "visits", items } : undefined };
    },
  ),
  trigger_sos_alert: tool(
    "Prepare an emergency alert when someone may be in danger. It shows a large confirm button, and the alert goes out only after they press it. Always tell them to call 112 too.",
    z.object({ parentId: parentArg, reason: z.string().max(300).optional() }),
    async ({ reason }, ctx, getParent) => {
      const p = await getParent();
      await ctx.propose({ type: "sos", parentId: p.id, reason });
      return { data: { status: "WAITING_FOR_CONFIRMATION" }, card: { kind: "sos_draft", parentName: p.fullName } };
    },
  ),
};
export type ToolName = keyof typeof TOOLS;

export async function runTool(name: string, args: unknown, ctx: ToolCtx): Promise<ToolResult & { error?: boolean }> {
  const t = TOOLS[name as ToolName];
  if (!t) return { data: { error: "Unknown tool" }, error: true };
  try {
    return await t.run(args, ctx);
  } catch (e) {
    if (e instanceof HttpError) return { data: { error: e.message }, error: true };
    if (e instanceof z.ZodError) return { data: { error: e.issues.map((i) => `${i.path.join(".")}: ${i.message}`).join("; ") }, error: true };
    throw e;
  }
}

export const toolSchemas = () =>
  (Object.keys(TOOLS) as ToolName[]).map((name) => {
    const { $schema: _drop, ...schema } = z.toJSONSchema(TOOLS[name].schema, { io: "input" }) as Record<string, unknown>;
    return { name, description: TOOLS[name].description, schema: schema as { type: "object"; [k: string]: unknown } };
  });

export async function describeMembers(user: User) {
  return (await parentsFor(user)).map((p) => ({ id: p.id, name: p.fullName, relation: p.relation, age: p.age, city: CITIES[p.city].label, languages: list(p.languages), preferredHospital: p.preferredHospital }));
}
