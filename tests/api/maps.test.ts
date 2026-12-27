// The home pin, the area we serve, hospitals our desk has rung, and what the desk sees in an SOS.
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { agent, as, day, db, type Go } from "./http";

const HOME = { lat: 17.4462, lng: 78.3478 }, OUTSIDE = { lat: 17.4177, lng: 78.3391 };
const member = { fullName: "Pin Parent", relation: "Mother", dob: "1956-03-02", city: "HYD_GACHIBOWLI", address: "1 Test Towers", languages: "Telugu, English" };
let ananya: Go, rohan: Go, admin: Go, imran: Go, meera: Go, padma: string, imranId: string;
beforeAll(async () => {
  [ananya, rohan, admin, imran, meera] = await Promise.all(["ananya", "rohan", "admin", "imran", "meera"].map(as));
  padma = (await db.parentProfile.findFirstOrThrow({ where: { fullName: "Padma Reddy" } })).id;
  imranId = (await db.companionProfile.findFirstOrThrow({ where: { user: { email: "imran@demo.prime50.in" } } })).id;
});
afterAll(() => db.$disconnect());
const sosOf = (parentId: string) => db.sosAlert.findFirstOrThrow({ where: { parentId, status: "OPEN" } });
const lastTo = async (part: string) => (await db.notificationLog.findFirstOrThrow({ where: { recipient: { contains: part } }, orderBy: { createdAt: "desc" } })).body;

describe("the home pin", () => {
  it("is needed in the first area, must be inside it, and areas that open later take nobody yet", async () => {
    const add = (more: object) => ananya("/api/parents", "POST", { ...member, ...more });
    expect((await add({})).status).toBe(400);
    const out = await add(OUTSIDE); expect(out.status).toBe(409); expect(out.json.error).toMatch(/just outside/);
    expect((await add({ ...HOME, pincode: "12" })).status).toBe(400);
    expect(await db.parentProfile.count({ where: { fullName: "Pin Parent" } }), "nothing half made").toBe(0);
    const { parent } = await ananya.ok("/api/parents", "POST", { ...member, ...HOME, pincode: "500032" });
    expect(parent).toMatchObject({ ...HOME, pincode: "500032", pinnedBy: "Ananya Reddy" });
    const later = await add({ fullName: "No Pin", city: "MNG_CENTRAL" }); expect(later.status).toBe(409); expect(later.json.error).toMatch(/not open in Mangalore/);
  });
  it("makes no account at all when a first visit is outside the area", async () => {
    const r = await agent()("/api/welcome", "POST", { visit: { serviceType: "OPD_ESCORT", date: day(4), time: "10:00", place: "AIG" }, account: { name: "Out Side", email: "outside@example.com", phone: "+91 98450 33333", password: "long-enough-1", payerSegment: "INTER_STATE" }, member: { ...member, ...OUTSIDE } });
    expect(r.status, r.text).toBe(409); expect(await db.user.count({ where: { email: "outside@example.com" } })).toBe(0);
  });
  it("can be moved and removed only by the family", async () => {
    const url = `/api/parents/${padma}/pin`;
    expect((await rohan(url, "PATCH", HOME)).status).toBe(403); expect((await admin(url, "PATCH", HOME)).status).toBe(403); expect((await agent()(url, "PATCH", HOME)).status).toBe(401);
    expect((await ananya(url, "PATCH", OUTSIDE)).status).toBe(409);
    await ananya.ok(url, "DELETE"); expect(await db.parentProfile.findUniqueOrThrow({ where: { id: padma } })).toMatchObject({ lat: null, lng: null, pinnedBy: null });
    await ananya.ok(url, "PATCH", { ...HOME, pincode: "500032" });
  });
  it("keeps a pincode and a phone number once for people outside, and shows them to the desk", async () => {
    const go = agent(), d = { city: "HYD_GACHIBOWLI", pincode: "500008", phone: "+91 98450-44444" };
    await go.ok("/api/area-wait", "POST", { ...d, ...OUTSIDE }); await go.ok("/api/area-wait", "POST", d);
    expect((await go("/api/area-wait", "POST", { ...d, phone: "12" })).status).toBe(400);
    const rows = await db.areaWait.findMany({ where: { pincode: "500008" } }); expect(rows).toHaveLength(1); expect(JSON.stringify(rows)).not.toContain("17.41");
    expect(await admin.ok("/admin/areas")).toContain("+919845044444"); expect((await rohan("/admin/areas")).status).toBe(307);
    expect((await rohan(`/api/admin/area-wait/${rows[0].id}`, "DELETE")).status).toBe(403); await admin.ok(`/api/admin/area-wait/${rows[0].id}`, "DELETE");
    expect(await db.areaWait.count()).toBe(0);
  });
  it("finds only our own areas while Google Maps is not connected, and says so", async () => {
    const session = "test-session-1", r = await agent().ok("/api/places", "POST", { q: "gachi", city: "HYD_GACHIBOWLI", session });
    expect(r.simulated).toBe(true); expect(r.found.map((f: { id: string }) => f.id)).toEqual(["HYD_GACHIBOWLI"]);
    expect((await agent()("/api/places", "POST", { id: "some-place", session })).status).toBe(404);
  });
});

describe("who is sent", () => {
  it("keeps a helper's starting place rough, and from families", async () => {
    await imran.ok("/api/helper/start-place", "PATCH", { lat: 17.449123, lng: 78.362456 });
    expect(await db.companionProfile.findUniqueOrThrow({ where: { id: imranId } })).toMatchObject({ baseLat: 17.449, baseLng: 78.362 });
    expect((await rohan("/api/helper/start-place", "PATCH", HOME)).status).toBe(403);
  });
  it("offers one-press matches with travel time, and nobody whose police check has run out", async () => {
    const { booking } = await ananya.ok("/api/bookings", "POST", { parentId: padma, serviceType: "OPD_ESCORT", date: day(9), time: "10:00", hospitalOrLocation: "AIG Hospitals", payWith: "later" });
    await db.jobOffer.updateMany({ where: { bookingId: booking.id }, data: { status: "DECLINED" } });
    expect(await admin.ok("/admin/dispatch")).toMatch(/Imran[\s\S]{0,80}min away/);
    await db.companionProfile.update({ where: { id: imranId }, data: { policeExpiresAt: new Date(Date.now() + 5 * 864e5) } });
    const r = await admin(`/api/bookings/${booking.id}/status`, "PATCH", { status: "ASSIGNED", companionId: imranId });
    expect(r.status, "it would run out before the visit").toBe(400); expect(r.json.error).toMatch(/police check/);
    await db.companionProfile.update({ where: { id: imranId }, data: { policeExpiresAt: null } });
    await admin.ok(`/api/bookings/${booking.id}/status`, "PATCH", { status: "ASSIGNED", companionId: imranId });
    await imran.ok(`/api/bookings/${booking.id}/status`, "PATCH", { status: "EN_ROUTE" });
    await imran.ok(`/api/bookings/${booking.id}/location`, "POST", { lat: 17.45, lng: 78.36 });
    const seen = await ananya.ok(`/api/bookings/${booking.id}/location`); expect(seen.toHome.live).toBe(false); expect(seen.toHome.min).toBeGreaterThan(2);
    await db.booking.update({ where: { id: booking.id }, data: { status: "CANCELLED", liveLat: null, liveLng: null, liveAt: null } });
  });
});

it("tells the family who is coming, once, half an hour before a Hyderabad visit", async () => {
  const { booking } = await ananya.ok("/api/bookings", "POST", { parentId: padma, serviceType: "LIFE_ADMIN_ERRAND", date: day(12), time: "11:00", hospitalOrLocation: "Bank", payWith: "later" });
  await db.jobOffer.updateMany({ where: { bookingId: booking.id }, data: { status: "DECLINED" } });
  await db.booking.update({ where: { id: booking.id }, data: { status: "ASSIGNED", companionId: imranId, scheduledAt: new Date(Date.now() + 25 * 60_000) } });
  expect((await admin.ok("/api/cron/chai-check", "POST")).gate).toBe(1); expect((await admin.ok("/api/cron/chai-check", "POST")).gate).toBe(0);
  const [m, more] = await db.notificationLog.findMany({ where: { bookingId: booking.id, body: { startsWith: "For the gate" } } });
  expect(m.body).toMatch(/Imran Khan, \+91.*Padma.*MyGate/); expect(more).toBeUndefined();
  await db.booking.update({ where: { id: booking.id }, data: { status: "CANCELLED" } });
});

describe("SOS", () => {
  it("shows the desk hospitals and helpers, and a number only after someone has rung it", async () => {
    // A daughter far away presses. Her own position must not be used.
    await ananya.ok("/api/sos", "POST", { parentId: padma, at: { lat: 12.9, lng: 77.6, accuracy: 10 } });
    const a = await sosOf(padma); expect(a.lat).toBeNull();
    let page = await admin.ok("/admin/alerts");
    for (const t of ["Home pin. They may be somewhere else", "AIG Hospitals, Gachibowli", "Not checked by us", "Imran Khan", "traffic not counted", 'href="tel:108"', 'href="tel:112"']) expect(page).toContain(t);
    expect(page).not.toContain("Call emergency desk"); expect(page, "an unchecked number never shows").not.toContain("4244 4244");
    const aig = await db.hospital.findUniqueOrThrow({ where: { name: "AIG Hospitals, Gachibowli" } }), url = `/api/admin/hospitals/${aig.id}`, said = { erPhone: "+91 00000 90001", spokeTo: "Duty nurse", hasIcu: "yes", hasCathLab: "no" };
    expect((await ananya(url, "PUT", said)).status).toBe(403); expect((await admin(url, "PUT", { ...said, spokeTo: "" })).status).toBe(400);
    await admin.ok(url, "PUT", said); page = await admin.ok("/admin/alerts");
    expect(page).toContain("Call emergency desk"); expect(page).toContain('href="tel:+910000090001"'); expect(page).toContain("ICU, no cath lab");
    await db.hospital.update({ where: { id: aig.id }, data: { confirmedAt: new Date(Date.now() - 91 * 864e5) } });
    expect(await admin.ok("/admin/alerts"), "too old to trust").not.toContain("Call emergency desk");
  });
  it("asks a helper to go, with medicines only when the emergency consent is signed", async () => {
    const a = await sosOf(padma), phone = (await db.user.findFirstOrThrow({ where: { email: "imran@demo.prime50.in" } })).phone!, url = `/api/sos/${a.id}/helper`;
    await db.parentProfile.update({ where: { id: padma }, data: { emergencyConsentSigned: false } });
    expect((await ananya(url, "POST", { companionId: imranId })).status).toBe(403);
    await admin.ok(url, "POST", { companionId: imranId });
    expect(await lastTo(phone)).toMatch(/destination=17.4462,78.3478/); expect(await lastTo(phone)).not.toContain("Conditions");
    await db.parentProfile.update({ where: { id: padma }, data: { emergencyConsentSigned: true } });
    await admin.ok(url, "POST", { companionId: imranId }); expect(await lastTo(phone)).toContain("Conditions: High blood pressure");
    expect((await sosOf(padma)).notes).toMatch(/asked Imran Khan to go/);
    await db.companionPreference.create({ data: { parentId: padma, companionId: imranId, preference: "DO_NOT_MATCH" } });
    expect((await admin(url, "POST", { companionId: imranId })).status).toBe(400);
    await db.companionPreference.deleteMany({ where: { parentId: padma } });
    await admin.ok(`/api/sos/${a.id}/resolve`, "PATCH", { note: "Test over" }); expect((await admin(url, "POST", { companionId: imranId })).status).toBe(409);
  });
  it("uses the member's own phone, takes a late position, and wipes it when closed", async () => {
    const mum = await db.parentProfile.findFirstOrThrow({ where: { memberCardNumber: "P50-MNG-1042" } }), at = { lat: 12.8712, lng: 74.8431, accuracy: 25 };
    await db.sosAlert.deleteMany({ where: { parentId: mum.id, status: "OPEN" } });
    await db.parentProfile.update({ where: { id: mum.id }, data: { lat: null, lng: null } });
    await meera.ok("/api/sos", "POST", { parentId: mum.id });
    expect(await admin.ok("/admin/alerts")).toContain("no home pin and no position");
    expect((await meera.ok("/api/sos", "POST", { parentId: mum.id, at })).repeated).toBe(true);
    const a = await sosOf(mum.id); expect(a).toMatchObject({ lat: at.lat, lng: at.lng });
    expect(await admin.ok("/admin/alerts")).toContain("From their phone when they pressed");
    await admin.ok(`/api/sos/${a.id}/resolve`, "PATCH", { note: "Test over" });
    expect(await db.sosAlert.findUniqueOrThrow({ where: { id: a.id } })).toMatchObject({ lat: null, lng: null, accuracy: null, locatedAt: null });
  });
});
