// Pay for each visit, levels, bonuses, the guaranteed minimum, advances, slots and leave.
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { START_RULES as R, addMonths, monthDays, monthOf } from "@/lib/pay-rules";
import { istDate } from "@/lib/format";
import { as, day, db, type Go, type Json } from "./http";

let rohan: Go, admin: Go, desk: Go, nithin: Go, sharmila: Go, mumId: string, id: string, sharmilaId: string;
const now = monthOf(istDate()), last = addMonths(now, -1), at = (d: string, time = "10:00") => new Date(`${d}T${time}:00+05:30`);
const who = (email: string) => db.companionProfile.findFirstOrThrow({ where: { user: { email: `${email}@demo.prime50.in` } } });
const visit = async (companionId: string | null, scheduledAt: Date, data: Json = {}) => {
  const p = await db.parentProfile.findUniqueOrThrow({ where: { id: mumId } });
  return db.booking.create({ data: { parentId: p.id, payerId: p.payerId, companionId, status: companionId ? "ASSIGNED" : "PENDING", serviceType: "LIFE_ADMIN_ERRAND", durationMin: 120, scheduledAt, hospitalOrLocation: "Bank", priceAmount: 699, currency: "INR", ...data } });
};
const assign = (bookingId: string, companionId: string) => admin.ok(`/api/bookings/${bookingId}/status`, "PATCH", { status: "ASSIGNED", companionId });
const rules = (p: object = {}) => admin.ok("/api/admin/pay-rules", "PUT", { ...R, ...p });
const me = () => db.companionProfile.findUniqueOrThrow({ where: { id } });

beforeAll(async () => {
  [rohan, admin, nithin, sharmila] = await Promise.all(["rohan", "admin", "nithin", "sharmila"].map(as));
  desk = admin;
  mumId = (await db.parentProfile.findFirstOrThrow({ where: { fullName: "Meera Pai" } })).id;
  [id, sharmilaId] = [(await who("nithin")).id, (await who("sharmila")).id];
  await nithin.ok("/api/helper/bank", "PUT", { kind: "UPI", holder: "Nithin Test", upi: "nithin@test" });
  // The month may have been closed already, by the server's own timer.
  await db.levelChange.deleteMany({ where: { companionId: id } });
  await db.payExtra.deleteMany({ where: { companionId: id } });
  await db.companionProfile.update({ where: { id }, data: { payLevel: "STANDARD", monthClosed: last } });
  await db.booking.deleteMany({ where: { companionId: id, status: { in: ["ASSIGNED", "EN_ROUTE"] } } });
});
afterAll(async () => { await db.payRule.deleteMany(); await db.$disconnect(); });

describe("rates", () => {
  it("only an owner changes them, and bad ones are refused", async () => {
    for (const go of [nithin, rohan]) expect((await go("/api/admin/pay-rules", "PUT", R)).status).toBe(403);
    expect((await admin("/api/admin/pay-rules", "PUT", { ...R, levels: { ...R.levels, GOLD: { ...R.levels.GOLD, pay: 1 } } })).status).toBe(400);
    expect(await db.payRule.count()).toBe(0);
    expect(await desk.ok("/admin/payouts/rules")).toContain("Nobody has confirmed them yet");
  });
  it("fixes the pay on a visit when it is taken, whatever changes later", async () => {
    const a = await visit(null, at(day(60))), b = await visit(null, at(day(61)));
    await assign(a.id, id);
    expect(await db.booking.findUniqueOrThrow({ where: { id: a.id } })).toMatchObject({ payInr: 450, travelInr: 60, payLevel: "STANDARD" });
    await rules({ travelInr: 80, levels: { ...R.levels, STANDARD: { ...R.levels.STANDARD, pay: 460 } } });
    await assign(b.id, id);
    expect(await db.booking.findUniqueOrThrow({ where: { id: b.id } })).toMatchObject({ payInr: 460, travelInr: 80 });
    expect(await db.booking.findUniqueOrThrow({ where: { id: a.id } })).toMatchObject({ payInr: 450, travelInr: 60 });
    expect(await desk.ok("/admin/payouts/rules")).not.toContain("Nobody has confirmed them yet");
    await rules();
    // Eleven hours before, the family pays nothing and the helper is still paid for the time.
    await db.booking.update({ where: { id: a.id }, data: { scheduledAt: new Date(Date.now() + 11 * 36e5) } });
    await rohan.ok(`/api/bookings/${a.id}/cancel`, "POST", {});
    expect(await db.booking.findUniqueOrThrow({ where: { id: a.id }, include: { events: { where: { kind: "CANCELLED" } } } })).toMatchObject({ feeAmount: 0, events: [{ payoutInr: 225 }] });
    await db.booking.delete({ where: { id: b.id } });
  });
  it("tells a helper what they would earn before they say yes, and keeps to it", async () => {
    await db.companionProfile.updateMany({ where: { id: { not: id } }, data: { takingJobs: false } });
    const { booking } = await rohan.ok("/api/bookings", "POST", { parentId: mumId, serviceType: "LIFE_ADMIN_ERRAND", date: day(75), time: "11:00", hospitalOrLocation: "Bank", payWith: "later" });
    const o = await db.jobOffer.findFirstOrThrow({ where: { bookingId: booking.id, companionId: id } });
    expect(o).toMatchObject({ payInr: 450, travelInr: 60 });
    expect(await nithin.ok("/companion")).toContain("510");
    await rules({ travelInr: 10 });
    await nithin.ok(`/api/offers/${o.id}`, "PATCH", { accept: true });
    expect(await db.booking.findUniqueOrThrow({ where: { id: booking.id } })).toMatchObject({ payInr: 450, travelInr: 60 });
    await rules();
    await db.booking.update({ where: { id: booking.id }, data: { status: "CANCELLED" } });
  });
  it("asks nobody to do more visits in a day than the limit", async () => {
    const d = day(80), mine = await Promise.all(["09:00", "12:00", "15:00"].map((x) => visit(id, at(d, x))));
    const book = async () => { const { booking } = await rohan.ok("/api/bookings", "POST", { parentId: mumId, serviceType: "LIFE_ADMIN_ERRAND", date: d, time: "18:00", hospitalOrLocation: "Bank", payWith: "later" }); const n = await db.jobOffer.count({ where: { bookingId: booking.id } }); await db.booking.update({ where: { id: booking.id }, data: { status: "CANCELLED", slotKey: null } }); return n; };
    expect(await book()).toBe(0);
    await db.booking.delete({ where: { id: mine[2].id } });
    expect(await book()).toBe(1);
    await db.booking.deleteMany({ where: { id: { in: mine.map((m) => m.id) } } });
    await db.companionProfile.updateMany({ data: { takingJobs: true } });
  });
});

describe("the end of a month", () => {
  it("adds loyalty and the guarantee once, raises the level, takes off the advance and notes our welfare fee", async () => {
    await db.payout.deleteMany({ where: { companionId: id } });
    const done = { status: "REPORT_SENT", payInr: 450, travelInr: 60, payLevel: "STANDARD" };
    for (const n of [-3, -2, -1]) await visit(id, at(`${addMonths(now, n)}-10`), { ...done, arrivedAt: at(`${addMonths(now, n)}-10`) });
    const early = await db.payout.create({ data: { companionId: id, kind: "ADVANCE", amount: 200, upTo: `${last}-17`, madeBy: "Test", advanceKey: `${id}:${last}`, status: "SENT", reference: "TEST1" } });
    await db.companionProfile.update({ where: { id }, data: { monthClosed: null, payLevel: "STANDARD", completedVisits: 60, rating: 4.8, reviewCount: 9, workType: "GUARANTEED", guaranteedFrom: `${last}-01`, guaranteedTo: monthDays(last).at(-1) } });
    await Promise.all([admin.ok("/api/admin/payouts", "POST"), admin.ok("/api/admin/payouts", "POST")]);
    await admin.ok("/api/admin/payouts", "POST");
    const extras = await db.payExtra.findMany({ where: { companionId: id }, orderBy: { kind: "asc" } });
    const lastVisits = (await db.booking.findMany({ where: { companionId: id, status: { in: ["COMPLETED", "REPORT_SENT"] }, scheduledAt: { gte: at(`${last}-01`, "00:00"), lt: at(`${now}-01`, "00:00") } } })).reduce((n, b) => n + (b.payInr ?? 420), 0);
    expect(extras.map((e) => [e.kind, e.amount, e.day])).toEqual([["GUARANTEE", 18500 - lastVisits, monthDays(last).at(-1)], ["LOYALTY", 500, monthDays(last).at(-1)]]);
    expect(await me()).toMatchObject({ payLevel: "SILVER", monthClosed: last });
    expect(await db.levelChange.count({ where: { companionId: id, to: "SILVER" } })).toBe(1);
    const [p, ...more] = await db.payout.findMany({ where: { companionId: id, kind: "WORK" }, include: { items: true } });
    expect(more).toHaveLength(0);
    const gross = p.items.reduce((n, i) => n + i.amount, 0);
    expect(p).toMatchObject({ advance: 200, amount: gross - 200, gigFee: Math.round(gross / 100) });
    expect((await db.payout.findUniqueOrThrow({ where: { id: early.id } })).settled).toBe(true);
    const page = await nithin.ok(`/companion/earnings?month=${last}`);
    for (const x of ["Loyalty bonus", "Up to your guaranteed minimum", "Silver", "already drawn as an advance"]) expect(page).toContain(x);
    expect(await admin.ok(`/admin/payouts/months?month=${last}&helper=${id}`)).toContain("Loyalty bonus");
    expect(await sharmila.ok(`/companion/earnings?month=${last}`), "nobody sees someone else's").not.toContain("Up to your guaranteed minimum");
  });
  it("lowers a level only by a person, with a reason the helper hears", async () => {
    expect((await nithin(`/api/admin/companions/${id}/level`, "PATCH", { level: "PLATINUM", reason: "I say so" })).status).toBe(403);
    expect((await admin(`/api/admin/companions/${id}/level`, "PATCH", { level: "STANDARD" })).status).toBe(400);
    await admin.ok(`/api/admin/companions/${id}/level`, "PATCH", { level: "STANDARD", reason: "Two late visits, as we discussed" });
    expect((await me()).payLevel).toBe("STANDARD");
    expect(await admin.ok(`/admin/companions/${id}`)).toContain("Two late visits, as we discussed");
  });
  it("gives one advance a month, up to half", async () => {
    await rules({ advanceDay: 1 });
    await visit(id, at(`${now}-01`, "00:30"), { status: "REPORT_SENT", payInr: 450, travelInr: 60 });
    const mine = (await db.booking.findMany({ where: { companionId: id, status: "REPORT_SENT", scheduledAt: { gte: at(`${now}-01`, "00:00") } } })).reduce((n, b) => n + (b.payInr ?? 0) + (b.travelInr ?? 0), 0);
    const all = await Promise.all([1, 2].map(() => nithin("/api/helper/advance", "POST", {})));
    expect(all.map((r) => r.status).sort()).toEqual([200, expect.any(Number)]);
    const [a, ...more] = await db.payout.findMany({ where: { companionId: id, kind: "ADVANCE", settled: false } });
    expect(more).toHaveLength(0);
    expect(a.amount).toBeGreaterThanOrEqual(Math.floor(mine / 20) * 10);
    expect((await nithin("/api/helper/advance", "POST", {})).status).toBe(400);
    expect(await admin.ok("/admin/payouts")).toContain("Advance asked for by");
    await rules();
  });
});

describe("slots, the guarantee and leave", () => {
  it("lets a helper choose slots, and fixes the days of a guaranteed one", async () => {
    expect((await nithin("/api/helper/hours", "PUT", { picks: [] })).status).toBe(400);
    expect((await nithin("/api/helper/hours", "PUT", { picks: ["1-9"] })).status).toBe(400);
    await db.companionProfile.update({ where: { id }, data: { workType: "FLEXIBLE", guaranteedFrom: null, guaranteedTo: null } });
    await nithin.ok("/api/helper/hours", "PUT", { picks: ["1-0", "1-1"] });
    expect(await me()).toMatchObject({ week: "1:540-825", workDays: "1" });
    expect((await nithin(`/api/admin/companions/${id}/work-type`, "PATCH", { workType: "GUARANTEED", from: day(0) })).status).toBe(403);
    await admin.ok(`/api/admin/companions/${id}/work-type`, "PATCH", { workType: "GUARANTEED", from: day(0) });
    expect((await me()).workDays).toBe("1,2,3,4,5,6");
    expect((await nithin("/api/helper/hours", "PUT", { picks: ["1-0"] })).status).toBe(400);
    expect(await nithin.ok("/companion/earnings")).toContain("Your guaranteed minimum");
    await admin.ok(`/api/admin/companions/${id}/work-type`, "PATCH", { workType: "FLEXIBLE" });
    expect(await me()).toMatchObject({ workType: "FLEXIBLE", guaranteedTo: istDate() });
    await nithin.ok("/api/helper/hours", "PATCH", { workDays: [0, 1, 2, 3, 4, 5, 6], workFrom: 0, workTo: 1440 });
    expect((await me()).week).toBeNull();
  });
  it("finds someone else for planned leave and illness, without a mark, and tells the family", async () => {
    const soon = await visit(id, at(day(3))), later = await visit(id, at(day(20))), before = (await me()).penaltyFlags;
    expect((await nithin("/api/helper/leave", "POST", { fromDay: day(3), toDay: day(3) })).status, "too short notice for a planned day").toBe(409);
    expect((await nithin("/api/helper/leave", "POST", { fromDay: day(3), toDay: day(3), sick: true })).status, "illness starts today or tomorrow").toBe(400);
    expect(await nithin.ok("/api/helper/leave", "POST", { fromDay: day(20), toDay: day(21) })).toMatchObject({ moved: 1 });
    expect(await nithin.ok("/api/helper/leave", "POST", { fromDay: day(0), toDay: day(4), sick: true })).toMatchObject({ moved: 1 });
    for (const b of [soon, later]) {
      const n = await db.booking.findUniqueOrThrow({ where: { id: b.id }, include: { offers: true, events: true } });
      expect(n.companionId).not.toBe(id);
      expect(n.offers.some((o) => o.companionId === id && o.status === "OPEN")).toBe(false);
      expect(n.events.map((e) => e.kind)).toContain("LEAVE");
      expect(await db.notificationLog.count({ where: { bookingId: b.id, body: { contains: "still goes ahead" } } })).toBeGreaterThan(0);
    }
    expect((await me()).penaltyFlags).toBe(before);
    const moving = await visit(sharmilaId, new Date(Date.now() + 36e5), { status: "EN_ROUTE" });
    expect((await sharmila("/api/helper/leave", "POST", { fromDay: day(0), toDay: day(1), sick: true })).status, "already on the way").toBe(409);
    await db.booking.deleteMany({ where: { id: { in: [moving.id, soon.id, later.id] } } });
    await db.helperLeave.deleteMany({ where: { companionId: id } });
  });
});
