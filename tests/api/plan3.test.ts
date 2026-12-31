// Test cases 19 and 20 of the third build plan, then documents, WhatsApp, live location and payments.
import { createHmac } from "node:crypto";
import { readFile, readdir } from "node:fs/promises";
import path from "node:path";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import type { ParentProfile, Prisma, User } from "@prisma/client";
import { API_PORT, agent, as, day, db, type Go } from "./http";

const BASE = `http://localhost:${API_PORT}`;
let rohan: Go, clara: Go, ananya: Go, meera: Go, admin: Go, sharmila: Go, nithin: Go, suresh: Go;
let mum: ParentProfile, maria: ParentProfile, rao: ParentProfile, payer: User;
const companion = (email: string) => db.companionProfile.findFirstOrThrow({ where: { user: { email: `${email}@demo.prime50.in` } } });
const inHours = (h: number) => new Date(Date.now() + h * 3600_000);
const visit = (parent: ParentProfile, extra: Partial<Prisma.BookingUncheckedCreateInput> = {}) =>
  db.booking.create({ data: { parentId: parent.id, payerId: parent.payerId, status: "ASSIGNED", serviceType: "OPD_ESCORT", scheduledAt: inHours(24 * 50), hospitalOrLocation: "Plan Three Hospital", priceAmount: 999, currency: "INR", paymentStatus: "PAID", ...extra } });
const get = (id: string) => db.booking.findUniqueOrThrow({ where: { id }, include: { events: true } });
const credits = async (payerId: string) => (await db.subscription.findFirstOrThrow({ where: { payerId, status: "ACTIVE" } })).creditsRemaining;
const purse = async (id: string) => (await db.user.findUniqueOrThrow({ where: { id } })).goodwillCredit;

/** A one-page PDF with real text in it. */
function pdf(lines: string[]) {
  const text = `BT /F1 12 Tf 50 750 Td 16 TL ${lines.map((l) => `(${l.replace(/[()\\]/g, "\\$&")}) Tj T*`).join(" ")} ET`;
  const parts = ["<</Type/Catalog/Pages 2 0 R>>", "<</Type/Pages/Kids[3 0 R]/Count 1>>", "<</Type/Page/Parent 2 0 R/MediaBox[0 0 595 842]/Contents 4 0 R/Resources<</Font<</F1 5 0 R>>>>>>", `<</Length ${text.length}>>stream\n${text}\nendstream`, "<</Type/Font/Subtype/Type1/BaseFont/Helvetica>>"];
  let out = "%PDF-1.4\n";
  const at = parts.map((p, i) => { const o = out.length; out += `${i + 1} 0 obj${p}endobj\n`; return o; });
  const x = out.length;
  out += `xref\n0 6\n0000000000 65535 f \n${at.map((o) => `${String(o).padStart(10, "0")} 00000 n \n`).join("")}trailer<</Size 6/Root 1 0 R>>\nstartxref\n${x}\n%%EOF`;
  return new File([out], "paper.pdf", { type: "application/pdf" });
}
const png = () => new File([Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==", "base64")], "door.png", { type: "image/png" });

beforeAll(async () => {
  [rohan, clara, ananya, meera, admin, sharmila, nithin, suresh] = await Promise.all(["rohan", "clara", "ananya", "meera", "admin", "sharmila", "nithin", "suresh"].map(as));
  mum = await db.parentProfile.findFirstOrThrow({ where: { fullName: "Meera Pai" } });
  maria = await db.parentProfile.findFirstOrThrow({ where: { fullName: "Maria Fernandes" } });
  rao = await db.parentProfile.findFirstOrThrow({ where: { fullName: "Venkateshwar Rao" } });
  payer = await db.user.findUniqueOrThrow({ where: { id: mum.payerId } });
});
afterAll(() => db.$disconnect());

describe("19. cancellation", () => {
  it("gives everything back more than 4 hours before", async () => {
    const paid = await visit(mum, { companionId: (await companion("sharmila")).id, scheduledAt: inHours(5) });
    const quote = await rohan.ok(`/api/bookings/${paid.id}/cancel`);
    expect(quote).toMatchObject({ reason: "USER_EARLY", fee: 0, refund: 999 });
    expect((await get(paid.id)).status, "asking the price must not cancel").toBe("ASSIGNED");
    await rohan.ok(`/api/bookings/${paid.id}/cancel`, "POST", { expectFee: 0 });
    expect(await get(paid.id)).toMatchObject({ status: "CANCELLED", cancellationReason: "USER_EARLY", refundAmount: 999, feeAmount: 0, paymentStatus: "REFUND_DUE" });
    const before = await credits(mum.payerId);
    const plan = await visit(mum, { paymentStatus: "PLAN_CREDIT" });
    await rohan.ok(`/api/bookings/${plan.id}/cancel`, "POST", {});
    expect(await credits(mum.payerId)).toBe(before + 1);
    // Ops sends the refund once.
    expect(await admin.ok("/admin/dispatch")).toMatch(/Refunds to send/);
    await admin.ok(`/api/admin/refunds/${paid.id}`, "PATCH", {});
    expect((await get(paid.id)).paymentStatus).toBe("REFUNDED");
  });
  it("charges half from 1 to 4 hours before, and pays the companion 40%", async () => {
    const b = await visit(mum, { companionId: (await companion("sharmila")).id, scheduledAt: inHours(3) });
    const stale = await rohan(`/api/bookings/${b.id}/cancel`, "POST", { expectFee: 0 });
    expect(stale.status, "never charge more than was shown").toBe(409);
    const quote = await rohan.ok(`/api/bookings/${b.id}/cancel`);
    expect(quote.lines.join(" ")).toMatch(/half is charged/);
    await rohan.ok(`/api/bookings/${b.id}/cancel`, "POST", { expectFee: quote.fee });
    const after = await get(b.id);
    expect(after).toMatchObject({ cancellationReason: "USER_LATE", feeAmount: 999 - after.refundAmount });
    expect(Math.abs(after.refundAmount - 499.5)).toBeLessThanOrEqual(0.5);
    expect(after.events[0].payoutInr).toBeGreaterThan(0);
    const before = await credits(mum.payerId);
    const plan = await visit(mum, { paymentStatus: "PLAN_CREDIT", scheduledAt: inHours(2) });
    await rohan.ok(`/api/bookings/${plan.id}/cancel`, "POST", {});
    expect(await credits(mum.payerId)).toBe(before + 0.5);
  });
  it("charges 75 to 100% in the last hour or once the companion has left", async () => {
    const id = (await companion("sharmila")).id;
    const late = await visit(mum, { companionId: id, scheduledAt: inHours(0.5) }), out = await visit(mum, { companionId: id, scheduledAt: inHours(3), status: "EN_ROUTE" });
    for (const [b, percent] of [[late, 75], [out, 100]] as const) {
      await rohan.ok(`/api/bookings/${b.id}/cancel`, "POST", {});
      const a = await get(b.id);
      expect(a.cancellationReason).toBe("USER_LAST_MIN");
      expect(Math.round((a.feeAmount / 999) * 100)).toBe(percent);
    }
  });
  it("is free in a medical emergency, even at the last minute", async () => {
    const b = await visit(mum, { companionId: (await companion("sharmila")).id, scheduledAt: inHours(0.2), status: "EN_ROUTE" });
    await rohan.ok(`/api/bookings/${b.id}/cancel`, "POST", { reason: "MEDICAL_EMERGENCY_WAIVER", expectFee: 0, note: "Admitted to KMC" });
    expect(await get(b.id)).toMatchObject({ cancellationReason: "MEDICAL_EMERGENCY_WAIVER", feeAmount: 0, refundAmount: 999 });
    expect(await db.notificationLog.findFirst({ where: { bookingId: b.id, body: { contains: "Medical waiver" } } })).toBeTruthy();
  });
  it("replaces a companion who does not come, with a refund, credit and a mark on their profile", async () => {
    const who = await companion("nithin"), before = await purse(mum.payerId);
    const b = await visit(mum, { companionId: who.id, scheduledAt: inHours(24 * 60) });
    expect((await rohan(`/api/bookings/${b.id}/cancel`, "POST", { reason: "COMPANION_NO_SHOW" })).status, "too early to say so").toBe(400);
    expect((await sharmila(`/api/bookings/${b.id}/cancel`, "POST", { reason: "COMPANION_NO_SHOW" })).status).toBe(403);
    expect((await nithin(`/api/bookings/${b.id}/cancel`, "POST", {})).status, "a companion cannot cancel for the family").toBe(403);
    const r = await nithin.ok(`/api/bookings/${b.id}/cancel`, "POST", { reason: "COMPANION_NO_SHOW", note: "Fever" });
    expect(r.goodwill).toBe(250);
    expect(await purse(mum.payerId)).toBe(before + 250);
    const a = await get(b.id);
    expect(a).toMatchObject({ status: "ASSIGNED", refundAmount: 999 });
    expect(a.companionId).not.toBe(who.id);
    expect(a.backupDueAt!.getTime() - Date.now()).toBeLessThanOrEqual(4 * 3600_000);
    expect(a.events.map((e) => e.kind)).toEqual(expect.arrayContaining(["NO_SHOW", "BACKUP"]));
    expect((await companion("nithin")).penaltyFlags).toBe(who.penaltyFlags + 1);
    expect(await db.notificationLog.findFirst({ where: { bookingId: b.id, body: { startsWith: "P1:" } } })).toBeTruthy();
    // The credit comes off the next paid visit by itself.
    const wallet = await purse(mum.payerId);
    const { booking } = await rohan.ok("/api/bookings", "POST", { parentId: mum.id, serviceType: "OPD_ESCORT", date: day(70), time: "10:00", hospitalOrLocation: "KMC Hospital", payWith: "checkout" });
    expect(await get(booking.id)).toMatchObject({ goodwillUsed: Math.min(wallet, 999), priceAmount: 999 - Math.min(wallet, 999) });
  });
  it("is closed to other families", async () => {
    const b = await visit(mum);
    for (const [url, method, data] of [["cancel"], ["cancel", "POST", {}], ["reschedule", "POST", { date: day(5), time: "10:00" }], ["extend", "POST", { approve: true }], ["location"]] as [string, string?, unknown?][])
      expect((await clara(`/api/bookings/${b.id}/${url}`, method, data)).status, `${method} ${url}`).toBe(403);
  });
});

describe("20. dispatch, extra time and clubs", () => {
  it("refuses a second visit within 60 minutes, even when both are sent at once", async () => {
    const s = await companion("sharmila"), at = inHours(24 * 80);
    const [one, two, three] = await Promise.all([0, 210, 241].map((m) => visit(mum, { status: "PENDING", scheduledAt: new Date(at.getTime() + m * 60_000), durationMin: 180 })));
    const send = (id: string) => admin(`/api/bookings/${id}/status`, "PATCH", { status: "ASSIGNED", companionId: s.id });
    expect((await Promise.all([send(one.id), send(two.id)])).map((r) => r.status).sort()).toEqual([200, 409]);
    await db.booking.updateMany({ where: { id: { in: [one.id, two.id] } }, data: { status: "PENDING", companionId: null } });
    expect((await send(one.id)).status).toBe(200);
    expect((await send(two.id)).status).toBe(409);
    expect((await send(three.id)).status, "61 minutes apart is fine").toBe(200);
    const moved = await rohan(`/api/bookings/${three.id}/reschedule`, "POST", { date: new Date(at.getTime() + 5.5 * 3600_000).toISOString().slice(0, 10), time: new Date(at.getTime() + 5.5 * 3600_000).toISOString().slice(11, 16) });
    expect(moved.status, "moving into a busy hour").toBe(409);
  });
  it("will not send a club host to hospital, or anyone to nursing without a licence", async () => {
    const b = await visit(mum, { status: "PENDING", scheduledAt: inHours(24 * 90) }), n = await visit(mum, { status: "PENDING", serviceType: "HOME_NURSING_PHYSIO", scheduledAt: inHours(24 * 91) });
    for (const [id, who] of [[b.id, "preethi"], [n.id, "sharmila"]]) expect((await admin(`/api/bookings/${id}/status`, "PATCH", { status: "ASSIGNED", companionId: (await companion(who)).id })).status, who).toBe(400);
  });
  it("adds half an hour after one tap from the family", async () => {
    const b = await visit(mum, { companionId: (await companion("sharmila")).id, status: "IN_PROGRESS", scheduledAt: inHours(-2), durationMin: 180 });
    expect((await rohan(`/api/bookings/${b.id}/extend`, "POST", { approve: true })).status, "nobody asked yet").toBe(400);
    expect(await sharmila.ok(`/api/bookings/${b.id}/extend`, "POST", {})).toMatchObject({ status: "REQUESTED", price: 250 });
    expect(await rohan.ok(`/dashboard/visits/${b.id}`)).toMatch(/Yes, stay half an hour more/);
    expect(await rohan.ok(`/api/bookings/${b.id}/extend`, "POST", { approve: true })).toMatchObject({ status: "APPROVED" });
    expect(await get(b.id)).toMatchObject({ durationMin: 210, overtimeMin: 30, addOnAmount: 250, status: "IN_PROGRESS" });
    expect((await rohan(`/api/bookings/${b.id}/extend`, "POST", { approve: true })).status, "a second tap must not add another").toBe(400);
    const c = await rohan.ok("/api/payments/checkout", "POST", { kind: "booking", bookingId: b.id, method: "UPI" });
    expect(c.amount).toBe(250);
    await rohan.ok("/api/payments/confirm", "POST", { paymentId: c.paymentId });
    expect(await get(b.id)).toMatchObject({ addOnPaid: 250 });
    await db.booking.update({ where: { id: b.id }, data: { status: "COMPLETED" } });
  });
  it("includes extra time on Peace of Mind Complete", async () => {
    const savio = await as("savio"), b = await visit(maria, { companionId: (await companion("savio")).id, status: "IN_PROGRESS", scheduledAt: inHours(-2), durationMin: 180, currency: "USD" });
    expect(await savio.ok(`/api/bookings/${b.id}/extend`, "POST", {})).toMatchObject({ status: "APPROVED", price: 0 });
    expect(await get(b.id)).toMatchObject({ durationMin: 210, addOnAmount: 0 });
    await db.booking.update({ where: { id: b.id }, data: { status: "COMPLETED" } });
  });
  it("moves a visit once for free", async () => {
    const b = await visit(mum, { companionId: (await companion("sharmila")).id, scheduledAt: inHours(24 * 100) });
    expect(await rohan.ok(`/api/bookings/${b.id}/reschedule`, "POST", { date: day(102), time: "15:00" })).toMatchObject({ companionKept: true });
    expect(await get(b.id)).toMatchObject({ rescheduledCount: 1, scheduledAt: new Date(`${day(102)}T15:00:00+05:30`) });
    expect((await rohan(`/api/bookings/${b.id}/reschedule`, "POST", { date: day(103), time: "15:00" })).status).toBe(400);
  });
  it("gives a cancelled place in a full club to the first person waiting", async () => {
    const saved = await admin.ok("/api/admin/events", "POST", { city: "MNG_CENTRAL", title: "Tiny walk", category: "Walk", location: "Kadri Park", date: day(6), time: "06:30", maxCapacity: 1 });
    const e = await db.communityEvent.findFirstOrThrow({ where: { title: "Tiny walk" } });
    expect(saved).toBeTruthy();
    const rsvp = (who: Go, going: boolean) => who.ok("/api/community", "POST", { eventId: e.id, going });
    expect(await rsvp(rohan, true)).toMatchObject({ going: true, waiting: false });
    expect(await rsvp(meera, true)).toMatchObject({ going: false, waiting: true });
    expect(await rsvp(suresh, true)).toMatchObject({ going: false, waiting: true });
    await rsvp(rohan, false);
    const status = async (email: string) => (await db.eventRsvp.findFirst({ where: { eventId: e.id, user: { email: `${email}@demo.prime50.in` } } }))?.status;
    expect([await status("meera"), await status("suresh")]).toEqual(["GOING", "WAITLIST"]);
    expect((await db.communityEvent.findUniqueOrThrow({ where: { id: e.id } })).rsvpCount).toBe(1);
    expect(await db.notificationLog.findFirst({ where: { channel: "WHATSAPP", body: { contains: "A place has opened up" }, createdAt: { gt: inHours(-0.1) } } })).toBeTruthy();
    // Rain: one tap moves it a week and tells everyone.
    expect((await rohan(`/api/admin/events/${e.id}`, "PATCH", { weather: "move" })).status).toBe(403);
    expect(await admin.ok(`/api/admin/events/${e.id}`, "PATCH", { weather: "move" })).toMatchObject({ told: 2 });
    expect((await db.communityEvent.findUniqueOrThrow({ where: { id: e.id } })).eventDate).toEqual(new Date(e.eventDate.getTime() + 7 * 864e5));
  });
});

describe("at the door and in an emergency", () => {
  it("records a refusal with a position and a photo, and tells the family", async () => {
    const b = await visit(mum, { companionId: (await companion("sharmila")).id, status: "EN_ROUTE", scheduledAt: inHours(0.1) });
    const form = (data: object, photo?: File) => { const f = new FormData(); f.set("data", JSON.stringify(data)); if (photo) f.set("photo", photo); return f; };
    const gps = { lat: 12.88, lng: 74.85 };
    expect((await sharmila(`/api/bookings/${b.id}/refused`, "POST", form({ note: "Tired" }))).status, "needs a position").toBe(400);
    expect((await sharmila(`/api/bookings/${b.id}/refused`, "POST", form({ gps }))).status, "needs a photo or note").toBe(400);
    await sharmila.ok(`/api/bookings/${b.id}/refused`, "POST", form({ gps }, png()));
    const a = await get(b.id), e = a.events.find((x) => x.kind === "REFUSED_AT_DOOR")!;
    expect(e).toMatchObject(gps);
    expect((await rohan(e.photoUrl!)).status).toBe(200);
    expect((await clara(e.photoUrl!)).status).toBe(404);
    expect(await db.notificationLog.count({ where: { bookingId: b.id, userId: mum.payerId, OR: [{ channel: "VOICE" }, { body: { contains: "is at the door" } }] } })).toBe(2);
    expect((await sharmila(`/api/bookings/${b.id}/status`, "PATCH", { status: "IN_PROGRESS" })).status).toBe(400);
    await rohan.ok(`/api/bookings/${b.id}/cancel`, "POST", { reason: "PARENT_REFUSED_AT_DOOR" });
    expect((await get(b.id)).cancellationReason).toBe("PARENT_REFUSED_AT_DOOR");
  });
  it("opens the emergency papers only to the companion on that visit, only during it", async () => {
    const b = await visit(mum, { companionId: (await companion("sharmila")).id, status: "IN_PROGRESS", scheduledAt: inHours(-1) }), url = `/api/bookings/${b.id}/escalate-emergency`;
    expect((await sharmila(url)).status, "closed before an emergency").toBe(403);
    await sharmila.ok(url, "POST", { reason: "Chest pain" });
    const vault = await sharmila.ok(url);
    expect(vault).toMatchObject({ bloodGroup: "B+", consent: { by: "Meera Pai" } });
    expect(vault.docs.some((d: { docType: string }) => d.docType === "INSURANCE")).toBe(true);
    expect((await nithin(url)).status).toBe(403);
    expect(await get(b.id)).toMatchObject({ serviceType: "EMERGENCY_SUPPORT" });
    const told = (await db.notificationLog.findMany({ where: { parentId: mum.id, createdAt: { gt: inHours(-0.1) } } })).map((n) => n.recipient).join("|");
    expect(told).toMatch(/KMC Hospital Attavar/);
    expect(told).toMatch(/Ops/);
    expect(await db.docEvent.count({ where: { parentId: mum.id, action: "OPENED" } })).toBeGreaterThan(0);
    await db.booking.update({ where: { id: b.id }, data: { status: "REPORT_SENT" } });
    expect((await sharmila(url)).status, "closed again afterwards").toBe(403);
    await db.sosAlert.updateMany({ where: { parentId: mum.id, status: "OPEN" }, data: { status: "RESOLVED", resolvedAt: new Date() } });
  });
  it("climbs the missed-chai ladder once per step", async () => {
    await db.chaiCheckIn.deleteMany({ where: { parentId: rao.id, dateKey: day(0) } });
    await db.chaiEscalation.deleteMany({ where: { parentId: rao.id } });
    const at = async (t: string) => (await admin.ok(`/api/cron/chai-check?at=${t}`, "POST")).steps.filter((s: { parentId: string }) => s.parentId === rao.id).map((s: { step: string }) => s.step);
    expect([await at("11:00"), await at("11:05"), await at("11:06"), await at("11:30"), await at("11:45"), await at("12:30")]).toEqual([[], ["NUDGE"], [], ["OPS"], ["FAMILY"], []]);
    expect((await rohan("/api/cron/chai-check", "POST")).status).toBe(403);
    const cron = (secret: string) => fetch(`${BASE}/api/cron/chai-check`, { headers: { authorization: `Bearer ${secret}` } });
    expect([(await cron("test-cron")).status, (await cron("test-wrong")).status]).toEqual([200, 401]);
    expect(await ananya.ok(`/api/parents/${rao.id}/welfare-check`, "POST", {})).toMatchObject({ repeated: false });
    expect(await ananya.ok(`/api/parents/${rao.id}/welfare-check`, "POST", {})).toMatchObject({ repeated: true });
    expect((await clara(`/api/parents/${rao.id}/welfare-check`, "POST", {})).status).toBe(403);
  });
});

describe("live location", () => {
  it("shows the family the way there, needs the member's yes during the visit, and is wiped at the end", async () => {
    await db.parentProfile.update({ where: { id: mum.id }, data: { liveLocationAt: null, liveLocationBy: null } });
    const b = await visit(mum, { companionId: (await companion("sharmila")).id, scheduledAt: inHours(0.3) }), url = `/api/bookings/${b.id}/location`, here = { lat: 12.87, lng: 74.84, accuracy: 15 };
    const move = (status: string) => sharmila.ok(`/api/bookings/${b.id}/status`, "PATCH", { status });
    expect((await sharmila(url, "POST", here)).status, "not on the way yet").toBe(409);
    await move("EN_ROUTE");
    await sharmila.ok(url, "POST", here);
    expect((await rohan.ok(url)).position).toMatchObject({ lat: 12.87, lng: 74.84, stale: false });
    expect((await clara(url)).status).toBe(403);
    expect((await nithin(url, "POST", here)).status).toBe(404);
    await move("IN_PROGRESS");
    expect((await rohan.ok(url)).position).toBeNull();
    expect((await sharmila(url, "POST", here)).status, "the member has not agreed").toBe(409);
    await rohan.ok(`/api/parents/${mum.id}/live-location`, "PATCH", { on: true, by: "Meera Pai" });
    await sharmila.ok(url, "POST", here);
    expect((await rohan.ok(url)).position).toBeTruthy();
    await move("COMPLETED");
    expect(await get(b.id)).toMatchObject({ liveLat: null, liveLng: null, liveAt: null });
  });
});

describe("documents", () => {
  it("are encrypted on disk, private to the family, tracked and removable", async () => {
    const f = new FormData();
    for (const [k, v] of Object.entries({ docType: "LAB_REPORT", title: "Private blood test", expiresOn: day(5), inEmergency: "false" })) f.set(k, v);
    f.set("file", pdf(["SECRET WORDS IN A PAPER"]));
    await rohan.ok(`/api/parents/${mum.id}/vault`, "POST", f);
    const d = await db.emergencyVaultDoc.findFirstOrThrow({ where: { title: "Private blood test" } });
    expect(d).toMatchObject({ addedByName: "Rohan Pai", inEmergency: false });
    const dir = path.resolve("tests/.tmp/api/storage");
    const raw = await readFile(path.join(dir, path.basename(d.fileUrl!)));
    expect(raw.includes("SECRET"), "stored in the clear").toBe(false);
    expect((await rohan(d.fileUrl!)).text).toContain("SECRET WORDS");
    for (const [who, name] of [[clara, "another family"], [admin, "ops, as it is not marked for emergencies"], [sharmila, "a companion"], [agent(), "nobody"]] as const) expect((await who(d.fileUrl!)).status, name).toBeGreaterThanOrEqual(400);
    expect(await rohan.ok("/dashboard/documents")).toMatch(/Private blood test/);
    expect(await rohan.ok("/dashboard/documents?q=nothing-like-this")).toMatch(/Nothing matches/);
    const change = new FormData();
    change.set("title", "Private blood test, May"); change.set("docType", "LAB_REPORT"); change.set("expiresOn", "");
    expect((await clara(`/api/documents/${d.id}`, "PATCH", change)).status).toBeGreaterThanOrEqual(403);
    await rohan.ok(`/api/documents/${d.id}`, "PATCH", change);
    expect(await db.emergencyVaultDoc.findUnique({ where: { id: d.id } })).toMatchObject({ title: "Private blood test, May", expiresOn: null });
    await rohan.ok(`/api/documents/${d.id}`, "DELETE");
    expect(await readdir(dir)).not.toContain(path.basename(d.fileUrl!));
    expect((await db.docEvent.findMany({ where: { docId: d.id }, orderBy: { createdAt: "asc" } })).map((e) => e.action)).toEqual(["ADDED", "CHANGED", "REMOVED"]);
  });
});

describe("two-way WhatsApp", () => {
  const hook = (value: object, secret = "test-app-secret") => {
    const raw = JSON.stringify({ entry: [{ changes: [{ field: "messages", value }] }] });
    return fetch(`${BASE}/api/whatsapp/webhook`, { method: "POST", body: raw, headers: { "x-hub-signature-256": `sha256=${createHmac("sha256", secret).update(raw).digest("hex")}` } });
  };
  let n = 0;
  const from = async (phone: string, text: string, id = `wamid.${++n}`) => {
    expect((await hook({ messages: [{ id, from: phone, type: "text", text: { body: text } }] })).status).toBe(200);
    for (let i = 0; i < 50; i++) { const m = await db.whatsappMessage.findUnique({ where: { id } }); if (m?.outcome) return m.outcome; await new Promise((r) => setTimeout(r, 100)); }
    throw new Error("The message was never handled");
  };
  const chat = (who: Go, text: string, file?: File) => { const f = new FormData(); f.set("text", text); if (file) f.set("file", file); return who.ok("/api/whatsapp/simulate", "POST", f); };

  it("believes only Meta, and answers its check", async () => {
    expect((await hook({ messages: [] }, "wrong")).status).toBe(401);
    expect((await fetch(`${BASE}/api/whatsapp/webhook`, { method: "POST", body: "{}" })).status).toBe(401);
    const check = (t: string) => fetch(`${BASE}/api/whatsapp/webhook?hub.mode=subscribe&hub.verify_token=${t}&hub.challenge=12345`);
    expect(await (await check("test-verify")).text()).toBe("12345");
    expect((await check("nope")).status).toBe(403);
  });
  it("turns away unknown phones, and links one only with its code", async () => {
    const docs = await db.emergencyVaultDoc.count();
    expect(await from("919999900001", "Please file this")).toBe("UNKNOWN");
    expect(await db.emergencyVaultDoc.count()).toBe(docs);
    const { text, url } = await rohan.ok("/api/whatsapp/link", "POST", {});
    expect(url).toMatch(/^https:\/\/wa\.me\/910000000000\?text=PRIME50/);
    expect(await from("919999900002", "PRIME50 AAAA2222")).toBe("LINK");
    expect(await db.whatsappLink.findUnique({ where: { phone: "919999900002" } }), "a wrong code links nothing").toBeNull();
    expect(await from("919999900002", text)).toBe("LINK");
    expect(await db.whatsappLink.findUnique({ where: { phone: "919999900002" } })).toMatchObject({ userId: payer.id, code: null });
    expect(await rohan.ok("/dashboard/whatsapp")).toMatch(/ending[\s\S]{0,12}0002/);
    expect((await clara.ok("/dashboard/whatsapp"))).not.toMatch(/0002/);
    // The same code cannot link a second phone.
    await from("919999900003", text);
    expect(await db.whatsappLink.findUnique({ where: { phone: "919999900003" } })).toBeNull();
  });
  it("checks a forwarded scam once, even if Meta sends it twice", async () => {
    const before = await db.scamCheckRequest.count({ where: { parentId: mum.id } }), scam = "Your Aadhaar 2345 6789 0123 parcel is seized. Join Skype video call with CBI officer immediately or you will be arrested.";
    expect(await from("919999900002", scam, "wamid.same")).toBe("SCAM_HIGH");
    await hook({ messages: [{ id: "wamid.same", from: "919999900002", type: "text", text: { body: scam } }] });
    await new Promise((r) => setTimeout(r, 400));
    const all = await db.scamCheckRequest.findMany({ where: { parentId: mum.id }, orderBy: { createdAt: "desc" } });
    expect(all).toHaveLength(before + 1);
    expect(all[0].submittedText).toContain("XXXX XXXX 0123");
    expect((await chat(rohan, scam)).reply).toMatch(/HIGH RISK.*SCAM.*Do not click, reply or pay/);
  });
  it("files a lab report and quotes what is printed", async () => {
    const r = await chat(rohan, "", pdf(["KMC Hospital Laboratory", "Patient Name: Meera Pai", "Fasting Blood Sugar 142 mg/dL", "Reference range 70-100 mg/dL"]));
    expect(r.outcome).toBe("FILED");
    expect(r.reply).toMatch(/Filed for Meera ji: Lab report\. Fasting sugar is 142 mg\/dL/);
    const doc = await db.emergencyVaultDoc.findFirstOrThrow({ where: { parentId: mum.id, addedVia: "WHATSAPP" }, orderBy: { createdAt: "desc" } });
    expect(doc.docType).toBe("LAB_REPORT");
    // The link works for anyone holding it, but only as sent.
    const link = new URL(r.reply.match(/https?:\/\/\S+sig=\S+/)[0]);
    const open = (u: URL) => fetch(`${BASE}${u.pathname}${u.search}`).then((x) => x.status);
    expect(await open(link)).toBe(200);
    expect(Number(link.searchParams.get("exp"))).toBeGreaterThan(0);
    const longer = new URL(link); longer.searchParams.set("exp", String(Number(link.searchParams.get("exp")) + 999_999));
    expect(await open(longer)).toBe(403);
  });
  it("never changes medicines until someone approves", async () => {
    const list = () => db.medication.findMany({ where: { parentId: mum.id, isActive: true, name: "Atorvastatin" } });
    const r = await chat(rohan, "", pdf(["Prescription Rx", "Patient Name: Meera Pai", "Atorvastatin 10 mg once daily at night"]));
    expect(r.reply).toMatch(/Nothing changes on the list until you approve/);
    expect(await list()).toHaveLength(0);
    const p = await db.medProposal.findFirstOrThrow({ where: { parentId: mum.id, name: "Atorvastatin", status: "PENDING" } });
    expect(await rohan.ok("/dashboard/documents")).toMatch(/Medicines to check/);
    expect((await clara(`/api/med-proposals/${p.id}`, "PATCH", { approve: true })).status).toBe(403);
    await rohan.ok(`/api/med-proposals/${p.id}`, "PATCH", { approve: true, dosage: "10 mg", slots: ["EVENING"] });
    expect(await list()).toMatchObject([{ dosage: "10 mg", scheduleSlot: "EVENING" }]);
    expect((await rohan(`/api/med-proposals/${p.id}`, "PATCH", { approve: true })).status).toBe(409);
  });
  it("asks who a paper is for when there are two members", async () => {
    const r = await chat(clara, "", pdf(["Manipal Hospital Laboratory", "Creatinine 0.9 mg/dL", "Reference range 0.6 to 1.2"]));
    expect(r.reply).toMatch(/Who is this for\?.*Joseph or Maria/);
    const count = () => db.emergencyVaultDoc.count({ where: { parentId: maria.id, addedVia: "WHATSAPP" } });
    expect(await count()).toBe(0);
    expect((await chat(clara, "Maria")).outcome).toBe("FILED");
    expect(await count()).toBe(1);
  });
  it("disconnects on STOP", async () => {
    expect(await from("919999900002", "stop")).toBe("STOP");
    expect(await db.whatsappLink.findUnique({ where: { phone: "919999900002" } })).toBeNull();
  });
});

describe("payments", () => {
  it("lets an urgent visit go ahead when a plan member's payment fails", async () => {
    const urgent = await visit(mum, { paymentStatus: "UNPAID", status: "PENDING" });
    const c = await rohan.ok("/api/payments/checkout", "POST", { kind: "booking", bookingId: urgent.id, method: "CARD" });
    const r = await rohan("/api/payments/confirm", "POST", { paymentId: c.paymentId, failed: true });
    expect(r.status).toBe(402);
    expect(r.json.error).toMatch(/still goes ahead/);
    expect((await get(urgent.id)).paymentStatus).toBe("PAY_LATER_INVOICE");
    expect(await db.notificationLog.findFirst({ where: { bookingId: urgent.id, body: { contains: `/dashboard/visits/${urgent.id}` } } })).toBeTruthy();
    const again = await rohan.ok("/api/payments/checkout", "POST", { kind: "booking", bookingId: urgent.id, method: "UPI" });
    await rohan.ok("/api/payments/confirm", "POST", { paymentId: again.paymentId });
    expect((await get(urgent.id)).paymentStatus).toBe("PAID");
    expect((await db.payment.findUniqueOrThrow({ where: { id: again.paymentId } })).method).toBe("UPI");
  });
  it("believes Razorpay's message only with its signature and the right amount", async () => {
    const b = await visit(mum, { paymentStatus: "UNPAID", status: "PENDING" });
    await db.payment.create({ data: { payerId: mum.payerId, bookingId: b.id, provider: "RAZORPAY", amount: 999, currency: "INR", status: "CREATED", providerRef: "order_test1", isSandbox: false } });
    const send = (amount: number, secret = "test-razorpay") => {
      const raw = JSON.stringify({ event: "payment.captured", payload: { payment: { entity: { order_id: "order_test1", method: "upi", amount, currency: "INR" } } } });
      return fetch(`${BASE}/api/payments/webhook`, { method: "POST", body: raw, headers: { "x-razorpay-signature": createHmac("sha256", secret).update(raw).digest("hex") } }).then((r) => r.status);
    };
    expect(await send(99900, "wrong")).toBe(401);
    expect(await send(100)).toBe(200);
    expect((await get(b.id)).paymentStatus, "a smaller amount must not count").toBe("UNPAID");
    expect(await send(99900)).toBe(200);
    expect((await get(b.id)).paymentStatus).toBe("PAID");
    expect(await db.payment.findFirst({ where: { providerRef: "order_test1" } })).toMatchObject({ status: "PAID", method: "UPI" });
  });
});
