// Rules checked through the real API and database. The numbers match the test list in the build plan.
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import type { BookingStatus, ParentProfile } from "@prisma/client";
import { agent, as, day, db, type Go } from "./http";

let rohan: Go, clara: Go, meera: Go, admin: Go, sharmila: Go, savio: Go, suresh: Go;
let mum: ParentProfile, joseph: ParentProfile;
const companion = (email: string) => db.companionProfile.findFirstOrThrow({ where: { user: { email: `${email}@demo.prime50.in` } } });
const visit = async (parent: ParentProfile, status: BookingStatus, companionId?: string, inDays = 20) =>
  db.booking.create({ data: { parentId: parent.id, payerId: parent.payerId, companionId, status, serviceType: "OPD_ESCORT", scheduledAt: new Date(Date.now() + inDays * 864e5), hospitalOrLocation: "Test Hospital", priceAmount: 999, currency: "INR" } });
const five = { punctuality: 5, empathy: 5, navigation: 5, reportClarity: 5, communication: 5 };

beforeAll(async () => {
  [rohan, clara, meera, admin, sharmila, savio, suresh] = await Promise.all(["rohan", "clara", "meera", "admin", "sharmila", "savio", "suresh"].map(as));
  mum = await db.parentProfile.findFirstOrThrow({ where: { fullName: "Meera Pai" } });
  joseph = await db.parentProfile.findFirstOrThrow({ where: { fullName: "Joseph Fernandes" } });
});
afterAll(() => db.$disconnect());

it("2. an expired employer code is refused at booking", async () => {
  await db.corporateAccount.create({ data: { companyName: "Old Co", contactEmail: "a@example.com", benefitCode: "OLD-CODE", seatsTotal: 5, expiresAt: new Date(Date.now() - 1000) } });
  const r = await rohan("/api/payments/checkout", "POST", { kind: "quote", parentId: mum.id, serviceType: "OPD_ESCORT", benefitCode: "old-code" });
  expect(r.status).toBe(400);
  expect(r.json.error).toMatch(/expired/);
});

describe("5. do not match again", () => {
  it("frees upcoming visits, blocks dispatch and hides the companion from the helper", async () => {
    const s = await companion("sharmila");
    await visit(mum, "COMPLETED", s.id, -2);
    const next = await visit(mum, "ASSIGNED", s.id, 30);
    await rohan.ok(`/api/parents/${mum.id}/preference`, "PUT", { companionId: s.id, preference: "DO_NOT_MATCH", privateReason: "private words" });
    expect(await db.booking.findUnique({ where: { id: next.id } })).toMatchObject({ status: "PENDING", companionId: null });
    const tryAssign = await admin(`/api/bookings/${next.id}/status`, "PATCH", { status: "ASSIGNED", companionId: s.id });
    expect(tryAssign.status).toBe(400);
    const ask = await rohan.ok("/api/ai/agent", "POST", { parentId: mum.id, message: "Which companions are available who speak Konkani?" });
    const card = ask.cards.find((c: { kind: string }) => c.kind === "companions");
    expect(card.people.length).toBeGreaterThan(0);
    expect(JSON.stringify(card)).not.toMatch(/Sharmila/);
    expect(await admin.ok("/admin/dispatch")).toMatch(/Left out at the family/);
    // The companion never learns about it.
    for (const p of ["/companion", "/companion/profile", "/api/reviews", "/api/bookings"]) expect((await sharmila(p)).text).not.toMatch(/private words|DO_NOT_MATCH/);
    await rohan.ok(`/api/parents/${mum.id}/preference`, "PUT", { companionId: s.id, preference: "FAVORITE" });
  });
});

it("6. one family cannot open another", async () => {
  for (const [path, method, data] of [
    [`/api/parents/${joseph.id}`], [`/api/bookings?parentId=${joseph.id}`], [`/api/medications?parentId=${joseph.id}`], [`/api/yaadein?parentId=${joseph.id}`], [`/api/voice-wellness?parentId=${joseph.id}`],
    ["/api/chai-checkin", "POST", { parentId: joseph.id }], ["/api/sos", "POST", { parentId: joseph.id }],
    ["/api/bookings", "POST", { parentId: joseph.id, serviceType: "OPD_ESCORT", date: day(4), time: "10:00", hospitalOrLocation: "KMC Hospital", payWith: "later" }],
  ] as [string, string?, unknown?][]) expect((await rohan(path, method, data)).status, `${method ?? "GET"} ${path}`).toBe(403);
  expect((await clara(`/api/parents/${joseph.id}`)).status).toBe(200);
  expect(JSON.stringify(await rohan.ok("/api/bookings"))).not.toContain(joseph.id);
  expect((await agent()(`/api/parents/${joseph.id}`)).status).toBe(401);
});

it("8. the helper drafts, then books only after yes", async () => {
  const count = () => db.booking.count({ where: { bookedViaAgent: true, hospitalOrLocation: "KMC Hospital Attavar" } });
  const before = await count();
  const r = await rohan.ok("/api/ai/agent", "POST", { parentId: mum.id, message: "Book an OPD escort for Mom to KMC Attavar tomorrow at 10 AM" });
  expect(r.tools).toContain("create_booking");
  expect(r.cards[0]).toMatchObject({ kind: "booking_draft", parentName: "Meera Pai" });
  expect(await count()).toBe(before);
  const done = await rohan.ok("/api/ai/agent", "POST", { parentId: mum.id, conversationId: r.conversationId, action: "confirm" });
  expect(done.cards[0].kind).toBe("booking_done");
  expect(await db.booking.findUnique({ where: { id: done.cards[0].bookingId } })).toMatchObject({ bookedViaAgent: true, serviceType: "OPD_ESCORT", status: "PENDING", parentId: mum.id, scheduledAt: new Date(`${day(1)}T10:00:00+05:30`) });
});

it("8b. the helper records chai and checks eligibility", async () => {
  const r = await suresh.ok("/api/ai/agent", "POST", { parentId: (await suresh.ok("/api/parents")).parents[0].id, message: "I am having my chai, slept well" });
  expect(r.tools).toEqual(["submit_chai_checkin"]);
  expect((await suresh.ok("/api/ai/agent", "POST", { parentId: (await suresh.ok("/api/parents")).parents[0].id, message: "Is my brother eligible, he is 49" })).tools).toEqual(["check_50_plus_eligibility"]);
});

it("9. a multilingual debrief becomes a report, a reading, a medicine and a message", async () => {
  const s = await companion("savio");
  const b = await visit(joseph, "COMPLETED", s.id, 0);
  const f = new FormData();
  f.set("bookingId", b.id);
  f.set("notes", "Doctoran tapasni keli. BP 138/86, Sugar 142. Metformin 500mg twice daily after food. 4 weeks nantar parat yeyat.");
  const { debrief } = await savio.ok("/api/ai/visit-debrief", "POST", f);
  expect(debrief.vitals).toMatchObject({ systolic: 138, diastolic: 86, bloodSugar: 142 });
  expect(await db.medication.count({ where: { parentId: joseph.id, name: "Metformin" } }), "a draft must not change medicines").toBe(0);
  await savio.ok("/api/ai/visit-debrief", "POST", { bookingId: b.id, report: debrief });
  expect((await db.visitReport.findUnique({ where: { bookingId: b.id } }))?.publishedToFamilyAt).toBeTruthy();
  expect(await db.vitalLog.findFirst({ where: { parentId: joseph.id, source: "VISIT", systolic: 138 } })).toMatchObject({ diastolic: 86, bloodSugar: 142 });
  const meds = await db.medication.findMany({ where: { parentId: joseph.id, name: "Metformin", isActive: true } });
  expect(meds.map((m) => m.scheduleSlot).sort()).toEqual(["EVENING", "MORNING"]);
  expect(meds[0].dosage.replace(/\s/g, "")).toBe("500mg");
  expect(await db.notificationLog.findFirst({ where: { bookingId: b.id, channel: "WHATSAPP", body: { contains: "138/86" } } })).toBeTruthy();
});

describe("10. reviews", () => {
  it("are refused until the visit is finished", async () => {
    const s = await companion("sharmila");
    for (const status of ["PENDING", "CANCELLED", "IN_PROGRESS"] as const) {
      const b = await visit(mum, status, s.id, 40);
      expect((await rohan("/api/reviews", "POST", { bookingId: b.id, axes: five })).status, status).toBe(400);
      await db.booking.delete({ where: { id: b.id } });
    }
  });
  it("change the companion's rating, and low ones reach ops", async () => {
    const s = await companion("lakshmi");
    const b = await visit(mum, "COMPLETED", s.id, -1);
    await rohan.ok("/api/reviews", "POST", { bookingId: b.id, axes: five });
    expect(await companion("lakshmi")).toMatchObject({ rating: 5, reviewCount: 1 });
    const { review } = await meera.ok("/api/reviews", "POST", { bookingId: b.id, parentSentiment: "NOT_COMFORTABLE" });
    expect(review).toMatchObject({ requiresOpsFollowUp: true, overallRating: 2, reviewerRole: "PARENT" });
    expect(await companion("lakshmi")).toMatchObject({ rating: 3.5, reviewCount: 2 });
    // Sending again corrects the same review. It does not add another.
    await rohan.ok("/api/reviews", "POST", { bookingId: b.id, axes: { ...five, empathy: 1, punctuality: 1, navigation: 1 } });
    expect(await companion("lakshmi")).toMatchObject({ rating: 2.3, reviewCount: 2 });
    expect(await db.visitReview.count({ where: { bookingId: b.id, requiresOpsFollowUp: true } })).toBe(2);
    const seen = (await (await as("lakshmi")).ok("/api/reviews")).reviews;
    expect(seen, "a companion must not see what ops is still handling").toHaveLength(0);
    await admin.ok(`/api/reviews/${review.id}/resolve`, "PATCH", { note: "Called Meera" });
    expect((await rohan(`/api/reviews/${review.id}/resolve`, "PATCH", { note: "no" })).status).toBe(403);
    expect((await clara("/api/reviews", "POST", { bookingId: b.id, axes: five })).status).toBe(403);
  });
  it("keep a companion's safety note between them and ops", async () => {
    const b = await visit(mum, "COMPLETED", (await companion("sharmila")).id, -3);
    await sharmila.ok("/api/reviews", "POST", { bookingId: b.id, companionSafetyNote: "Loose wire near the bath" });
    expect(await admin.ok("/admin/quality")).toMatch(/Loose wire/);
    expect(JSON.stringify(await rohan.ok("/api/reviews"))).not.toMatch(/Loose wire/);
    expect((await rohan(`/dashboard/visits/${b.id}`)).text).not.toMatch(/Loose wire/);
    expect((await companion("sharmila")).reviewCount).toBe(1);
  });
});

it("11. SOS opens an alert and tells the family and ops", async () => {
  const r = await clara.ok("/api/sos", "POST", { parentId: joseph.id });
  expect(await db.sosAlert.findUnique({ where: { id: r.id } })).toMatchObject({ status: "OPEN", parentId: joseph.id });
  const logs = await db.notificationLog.findMany({ where: { parentId: joseph.id, body: { startsWith: "EMERGENCY" } } });
  expect(logs.some((l) => l.userId === joseph.payerId)).toBe(true);
  expect(logs.some((l) => l.recipient === "Prime50 Ops Desk")).toBe(true);
  expect(await admin.ok("/admin/alerts")).toMatch(/Joseph Fernandes/);
  await admin.ok(`/api/sos/${r.id}/resolve`, "PATCH", { note: "Test over" });
});

it("12. chai twice in a day is still one check-in", async () => {
  const send = (d = {}) => meera.ok("/api/chai-checkin", "POST", { parentId: mum.id, ...d });
  const messages = () => db.notificationLog.count({ where: { parentId: mum.id, body: { contains: "having chai" } } });
  expect((await send()).repeated).toBe(false);
  const [a, b] = await Promise.all([send(), send({ moodNote: "Feeling good" })]);
  expect([a.repeated, b.repeated]).toEqual([true, true]);
  expect(await db.chaiCheckIn.findMany({ where: { parentId: mum.id, dateKey: day(0) } })).toMatchObject([{ status: "DONE", moodNote: "Feeling good" }]);
  expect(await messages()).toBe(1);
});

describe("voice wellness needs the member's own yes", () => {
  it("only Meera can switch hers on, and switching off deletes it", async () => {
    const url = `/api/parents/${mum.id}/voice-wellness`;
    expect((await rohan.ok(url, "PATCH", { optIn: false })).deleted).toBeGreaterThan(0);
    expect(await db.voiceWellnessLog.count({ where: { parentId: mum.id } })).toBe(0);
    expect((await rohan(url, "PATCH", { optIn: true, agreedBy: "Meera Pai" })).status).toBe(403);
    const words = "this is a long enough memory about the rain and the river near our old house";
    await meera.ok("/api/yaadein", "POST", { parentId: mum.id, promptText: "Rain", language: "English", transcript: words, seconds: 9, avgPauseSec: 0.5 });
    expect(await db.voiceWellnessLog.count({ where: { parentId: mum.id } }), "measured without consent").toBe(0);
    await meera.ok(url, "PATCH", { optIn: true });
    await meera.ok("/api/yaadein", "POST", { parentId: mum.id, promptText: "Rain", language: "English", transcript: words, seconds: 9, avgPauseSec: 0.5 });
    expect(await db.voiceWellnessLog.findMany({ where: { parentId: mum.id } })).toMatchObject([{ speechRateWpm: 107, avgPauseSec: 0.5 }]);
  });
});

it("recordings open for the family only, and are deleted with the postcard", async () => {
  const f = new FormData();
  f.set("data", JSON.stringify({ parentId: mum.id, promptText: "A song", language: "Tulu", seconds: 6, avgPauseSec: 0.4 }));
  f.set("audio", new File([new Uint8Array([0x1a, 0x45, 0xdf, 0xa3, 1, 2, 3, 4, 5, 6, 7, 8])], "a.webm", { type: "audio/webm" }));
  const { postcard } = await meera.ok("/api/yaadein", "POST", f);
  expect(postcard).toMatchObject({ language: "Tulu", transcriptEn: null });
  expect((await rohan(postcard.audioUrl)).status).toBe(200);
  expect((await clara(postcard.audioUrl)).status).toBe(404);
  expect((await clara(`/api/yaadein/${postcard.id}/reply`, "POST", { text: "hello" })).status).toBe(403);
  await rohan.ok(`/api/yaadein/${postcard.id}/reply`, "POST", { text: "Lovely, Amma" });
  expect(await meera.ok("/parent")).toMatch(/Lovely, Amma/);
  expect((await clara(`/api/yaadein/${postcard.id}`, "DELETE")).status).toBe(403);
  await rohan.ok(`/api/yaadein/${postcard.id}`, "DELETE");
  expect((await rohan(postcard.audioUrl)).status).toBe(404);
});
