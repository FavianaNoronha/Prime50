import { afterAll, expect, it } from "vitest";
import { agent, as, day, db } from "./http";

const set = (key: string, area: string, on: boolean) => db.featureSwitch.upsert({ where: { key_area: { key, area } }, create: { key, area, on, updatedBy: "Test" }, update: { on } });
const parentOf = async (go: Awaited<ReturnType<typeof as>>) => (await go.ok("/api/parents")).parents[0].id as string;
afterAll(async () => { await db.featureSwitch.deleteMany(); await db.$disconnect(); });

it("a part that is off is off in the pages, the menus and the APIs, and comes back whole", async () => {
  const rohan = await as("rohan"), parentId = await parentOf(rohan), before = await db.memoryPostcard.count();
  const card = { parentId, promptText: "What did you cook?", language: "Konkani", transcript: "Fish curry and rice" };
  for (const k of ["yaadein", "assistant", "scam_shield", "clubs", "gazette", "benefits", "whatsapp", "voice_wellness"]) await set(k, "ALL", false);
  for (const p of ["yaadein", "gazette", "community", "scam-shield", "benefits", "whatsapp"]) expect((await rohan(`/dashboard/${p}`)).text + (await rohan(`/dashboard/${p}`)).location, p).toMatch(/\/dashboard/);
  expect((await rohan("/api/yaadein", "POST", card)).status).toBe(404);
  expect((await rohan("/api/ai/agent", "POST", { parentId, message: "hello" })).status).toBe(404);
  expect((await rohan("/api/scam-shield", "POST", { parentId, text: "digital arrest, share OTP" })).status).toBe(404);
  expect((await rohan.ok("/api/community")).events).toEqual([]);
  expect((await rohan("/dashboard/more")).text).not.toMatch(/Yaadein|Gazette|Clubs|WhatsApp|suspicious/);
  expect((await rohan("/dashboard/health")).text).not.toContain("Compares");
  expect(await db.memoryPostcard.count()).toBe(before);
  await db.featureSwitch.deleteMany();
  expect((await rohan("/dashboard/yaadein")).status).toBe(200);
  expect((await rohan("/dashboard/more")).text).toContain("Yaadein");
});

it("a kind of visit that is off in one area cannot be booked there, by any route", async () => {
  const rohan = await as("rohan"), ananya = await as("ananya");
  await set("HOME_ATTENDANT", "MNG_CENTRAL", false);
  const visit = (parentId: string) => ({ parentId, serviceType: "HOME_ATTENDANT", date: day(20), time: "10:00", hospitalOrLocation: "Home", payWith: "later" });
  const no = await rohan("/api/bookings", "POST", visit(await parentOf(rohan)));
  expect(no.status).toBe(400); expect(no.json.error).toMatch(/do not offer/);
  expect((await ananya("/api/bookings", "POST", visit(await parentOf(ananya)))).status).toBe(200);
});

it("only the person who runs the team changes the switches", async () => {
  const body = { key: "clubs", area: "ALL", on: false };
  expect((await (await as("rohan"))("/api/admin/features", "PATCH", body)).status).toBe(403);
  expect((await agent()("/api/admin/features", "PATCH", body)).status).toBe(401);
  const admin = await as("admin");
  await admin.ok("/api/admin/features", "PATCH", body);
  expect(await db.featureSwitch.findFirst({ where: { key: "clubs", area: "ALL" } })).toMatchObject({ on: false });
  await admin.ok("/api/admin/features", "PATCH", { ...body, on: null });
  expect(await db.featureSwitch.count({ where: { key: "clubs", area: "ALL" } })).toBe(0);
  expect((await admin("/api/admin/features", "PATCH", { ...body, key: "sos" })).status).toBe(400);
});

it("a member books within the plan, and asks the family for anything that costs extra", async () => {
  const meera = await as("meera"), rohan = await as("rohan"), clara = await as("clara"), parentId = await parentOf(meera);
  const payer = await db.parentProfile.findUniqueOrThrow({ where: { id: parentId } });
  const sub = await db.subscription.findFirstOrThrow({ where: { payerId: payer.payerId, status: "ACTIVE" } });
  await db.subscription.update({ where: { id: sub.id }, data: { creditsRemaining: 1 } });
  const visit = { parentId, serviceType: "LIFE_ADMIN_ERRAND", date: day(21), time: "11:00", hospitalOrLocation: "Bank work" };
  await meera.ok("/api/bookings", "POST", { ...visit, payWith: "credit" });
  const extra = { ...visit, date: day(22) };
  for (const payWith of ["later", "checkout"]) expect((await meera("/api/bookings", "POST", { ...extra, payWith })).status, payWith).toBe(403);
  const ask = { parentId, serviceType: "LIFE_ADMIN_ERRAND", date: day(22), time: "11:00", place: "Bank work" };
  const { request } = await meera.ok("/api/visit-requests", "POST", ask);
  expect((await meera.ok("/api/visit-requests", "POST", ask)).request.id).toBe(request.id); // two taps ask once
  expect(await db.booking.count({ where: { parentId, scheduledAt: request.scheduledAt } })).toBe(0);
  expect((await meera(`/api/visit-requests/${request.id}`, "PATCH")).status).toBe(403);
  expect((await clara(`/api/visit-requests/${request.id}`, "PATCH")).status).toBe(403);
  expect((await rohan("/dashboard")).text).toContain("would like");
  await rohan.ok("/api/bookings", "POST", { ...extra, payWith: "later", requestId: request.id });
  expect(await db.visitRequest.findUnique({ where: { id: request.id } })).toMatchObject({ answer: "BOOKED" });
  const second = (await meera.ok("/api/visit-requests", "POST", { ...ask, date: day(23) })).request;
  await rohan.ok(`/api/visit-requests/${second.id}`, "PATCH");
  expect((await rohan(`/api/visit-requests/${second.id}`, "PATCH")).status).toBe(409);
  expect((await meera("/parent")).text).toMatch(/said not now/);
  await db.subscription.update({ where: { id: sub.id }, data: { creditsRemaining: sub.creditsRemaining } });
});
