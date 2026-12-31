// Job requests: who is asked, what they see, and what happens on yes, no or silence.
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import type { ParentProfile } from "@prisma/client";
import { as, day, db, type Go } from "./http";

let rohan: Go, clara: Go, admin: Go, sharmila: Go, nithin: Go, savio: Go;
let mum: ParentProfile, sharmilaId: string, nithinId: string, n = 0;
const id = async (name: string) => (await db.companionProfile.findFirstOrThrow({ where: { user: { name: { startsWith: name } } } })).id;
const book = async () => (await rohan.ok("/api/bookings", "POST", { parentId: mum.id, serviceType: "OPD_ESCORT", date: day(120 + n++), time: "11:00", hospitalOrLocation: "Secret Hospital, Ward 9", specialNotes: "Bring the insulin", payWith: "later" })).booking as { id: string };
const open = (bookingId: string) => db.jobOffer.findFirst({ where: { bookingId, status: "OPEN" } });
const tick = () => admin.ok("/api/cron/chai-check", "POST");

beforeAll(async () => {
  [rohan, clara, admin, sharmila, nithin, savio] = await Promise.all(["rohan", "clara", "admin", "sharmila", "nithin", "savio"].map(as));
  mum = await db.parentProfile.findFirstOrThrow({ where: { fullName: "Meera Pai" } });
  [sharmilaId, nithinId] = [await id("Sharmila"), await id("Nithin")];
  // Other test files add companions, so only these two answer here.
  await db.companionProfile.updateMany({ where: { id: { notIn: [sharmilaId, nithinId] } }, data: { takingJobs: false } });
});
afterAll(async () => { await db.companionProfile.updateMany({ data: { takingJobs: true } }); await db.$disconnect(); });

describe("job requests", () => {
  it("asks the family's favourite first, and shows nothing private before a yes", async () => {
    const b = await book(), o = (await open(b.id))!;
    expect(o.companionId).toBe(sharmilaId);
    const list = await sharmila.ok("/companion");
    expect(list).toContain("Accept"); expect(list).toContain(`₹${o.payInr! + o.travelInr!}`);
    for (const secret of ["Secret Hospital", "insulin"]) expect(list, secret).not.toContain(secret);
    const note = await db.notificationLog.findFirstOrThrow({ where: { bookingId: b.id, body: { startsWith: "New job request" } } });
    expect(note.body).not.toMatch(/Meera|Secret|Temple Road|insulin/);
    expect((await sharmila(`/companion/visit/${b.id}`)).status).toBe(404);
    for (const who of [nithin, savio]) expect((await who(`/api/offers/${o.id}`, "PATCH", { accept: true })).status).toBe(404);
    for (const who of [rohan, clara, admin]) expect((await who(`/api/offers/${o.id}`, "PATCH", { accept: true })).status).toBe(403);
    expect(await rohan.ok(`/dashboard/visits/${b.id}`)).toContain("waiting for their answer");
    await sharmila.ok(`/api/offers/${o.id}`, "PATCH", { accept: true });
    expect(await db.booking.findUniqueOrThrow({ where: { id: b.id } })).toMatchObject({ status: "ASSIGNED", companionId: sharmilaId });
    expect(await sharmila.ok(`/companion/visit/${b.id}`)).toContain("Penicillin");
    expect((await sharmila(`/api/offers/${o.id}`, "PATCH", { accept: true })).status).toBe(409);
  });

  it("passes to the next person on a no, and to ops when everyone has said no", async () => {
    const b = await book();
    await sharmila.ok(`/api/offers/${(await open(b.id))!.id}`, "PATCH", { accept: false });
    const second = (await open(b.id))!;
    expect(second.companionId).toBe(nithinId);
    await nithin.ok(`/api/offers/${second.id}`, "PATCH", { accept: false });
    // Preethi is a club host, so a doctor visit is never offered to her.
    expect(await open(b.id)).toBeNull();
    expect(await db.jobOffer.count({ where: { bookingId: b.id } })).toBe(2);
    await tick(); await tick();
    expect(await db.notificationLog.count({ where: { bookingId: b.id, body: { startsWith: "Nobody has taken" } } }), "ops hears once").toBe(1);
    expect((await db.companionProfile.findUniqueOrThrow({ where: { id: sharmilaId } })).penaltyFlags, "a no is free").toBe(0);
    await admin.ok(`/api/bookings/${b.id}/status`, "PATCH", { status: "ASSIGNED", companionId: nithinId });
  });

  it("moves on when time runs out, and a late yes does not count", async () => {
    const b = await book(), o = (await open(b.id))!;
    await db.jobOffer.update({ where: { id: o.id }, data: { expiresAt: new Date(Date.now() - 1000) } });
    expect((await sharmila(`/api/offers/${o.id}`, "PATCH", { accept: true })).status).toBe(409);
    await tick();
    expect((await db.jobOffer.findUniqueOrThrow({ where: { id: o.id } })).status).toBe("EXPIRED");
    expect((await open(b.id))!.companionId).toBe(nithinId);
  });

  it("never asks someone who is switched off, busy or not wanted by the family", async () => {
    await sharmila.ok("/api/companion/taking-jobs", "PATCH", { on: false });
    const off = await book();
    expect((await open(off.id))!.companionId).toBe(nithinId);
    await sharmila.ok("/api/companion/taking-jobs", "PATCH", { on: true });
    const was = await db.companionPreference.findUnique({ where: { parentId_companionId: { parentId: mum.id, companionId: sharmilaId } } });
    await db.companionPreference.upsert({ where: { parentId_companionId: { parentId: mum.id, companionId: sharmilaId } }, create: { parentId: mum.id, companionId: sharmilaId, preference: "DO_NOT_MATCH" }, update: { preference: "DO_NOT_MATCH" } });
    expect((await open((await book()).id))!.companionId).toBe(nithinId);
    await db.companionPreference.update({ where: { parentId_companionId: { parentId: mum.id, companionId: sharmilaId } }, data: { preference: was?.preference ?? "NEUTRAL" } });
    const busy = day(120 + n);
    await db.booking.create({ data: { parentId: mum.id, payerId: mum.payerId, companionId: sharmilaId, status: "ASSIGNED", serviceType: "OPD_ESCORT", scheduledAt: new Date(`${busy}T12:00:00+05:30`), hospitalOrLocation: "Elsewhere", priceAmount: 0, currency: "INR" } });
    expect((await open((await book()).id))!.companionId).toBe(nithinId);
  });

  it("switching off passes an open request on, and a cancelled visit takes it back", async () => {
    const b = await book();
    await sharmila.ok("/api/companion/taking-jobs", "PATCH", { on: false });
    const next = (await open(b.id))!;
    expect(next.companionId).toBe(nithinId);
    await sharmila.ok("/api/companion/taking-jobs", "PATCH", { on: true });
    await rohan.ok(`/api/bookings/${b.id}/cancel`, "POST", {});
    expect((await db.jobOffer.findUniqueOrThrow({ where: { id: next.id } })).status).toBe("WITHDRAWN");
    expect((await nithin(`/api/offers/${next.id}`, "PATCH", { accept: true })).status).toBe(409);
  });

  it("two yes taps at once give one booking, and ops can step in", async () => {
    const b = await book(), o = (await open(b.id))!;
    const both = await Promise.all([sharmila(`/api/offers/${o.id}`, "PATCH", { accept: true }), sharmila(`/api/offers/${o.id}`, "PATCH", { accept: true })]);
    expect(both.map((r) => r.status).sort()).toEqual([200, 409]);
    const c = await book(), oc = (await open(c.id))!;
    await admin.ok(`/api/bookings/${c.id}/status`, "PATCH", { status: "ASSIGNED", companionId: nithinId });
    expect((await db.jobOffer.findUniqueOrThrow({ where: { id: oc.id } })).status).toBe("WITHDRAWN");
  });

  it("tells the family at each step", async () => {
    const b = await book();
    await sharmila.ok(`/api/offers/${(await open(b.id))!.id}`, "PATCH", { accept: true });
    expect((await sharmila(`/api/bookings/${b.id}/arrived`, "POST", {})).status).toBe(400);
    await sharmila.ok(`/api/bookings/${b.id}/status`, "PATCH", { status: "EN_ROUTE" });
    expect((await nithin(`/api/bookings/${b.id}/arrived`, "POST", {})).status).toBe(403);
    await sharmila.ok(`/api/bookings/${b.id}/arrived`, "POST", {});
    expect(await rohan.ok(`/dashboard/visits/${b.id}`)).toContain("Arrived at");
    await db.booking.update({ where: { id: b.id }, data: { scheduledAt: new Date() } }); // so it is in this month's pay
    await sharmila.ok(`/api/bookings/${b.id}/status`, "PATCH", { status: "IN_PROGRESS" });
    await sharmila.ok(`/api/bookings/${b.id}/status`, "PATCH", { status: "COMPLETED" });
    const said = (await db.notificationLog.findMany({ where: { bookingId: b.id, userId: mum.payerId } })).map((x) => x.body).join(" ");
    for (const w of ["will be with", "on the way", "has arrived", "checked in", "back home safely"]) expect(said).toContain(w);
    expect(await sharmila.ok("/companion/earnings")).toContain("Report needed");
    expect((await rohan("/companion/earnings")).status).toBe(307);
  });
});
