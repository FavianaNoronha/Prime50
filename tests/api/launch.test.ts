// What must hold before real families join: SOS until someone answers, money counted once, one booking per tap, and closed doors.
import { createHmac } from "node:crypto";
import { readFileSync, readdirSync } from "node:fs";
import path from "node:path";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import type { ParentProfile, Prisma } from "@prisma/client";
import { SignJWT } from "jose";
import { createHash } from "node:crypto";
import { API_PORT, agent, as, day, db, type Go } from "./http";

const BASE = `http://localhost:${API_PORT}`;
let rohan: Go, clara: Go, meera: Go, neha: Go, admin: Go, sharmila: Go, savio: Go, hospital: Go, hr: Go, ananya: Go;
let mum: ParentProfile, joseph: ParentProfile, rao: ParentProfile;
const ago = (min: number) => new Date(Date.now() - min * 60_000);
const cron = () => fetch(`${BASE}/api/cron/chai-check`, { method: "POST", headers: { authorization: "Bearer test-cron" } }).then((r) => r.json());
const said = (parentId: string, text: string, userId?: string) => db.notificationLog.count({ where: { parentId, body: { contains: text }, ...(userId && { userId }) } });
const visit = (parent: ParentProfile, extra: Partial<Prisma.BookingUncheckedCreateInput> = {}) =>
  db.booking.create({ data: { parentId: parent.id, payerId: parent.payerId, status: "PENDING", serviceType: "OPD_ESCORT", scheduledAt: new Date(Date.now() + 90 * 864e5), hospitalOrLocation: "Launch Hospital", priceAmount: 999, currency: "INR", paymentStatus: "UNPAID", ...extra } });

beforeAll(async () => {
  [rohan, clara, meera, neha, admin, sharmila, savio, hospital, hr, ananya] = await Promise.all(["rohan", "clara", "meera", "neha", "admin", "sharmila", "savio", "hospital", "hr", "ananya"].map(as));
  const find = (fullName: string) => db.parentProfile.findFirstOrThrow({ where: { fullName } });
  [mum, joseph, rao] = await Promise.all([find("Meera Pai"), find("Joseph Fernandes"), find("Venkateshwar Rao")]);
});
afterAll(() => db.$disconnect());

describe("SOS until someone answers", () => {
  const press = () => meera.ok("/api/sos", "POST", { parentId: mum.id });
  const row = (id: string) => db.sosAlert.findUniqueOrThrow({ where: { id } });

  it("counts a press sent twice as one, but a later press starts again even if the first was never closed", async () => {
    await db.sosAlert.updateMany({ where: { parentId: mum.id }, data: { status: "RESOLVED" } });
    const one = await press(), two = await press();
    expect(two).toMatchObject({ id: one.id, repeated: true });
    expect(await said(mum.id, "Meera Pai pressed SOS", mum.payerId)).toBeGreaterThan(0);
    await admin.ok(`/api/sos/${one.id}`, "PATCH");
    await db.sosAlert.update({ where: { id: one.id }, data: { pressedAt: ago(180) } });
    const later = await press();
    expect(later.repeated).toBe(false);
    expect(await row(later.id)).toMatchObject({ status: "OPEN", ackAt: null, nudges: 0 });
    expect(await said(mum.id, "pressed SOS again", mum.payerId)).toBe(1);
    expect(await said(mum.id, "pressed SOS again")).toBeGreaterThan(1);
  });

  it("raises it again each step, tells the family the truth, and never twice from two timers", async () => {
    const { id } = await db.sosAlert.findFirstOrThrow({ where: { parentId: mum.id, status: "OPEN" } });
    await db.sosAlert.update({ where: { id }, data: { pressedAt: ago(2.2) } });
    await Promise.all([cron(), cron(), cron()]);
    expect(await said(mum.id, "NOT ANSWERED for 2 minutes")).toBe(1);
    expect(await said(mum.id, "nobody at our desk has answered", mum.payerId)).toBe(1);
    expect(await meera.ok(`/api/sos/${id}`)).toMatchObject({ open: true, answered: false, reached: false, waited: 2 });
    await cron();
    expect(await said(mum.id, "NOT ANSWERED")).toBe(1);
    await db.sosAlert.update({ where: { id }, data: { pressedAt: ago(4.2) } });
    await cron();
    expect(await said(mum.id, "NOT ANSWERED")).toBe(2);
    expect(await said(mum.id, "nobody at our desk has answered", mum.payerId), "the family is not flooded").toBe(1);
  });

  it("stops when one person at the desk takes it, and everyone sees who", async () => {
    const { id } = await db.sosAlert.findFirstOrThrow({ where: { parentId: mum.id, status: "OPEN" } });
    expect((await rohan(`/api/sos/${id}`, "PATCH")).status).toBe(403);
    const taps = await Promise.all([admin(`/api/sos/${id}`, "PATCH"), admin(`/api/sos/${id}`, "PATCH")]);
    expect(taps.map((t) => t.status).sort()).toEqual([200, 409]);
    await db.sosAlert.update({ where: { id }, data: { pressedAt: ago(30) } });
    await cron();
    expect(await said(mum.id, "NOT ANSWERED")).toBe(2);
    expect(await meera.ok(`/api/sos/${id}`)).toMatchObject({ answered: true });
    expect(await said(mum.id, "has seen the SOS", mum.payerId)).toBeGreaterThan(0);
    expect((await clara(`/api/sos/${id}`)).status, "another family").toBe(403);
    expect((await sharmila(`/api/sos/${id}`)).status).toBe(403);
    await admin.ok(`/api/sos/${id}/resolve`, "PATCH", { note: "Spoke to Meera" });
    expect((await admin(`/api/sos/${id}/resolve`, "PATCH", { note: "Twice" })).status).toBe(409);
  });
});

describe("money is counted once", () => {
  const stripe = (type: string, object: object, secret = "test-stripe", at = Math.floor(Date.now() / 1000)) => {
    const raw = JSON.stringify({ type, data: { object } });
    return fetch(`${BASE}/api/payments/webhook/stripe`, { method: "POST", body: raw, headers: { "stripe-signature": `t=${at},v1=${createHmac("sha256", secret).update(`${at}.${raw}`).digest("hex")}` } }).then((r) => r.status);
  };
  const razor = (order: string, amount: number, event = "payment.captured") => {
    const raw = JSON.stringify({ event, payload: { payment: { entity: { order_id: order, method: "upi", amount, currency: "INR" } } } });
    return fetch(`${BASE}/api/payments/webhook`, { method: "POST", body: raw, headers: { "x-razorpay-signature": createHmac("sha256", "test-razorpay").update(raw).digest("hex") } }).then((r) => r.status);
  };
  const pay = (b: { id: string; payerId: string }, ref: string, provider = "RAZORPAY") =>
    db.payment.create({ data: { payerId: b.payerId, bookingId: b.id, provider, amount: provider === "STRIPE" ? 12 : 999, currency: provider === "STRIPE" ? "USD" : "INR", providerRef: ref, isSandbox: false } });
  const get = (id: string) => db.booking.findUniqueOrThrow({ where: { id } });

  it("believes Stripe even when the family closed the page, but only a true, fresh and full payment", async () => {
    const b = await visit(joseph, { priceAmount: 12, currency: "USD" });
    await pay(b, "cs_test_1", "STRIPE");
    const paid = { id: "cs_test_1", payment_status: "paid", amount_total: 1200, currency: "usd" };
    expect(await stripe("checkout.session.completed", paid, "wrong")).toBe(401);
    expect(await stripe("checkout.session.completed", paid, "test-stripe", Math.floor(Date.now() / 1000) - 3600)).toBe(401);
    for (const not of [{ ...paid, payment_status: "unpaid" }, { ...paid, amount_total: 100 }, { ...paid, currency: "inr" }]) expect(await stripe("checkout.session.completed", not)).toBe(200);
    expect((await get(b.id)).paymentStatus).toBe("UNPAID");
    expect(await stripe("checkout.session.completed", paid)).toBe(200);
    expect(await stripe("checkout.session.completed", paid)).toBe(200);
    expect(await stripe("checkout.session.expired", paid)).toBe(200);
    expect(await get(b.id)).toMatchObject({ paymentStatus: "PAID", refundAmount: 0 });
  });

  it("owes back a second payment for the same visit, once", async () => {
    const b = await visit(rao);
    await pay(b, "order_dup_1"); await pay(b, "order_dup_2");
    expect(await razor("order_dup_1", 99900)).toBe(200);
    await razor("order_dup_1", 99900);
    expect(await get(b.id)).toMatchObject({ paymentStatus: "PAID", refundAmount: 0 });
    await Promise.all([razor("order_dup_2", 99900), razor("order_dup_2", 99900)]);
    expect(await get(b.id)).toMatchObject({ paymentStatus: "REFUND_DUE", refundAmount: 999 });
    await admin.ok(`/api/admin/refunds/${b.id}`, "PATCH");
    expect((await admin(`/api/admin/refunds/${b.id}`, "PATCH")).status, "a refund is ticked off once").toBe(400);
    expect((await ananya(`/api/admin/refunds/${b.id}`, "PATCH")).status).toBe(403);
  });

  it("a payment that failed can still succeed, and never the other way round", async () => {
    const b = await visit(rao);
    await pay(b, "order_retry");
    await razor("order_retry", 99900, "payment.failed");
    expect((await get(b.id)).paymentStatus).toBe("UNPAID");
    await razor("order_retry", 99900);
    await razor("order_retry", 99900, "payment.failed");
    expect((await get(b.id)).paymentStatus).toBe("PAID");
  });

  it("money for a visit cancelled meanwhile goes back in full", async () => {
    const b = await visit(rao);
    await pay(b, "order_late");
    await ananya.ok(`/api/bookings/${b.id}/cancel`, "POST", {});
    await razor("order_late", 99900);
    expect(await get(b.id)).toMatchObject({ status: "CANCELLED", paymentStatus: "REFUND_DUE", refundAmount: 999 });
  });

  it("a plan cannot be bought twice by mistake, and an early or double payment adds a month", async () => {
    const go = agent();
    await go.ok("/api/auth/register", "POST", { name: "Plan Tester", email: "plan.tester@example.com", password: "a-long-password", payerSegment: "INTER_STATE" });
    const { id: payerId } = await db.user.findUniqueOrThrow({ where: { email: "plan.tester@example.com" } });
    const buy = async () => go.ok("/api/payments/checkout", "POST", { kind: "plan", planTier: "COMPLETE" });
    const [a, b] = [await buy(), await buy()];
    await Promise.all([a, b].map((c) => go.ok("/api/payments/confirm", "POST", { paymentId: c.paymentId })));
    const subs = await db.subscription.findMany({ where: { payerId, status: "ACTIVE" } });
    expect(subs).toHaveLength(1);
    expect((subs[0].renewsAt.getTime() - Date.now()) / 864e5).toBeGreaterThan(59);
    expect((await go("/api/payments/checkout", "POST", { kind: "plan", planTier: "COMPLETE" })).json.error).toMatch(/already have this plan/);
    await db.subscription.update({ where: { id: subs[0].id }, data: { renewsAt: new Date(Date.now() + 3 * 864e5) } });
    await Promise.all([cron(), cron()]);
    expect(await db.notificationLog.count({ where: { userId: payerId, body: { contains: "does not renew by itself" } } })).toBe(1);
    await buy();
  });
});

describe("one booking for one tap", () => {
  const ask = (go: Go, extra = {}) => go("/api/bookings", "POST", { parentId: rao.id, serviceType: "MEDICINE_DELIVERY", date: day(33), time: "10:30", hospitalOrLocation: "Home", payWith: "later", ...extra });
  it("three taps at once give one visit, and the time is free again after cancelling", async () => {
    const service = (await db.booking.findFirstOrThrow({ select: { serviceType: true } })).serviceType, t = { serviceType: service };
    const all = await Promise.all([ask(ananya, t), ask(ananya, t), ask(ananya, t)]);
    expect(all.map((r) => r.status).sort()).toEqual([200, 409, 409]);
    expect(all.find((r) => r.status === 409)!.json.error).toMatch(/already booked/);
    const mine = await db.booking.findMany({ where: { parentId: rao.id, hospitalOrLocation: "Home", status: { not: "CANCELLED" } } });
    expect(mine).toHaveLength(1);
    expect((await ask(ananya, { ...t, time: "15:30" })).status, "another time the same day").toBe(200);
    await ananya.ok(`/api/bookings/${mine[0].id}/cancel`, "POST", {});
    expect((await ask(ananya, t)).status).toBe(200);
  });
});

describe("reminders", () => {
  it("go once each, even when three timers run at the same moment", async () => {
    await db.parentProfile.update({ where: { id: joseph.id }, data: { medAlertsAt: ago(3 * 1440) } });
    await db.medReminder.deleteMany({ where: { parentId: joseph.id } });
    await db.medication.updateMany({ where: { parentId: joseph.id }, data: { takenOn: null, takenToday: false, supplyAsOf: ago(3 * 1440) } });
    const { scheduleSlot } = await db.medication.findFirstOrThrow({ where: { parentId: joseph.id, isActive: true } });
    const at = { MORNING: "11:35", AFTERNOON: "16:05", EVENING: "22:05" }[scheduleSlot];
    const all = await Promise.all([1, 2, 3].map(() => admin.ok(`/api/cron/chai-check?at=${at}`, "POST")));
    const mine = all.flatMap((r) => r.medicines as { parentId: string; slot: string; step: string }[]).filter((m) => m.parentId === joseph.id).map((m) => `${m.slot} ${m.step}`);
    expect(mine.length).toBeGreaterThan(0);
    expect(new Set(mine).size, String(mine)).toBe(mine.length);
    // One minute after midnight is a new day, and nothing is due yet.
    const early = await admin.ok("/api/cron/chai-check?at=00:01", "POST");
    expect(early.medicines.filter((m: { parentId: string }) => m.parentId === joseph.id)).toEqual([]);
    await db.parentProfile.update({ where: { id: joseph.id }, data: { medAlertsAt: null } }); // as the other files expect
  });
});

describe("closed doors", () => {
  const routes = (readdirSync("src/app/api", { recursive: true }) as string[]).filter((f) => path.basename(f) === "route.ts").flatMap((f) => {
    const at = `/api/${path.dirname(f).replace(/\[\w+\]/g, "x")}`;
    return [...readFileSync(path.join("src/app/api", f), "utf8").matchAll(/export const (GET|POST|PUT|PATCH|DELETE)\b/g)].map((m) => [at, m[1]] as const);
  });
  // Anything not named here must ask who is calling. A new address is checked without anyone remembering to add it.
  const OPEN = /^\/api\/(auth\/|welcome|places$|area-wait$|enquiries|partner-inquiry|ai\/guide|user\/ui-mode|payments\/webhook|whatsapp\/webhook)/;

  it("turns away someone who is not signed in, everywhere", async () => {
    const nobody = agent();
    expect(routes.length).toBeGreaterThan(80);
    for (const [at, method] of routes.filter(([a]) => !OPEN.test(a))) expect((await nobody(at, method, method === "GET" ? undefined : {})).status, `${method} ${at}`).toBe(401);
  });

  it("keeps every desk address to the desk", async () => {
    const desk = routes.filter(([a, m]) => a.startsWith("/api/admin/") || /resolve$/.test(a) || (a === "/api/sos/x" && m === "PATCH"));
    expect(desk.length).toBeGreaterThan(15);
    for (const [at, method] of desk) for (const [who, go] of Object.entries({ rohan, meera, sharmila, hospital, hr })) {
      if ((who === "hospital" && at === "/api/admin/hospital-referrals" && method === "POST") || (who === "hr" && at === "/api/admin/corporate" && method === "GET")) continue;
      expect((await go(at, method, method === "GET" ? undefined : {})).status, `${who} ${method} ${at}`).toBe(403);
    }
  });

  it("gives another family, an invited relative and another companion nothing of Meera's, and changes nothing", async () => {
    const helper = await db.companionProfile.findFirstOrThrow({ where: { user: { email: "sharmila@demo.prime50.in" } } });
    const b = await visit(mum, { status: "ASSIGNED", companionId: helper.id, scheduledAt: new Date(Date.now() + 100 * 864e5) });
    const med = await db.medication.findFirstOrThrow({ where: { parentId: mum.id } });
    const doc = await db.emergencyVaultDoc.findFirstOrThrow({ where: { parentId: mum.id } });
    const card = await db.memoryPostcard.findFirstOrThrow({ where: { parentId: mum.id } });
    const reply = await db.voiceReply.create({ data: { postcardId: card.id, fromName: "Rohan", text: "Hello" } });
    const sos = await db.sosAlert.create({ data: { parentId: mum.id, triggeredBy: "Test", status: "RESOLVED" } });
    const task = await db.familyTask.findFirst({ where: { parentId: mum.id } });
    const link = await db.familyLink.findFirstOrThrow({ where: { parentId: mum.id } });
    const form = () => { const f = new FormData(); f.set("title", "Changed"); f.set("docType", doc.docType); return f; };
    const p = `/api/parents/${mum.id}`, v = `/api/bookings/${b.id}`, by = "Someone Else";
    const family: [string, string, (() => unknown)?][] = [
      [p, "GET"], [`${p}/vault`, "GET"], [`${p}/vault`, "POST", form], [`${p}/consent`, "PATCH", () => ({ signed: false, signedBy: by })], [`${p}/live-location`, "PATCH", () => ({ on: false, by })],
      [`${p}/med-alerts`, "PATCH", () => ({ on: false })], [`${p}/voice-wellness`, "PATCH", () => ({ optIn: true, agreedBy: by })], [`${p}/preference`, "PUT", () => ({ companionId: helper.id, preference: "DO_NOT_MATCH" })],
      [v + "/cancel", "GET"], [v + "/cancel", "POST", () => ({})], [v + "/location", "GET"], [v + "/reschedule", "POST", () => ({ date: day(50), time: "10:00" })], [v + "/status", "PATCH", () => ({ status: "CANCELLED" })], [v + "/extend", "POST", () => ({ approve: true })],
      [`/api/medications/${med.id}/toggle-taken`, "PATCH", () => ({ taken: true })], [`/api/documents/${doc.id}`, "PATCH", form], [`/api/documents/${doc.id}`, "DELETE"], [`/api/yaadein/${card.id}`, "DELETE"], [`/api/yaadein/${card.id}/reply`, "POST", () => ({ text: "Hi" })],
      [`/api/sos/${sos.id}`, "GET"], [`/api/family/${link.id}`, "PATCH", () => ({ seeHealth: true })], ["/api/vitals", "POST", () => ({ parentId: mum.id, pulse: 70 })], ["/api/payments/checkout", "POST", () => ({ kind: "booking", bookingId: b.id })],
      ["/api/payments/checkout", "POST", () => ({ kind: "quote", parentId: mum.id, serviceType: "OPD_ESCORT" })], [`/api/bookings?parentId=${mum.id}`, "GET"], [`/api/yaadein?parentId=${mum.id}`, "GET"], [`/api/voice-wellness?parentId=${mum.id}`, "GET"],
    ];
    if (task) family.push([`/api/tasks/${task.id}`, "PATCH", () => ({ done: true })], [`/api/tasks/${task.id}`, "DELETE"]);
    const before = JSON.stringify(await Promise.all([db.booking.findUnique({ where: { id: b.id } }), db.parentProfile.findUnique({ where: { id: mum.id } }), db.medication.findUnique({ where: { id: med.id } }), db.emergencyVaultDoc.findUnique({ where: { id: doc.id } }), db.familyLink.findUnique({ where: { id: link.id } })]));
    const wrong: string[] = [];
    const shut = async (who: string, go: Go, list: typeof family) => { for (const [at, m, data] of list) { const { status } = await go(at, m, data?.()); if (status !== 403 && status !== 404) wrong.push(`${who} ${m} ${at.replace(mum.id, "MUM")} gave ${status}`); } };
    await shut("clara", clara, family);
    await shut("savio", savio, family.filter(([a]) => !a.startsWith("/api/bookings?")));
    // A relative who was invited has the shared list and nothing else by these addresses.
    await shut("neha", neha, family.filter(([a]) => !a.startsWith("/api/tasks")));
    await shut("savio", savio, [
      [v + "/checklist", "PATCH", () => ({ index: 0, done: true })], [v + "/escalate-emergency", "GET"], [v + "/escalate-emergency", "POST", () => ({ reason: "Fell down" })], [v + "/arrived", "POST", () => ({ gps: { lat: 12.9, lng: 74.8 } })],
      [v + "/location", "POST", () => ({ lat: 12.9, lng: 74.8, gps: { lat: 12.9, lng: 74.8 } })], [v + "/refused", "POST", () => ({ gps: { lat: 12.9, lng: 74.8 }, note: "No" })],
    ]);
    expect(wrong).toEqual([]);
    await clara(`/api/yaadein/replies/${reply.id}/heard`, "PATCH");
    expect((await db.voiceReply.findUniqueOrThrow({ where: { id: reply.id } })).heardAt).toBeNull();
    const after = JSON.stringify(await Promise.all([db.booking.findUnique({ where: { id: b.id } }), db.parentProfile.findUnique({ where: { id: mum.id } }), db.medication.findUnique({ where: { id: med.id } }), db.emergencyVaultDoc.findUnique({ where: { id: doc.id } }), db.familyLink.findUnique({ where: { id: link.id } })]));
    expect(after).toBe(before);
  });
});

describe("signing in", () => {
  it("someone who uses the app stays signed in, and an old or forged pass does not work", async () => {
    const u = await db.user.findUniqueOrThrow({ where: { email: "meera@demo.prime50.in" } });
    const pass = (days: number, secret = "test-only-secret-test-only-secret-1234") => { const iat = Math.floor(Date.now() / 1000) - days * 86400; return new SignJWT({ v: createHash("sha256").update(u.passwordHash).digest("base64url").slice(0, 16) }).setProtectedHeader({ alg: "HS256" }).setSubject(u.id).setIssuedAt(iat).setExpirationTime(iat + 14 * 86400).sign(new TextEncoder().encode(secret)); };
    const use = async (token: string) => { const r = await fetch(`${BASE}/api/parents/${mum.id}`, { headers: { cookie: `p50_session=${token}` } }); return [r.status, r.headers.getSetCookie().some((c) => c.startsWith("p50_session=") && /HttpOnly/i.test(c))]; };
    expect(await use(await pass(10)), "renewed").toEqual([200, true]);
    expect(await use(await pass(0)), "still fresh").toEqual([200, false]);
    expect(await use(await pass(15)), "run out").toEqual([401, false]);
    expect(await use(await pass(0, "another-secret-another-secret-12345"))).toEqual([401, false]);
  });
  it("slows down password guessing", async () => {
    const go = agent(), codes: number[] = [];
    for (let i = 0; i < 10; i++) codes.push((await go("/api/auth/login", "POST", { email: "guess@example.com", password: `guess-${i}` })).status);
    expect(codes.slice(0, 8).every((c) => c === 401) && codes.slice(8).every((c) => c === 429), String(codes)).toBe(true);
  });
  it("signing out closes the account on that device", async () => {
    const go = await as("ananya");
    await go.ok("/api/auth/logout", "POST");
    expect((await go(`/api/parents/${rao.id}`)).status).toBe(401);
  });
});

it("the health address tells a monitor that the database answers", async () => {
  const r = await agent()("/api/health");
  expect([r.status, r.json]).toEqual([200, { database: true, timers: true }]);
});
