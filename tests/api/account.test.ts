// Contact and Careers, new passwords, and deleting an account.
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { makeResetToken } from "@/lib/reset-token";
import { agent, as, day, db, pages, type Go } from "./http";

process.env.JWT_SECRET = "test-only-secret-test-only-secret-1234"; // the test server's own
let admin: Go, rohan: Go;
const PDF = new File([Buffer.from("%PDF-1.4 my cv")], "cv.pdf", { type: "application/pdf" });
const send = (go: Go, data: object, cv?: File) => { const f = new FormData(); f.set("data", JSON.stringify(data)); if (cv) f.set("cv", cv); return go("/api/enquiries", "POST", f); };
const join = async (email: string, password = "first-password") => { const go = agent(); await go.ok("/api/auth/register", "POST", { name: "Test Person", email, password, payerSegment: "INTER_STATE", phone: "+91 90000 00077" }); return go; };
beforeAll(async () => { [admin, rohan] = await Promise.all(["admin", "rohan"].map(as)); });
afterAll(() => db.$disconnect());

describe("contact and careers", () => {
  it("opens every public page to visitors", () => pages(agent(), ["/contact", "/careers", "/privacy", "/terms", "/delete-account", "/forgot"]));
  it("saves a message and an application, for admin only", async () => {
    const who = { name: "Asha Naik", email: "asha@example.com" };
    expect((await send(agent(), { kind: "CONTACT", ...who, topic: "A complaint", message: "Please call me back" })).status).toBe(200);
    expect((await send(agent(), { kind: "CAREER", ...who, topic: "Club host", city: "Goa", languages: "Konkani", message: "I run a walking group" }, PDF)).status).toBe(200);
    const list = await admin.ok("/admin/messages");
    expect(list).toContain("Please call me back"); expect(list).toContain("walking group");
    expect((await rohan("/admin/messages")).status).toBe(307);
    const job = await db.enquiry.findFirstOrThrow({ where: { kind: "CAREER" } });
    expect((await admin(job.cvUrl!)).text).toContain("my cv");
    for (const go of [rohan, agent()]) expect((await go(job.cvUrl!)).status).toBeGreaterThanOrEqual(401);
    expect((await rohan(`/api/admin/enquiries/${job.id}`, "PATCH", { answered: true })).status).toBe(403);
    await admin.ok(`/api/admin/enquiries/${job.id}`, "PATCH", { answered: true });
    await admin.ok(`/api/admin/enquiries/${job.id}`, "DELETE");
    expect((await admin(job.cvUrl!)).status).toBe(404);
    // The desk's note does not repeat what the person wrote.
    expect((await db.notificationLog.findFirstOrThrow({ where: { body: { startsWith: "New job application" } } })).body).not.toMatch(/Asha|asha@/);
  });
  it("turns away robots, bad files and empty forms", async () => {
    const n = await db.enquiry.count(), who = { name: "Bot", email: "bot@example.com" };
    expect((await send(agent(), { kind: "CONTACT", ...who, topic: "A complaint", message: "buy buy buy", website: "http://spam" })).status).toBe(200);
    expect((await send(agent(), { kind: "CONTACT", ...who, topic: "Made up", message: "hello there" })).status).toBe(400);
    expect((await send(agent(), { kind: "CAREER", ...who, topic: "Club host", city: "Goa", languages: "Hindi", message: "hello there" }, new File(["<script>"], "cv.pdf"))).status).toBe(400);
    expect(await db.enquiry.count()).toBe(n);
  });
});

describe("passwords", () => {
  it("a link sets a new password once and signs out other devices", async () => {
    const other = await join("reset@example.com"), user = await db.user.findUniqueOrThrow({ where: { email: "reset@example.com" } }), token = await makeResetToken(user);
    expect((await other("/account")).status).toBe(200);
    const go = agent();
    await go.ok("/api/auth/reset", "POST", { token, password: "second-password" });
    expect((await go("/account")).status).toBe(200);
    expect((await other("/account")).status, "the old session").toBe(307);
    expect((await agent()("/api/auth/reset", "POST", { token, password: "third-password" })).status).toBe(400);
    expect((await agent()("/api/auth/login", "POST", { email: user.email, password: "first-password" })).status).toBe(401);
    await agent().ok("/api/auth/login", "POST", { email: user.email, password: "second-password" });
  });
  it("says so when email is not connected", async () => { expect((await agent()("/api/auth/forgot", "POST", { email: "rohan@demo.prime50.in" })).status).toBe(503); });
});

describe("deleting an account", () => {
  it("removes a family's records and files, keeps the bare visit, and leaves everyone else alone", async () => {
    const go = await join("leaver@example.com"), email = "leaver@example.com";
    await go.ok("/api/parents", "POST", { fullName: "Leaving Parent", relation: "Mother", dob: "1956-03-02", city: "HYD_GACHIBOWLI", lat: 17.4462, lng: 78.3478, address: "9 Secret Lane", languages: "Konkani", emergencyContactName: "Test Person", emergencyContactPhone: "+91 90000 00077", emergencyConsentSigned: true });
    const user = await db.user.findUniqueOrThrow({ where: { email } }), p = await db.parentProfile.findFirstOrThrow({ where: { payerId: user.id } });
    const f = new FormData(); f.set("docType", "OTHER"); f.set("title", "Private paper"); f.set("file", PDF);
    await go.ok(`/api/parents/${p.id}/vault`, "POST", f);
    const { fileUrl } = await db.emergencyVaultDoc.findFirstOrThrow({ where: { parentId: p.id } });
    await go.ok("/api/bookings", "POST", { parentId: p.id, serviceType: "OPD_ESCORT", date: day(40), time: "10:00", hospitalOrLocation: "Leaving Hospital", specialNotes: "Private note", payWith: "later" });
    const others = await db.vitalLog.count() + await db.medication.count();

    expect((await go("/api/account", "DELETE", { password: "wrong" })).status).toBe(403);
    await go.ok("/api/account", "DELETE", { password: "first-password" });
    expect((await go("/account")).status).toBe(307);
    expect((await agent()("/api/auth/login", "POST", { email, password: "first-password" })).status).toBe(401);
    const b = await db.booking.findFirstOrThrow({ where: { parentId: p.id } });
    expect(b).toMatchObject({ status: "CANCELLED", hospitalOrLocation: "Removed", specialNotes: null });
    const after = await db.parentProfile.findUniqueOrThrow({ where: { id: p.id } }), who = await db.user.findUniqueOrThrow({ where: { id: user.id } });
    expect(JSON.stringify([after, who])).not.toMatch(/Leaving|Secret|leaver@|00077|Test Person/);
    expect(await db.emergencyVaultDoc.count({ where: { parentId: p.id } }) + await db.notificationLog.count({ where: { OR: [{ parentId: p.id }, { userId: user.id }, { bookingId: b.id }] } })).toBe(0);
    expect((await admin(fileUrl!)).status).toBe(404);
    expect(await db.vitalLog.count() + await db.medication.count()).toBe(others);
    // The same email can start again.
    await join(email);
  });
  it("asks a companion to hand over visits first, and leaves demo people and staff alone", async () => {
    const sharmila = await as("sharmila");
    for (const go of [sharmila, rohan, admin]) expect((await go("/api/account", "DELETE", { password: "demo1234" })).status).toBe(400);
    const made = await admin.ok("/api/admin/companions", "POST", { name: "Leaving Helper", email: "helper@example.com", phone: "+91 90000 00088", city: "UDUPI", languages: "Tulu", qualification: "First Aid" });
    const password = made.message.split(": ").pop(), go = agent();
    await go.ok("/api/auth/login", "POST", { email: "helper@example.com", password });
    const c = await db.companionProfile.findFirstOrThrow({ where: { user: { email: "helper@example.com" } } }), any = await db.booking.findFirstOrThrow({ where: { status: "PENDING" } });
    await db.booking.update({ where: { id: any.id }, data: { status: "ASSIGNED", companionId: c.id } });
    expect((await go("/api/account", "DELETE", { password })).status).toBe(409);
    await db.booking.update({ where: { id: any.id }, data: { status: "PENDING", companionId: null } });
    await go.ok("/api/account", "DELETE", { password });
    expect(await db.companionProfile.findUniqueOrThrow({ where: { id: c.id }, include: { user: true } })).toMatchObject({ isActive: false, user: { name: "Deleted account", phone: null } });
  });
});
