// Joining by phone or Google, the helper's application, hours, pay, complaints, and who on our desk sees what.
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { agent, as, day, db, type Go, type Json } from "./http";

const PNG = Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==", "base64");
const paper = (kind: string) => { const f = new FormData(); f.set("data", JSON.stringify({ kind })); f.set("file", new File([PNG], "paper.png", { type: "image/png" })); return f; };
const RIGHT = { door: [1, 2], emergency: [0, 1], money: [1, 0], private: [1, 2], advice: [1, 0], rides: [1, 2] };
const byPhone = async (phone: string, go = agent()) => {
  const { demoCode } = await go.ok("/api/auth/phone", "POST", { phone });
  return { go, home: (await go.ok("/api/auth/phone", "PUT", { phone, code: demoCode })).home as string };
};
const byGoogle = async (name: string, go = agent(), q = "") => { await go(`/api/auth/google${q}`); return { go, r: await go("/api/auth/google/demo", "POST", { name }) }; };
const helperOf = (name: string) => db.companionProfile.findFirstOrThrow({ where: { user: { name } }, include: { user: true } });

let rohan: Go, clara: Go, admin: Go, sharmila: Go, mumId: string, sharmilaId: string;
beforeAll(async () => {
  [rohan, clara, admin, sharmila] = await Promise.all(["rohan", "clara", "admin", "sharmila"].map(as));
  mumId = (await db.parentProfile.findFirstOrThrow({ where: { fullName: "Meera Pai" } })).id;
  sharmilaId = (await helperOf("Sharmila Shetty").catch(() => db.companionProfile.findFirstOrThrow({ where: { user: { email: "sharmila@demo.prime50.in" } } }))).id;
});
afterAll(() => db.$disconnect());

describe("joining with a mobile number", () => {
  it("makes an account after the code and a few details, and signs in with the next code", async () => {
    const { go, home } = await byPhone("98450 11111");
    expect(home).toBe("/register/details");
    expect((await go("/dashboard")).status, "not in yet").toBe(307);
    expect((await go.ok("/api/auth/join", "POST", { as: "FAMILY", name: "Kiran Rao", payerSegment: "SAME_CITY" })).home).toBe("/dashboard/members/new");
    const u = await db.user.findUniqueOrThrow({ where: { phoneLogin: "+919845011111" } });
    expect(u).toMatchObject({ name: "Kiran Rao", role: "PAYER", email: null, hasPassword: false });
    expect(await go.ok("/account")).toContain("Kiran Rao");
    expect((await go("/api/auth/join", "POST", { as: "FAMILY", name: "Again", payerSegment: "NRI" })).status, "the proof works once").toBe(401);
    await db.phoneCode.deleteMany({ where: { phone: u.phoneLogin! } });
    expect((await byPhone("+91 9845011111")).home).toMatch(/^\/dashboard/);
  });

  it("refuses wrong, used and old codes, fast repeats and numbers from abroad, and never stores the code", async () => {
    const go = agent(), phone = "98450 22222", { demoCode } = await go.ok("/api/auth/phone", "POST", { phone });
    const row = await db.phoneCode.findFirstOrThrow({ where: { phone: "+919845022222" } });
    expect(JSON.stringify(row)).not.toContain(demoCode);
    expect((await go("/api/auth/phone", "POST", { phone })).status, "too soon").toBe(429);
    const wrong = demoCode === "000000" ? "111111" : "000000";
    for (let i = 0; i < 5; i++) expect((await go("/api/auth/phone", "PUT", { phone, code: wrong })).status).toBe(400);
    expect((await go("/api/auth/phone", "PUT", { phone, code: demoCode })).status, "locked after five tries").toBe(429);
    await db.phoneCode.update({ where: { id: row.id }, data: { fails: 0, expiresAt: new Date(Date.now() - 1000) } });
    expect((await go("/api/auth/phone", "PUT", { phone, code: demoCode })).status, "run out").toBe(400);
    await db.phoneCode.update({ where: { id: row.id }, data: { expiresAt: new Date(Date.now() + 60_000) } });
    await go.ok("/api/auth/phone", "PUT", { phone, code: demoCode });
    expect((await agent()("/api/auth/phone", "PUT", { phone, code: demoCode })).status, "used").toBe(400);
    for (const p of ["+44 7700 900123", "12345"]) expect((await go("/api/auth/phone", "POST", { phone: p })).status, p).toBe(400);
    expect((await agent()("/api/auth/join", "POST", { as: "FAMILY", name: "No Proof", payerSegment: "NRI" })).status).toBe(401);
  });

  it("lets a member in on their own phone only when the payer added the number and they say yes", async () => {
    const p = await db.parentProfile.create({ data: { ...(await copyOf("Meera Pai")), fullName: "Usha Test", userId: null } });
    expect((await clara(`/api/parents/${p.id}/login-phone`, "PUT", { phone: "98450 33333" })).status).toBeGreaterThanOrEqual(403);
    await rohan.ok(`/api/parents/${p.id}/login-phone`, "PUT", { phone: "98450 33333" });
    expect((await db.parentProfile.findUniqueOrThrow({ where: { id: p.id } })).userId, "nothing opens yet").toBeNull();
    const stranger = await byPhone("98450 44444");
    expect((await stranger.go("/api/auth/join", "POST", { as: "MEMBER", parentId: p.id })).status, "someone else's invitation").toBe(404);
    const { go } = await byPhone("98450 33333");
    expect(await go.ok("/register/details")).toContain("Usha Test");
    expect((await go.ok("/api/auth/join", "POST", { as: "MEMBER", parentId: p.id })).home).toBe("/parent");
    expect(await go.ok("/parent")).toContain("Usha");
    expect((await go(`/api/parents/${mumId}`)).status, "only themselves").toBeGreaterThanOrEqual(403);
  });

  it("adds a number to an open account, but never one that belongs to another", async () => {
    const { demoCode } = await clara.ok("/api/auth/phone", "POST", { phone: "98450 55555" });
    await clara.ok("/api/auth/phone", "PUT", { phone: "98450 55555", code: demoCode, add: true });
    await db.phoneCode.deleteMany({});
    const again = await rohan.ok("/api/auth/phone", "POST", { phone: "98450 55555" });
    expect((await rohan("/api/auth/phone", "PUT", { phone: "98450 55555", code: again.demoCode, add: true })).status).toBe(409);
  });
});

/** Everything a member needs, without what must be unique. */
async function copyOf(fullName: string) {
  const { id, userId, loginPhone, memberCardNumber, createdAt, ...rest } = await db.parentProfile.findFirstOrThrow({ where: { fullName } });
  void [id, userId, loginPhone, memberCardNumber, createdAt];
  return { ...rest, memberCardNumber: `P50-T${Date.now() % 100000}` };
}

describe("joining with Google", () => {
  it("makes an account, signs in the next time, and never opens an account by its email", async () => {
    const { go, r } = await byGoogle("Priya Google");
    expect(r.json.home).toBe("/register/details");
    await go.ok("/api/auth/join", "POST", { as: "FAMILY", name: "Priya Google", payerSegment: "NRI" });
    const u = await db.user.findFirstOrThrow({ where: { name: "Priya Google" } });
    expect(u).toMatchObject({ currency: "USD", hasPassword: false }); expect(u.googleId).toBeTruthy();
    expect((await byGoogle("Priya Google")).r.json.home).toMatch(/^\/dashboard/);
    // The same address typed at sign-up by someone who never proved it.
    await db.user.update({ where: { id: u.id }, data: { googleId: null } });
    const other = await byGoogle("Priya Google");
    expect(other.r.status).toBe(409);
    expect((await other.go("/dashboard")).status).toBe(307);
    expect((await agent()("/api/auth/google/demo", "POST", { name: "Straight In" })).status, "without starting at the button").toBe(400);
  });
});

describe("a helper's application", () => {
  it("goes from a phone number to a first job, and not a step sooner", async () => {
    const { go } = await byPhone("98450 66666");
    expect((await go.ok("/api/auth/join", "POST", { as: "HELPER", name: "Lata Nayak", city: "MNG_CENTRAL", tier: "CARE_COMPANION", languages: "Konkani, English", qualification: "GNM nursing" })).home).toBe("/companion/start");
    const c = await helperOf("Lata Nayak"), now = () => db.companionProfile.findUniqueOrThrow({ where: { id: c.id } });
    expect(c).toMatchObject({ isActive: false, takingJobs: false, aadhaarVerified: false });
    expect((await go("/companion")).location).toMatch(/\/companion\/start$/);
    expect((await go("/api/companion/taking-jobs", "PATCH", { on: true })).status, "cannot take jobs yet").toBeGreaterThanOrEqual(400);
    expect((await go("/api/helper/submit", "POST")).status, "nothing sent yet").toBe(400);
    expect((await admin(`/api/admin/companions/${c.id}`, "PATCH", { isActive: true })).status, "no checks yet").toBe(400);

    for (const k of ["PHOTO", "IDENTITY", "POLICE", "TRAINING"]) await go.ok("/api/helper/paper", "POST", paper(k));
    expect((await go("/api/helper/lesson", "POST", { lesson: "door", answers: [0, 0] })).status).toBe(400);
    for (const [lesson, answers] of Object.entries(RIGHT)) await go.ok("/api/helper/lesson", "POST", { lesson, answers });
    await go.ok("/api/helper/submit", "POST");
    expect(await go.ok("/companion/start")).toContain("Our desk is checking");
    expect((await admin(`/api/admin/companions/${c.id}`, "PATCH", { isActive: true })).status, "papers not checked").toBe(400);

    const papers = await db.helperPaper.findMany({ where: { companionId: c.id } }), id = papers.find((p) => p.kind === "IDENTITY")!;
    expect((await go(id.fileUrl)).status).toBe(200); expect((await admin(id.fileUrl)).status).toBe(200);
    for (const who of [rohan, sharmila, agent()]) expect((await who(id.fileUrl)).status, "identity papers are private").toBeGreaterThanOrEqual(400);
    expect(await db.staffLook.count({ where: { aboutId: c.id } }), "opening it is written down").toBeGreaterThan(0);
    expect((await go(`/api/admin/papers/${id.id}`, "PATCH", { ok: true })).status).toBe(403);

    // One is refused and sent again.
    expect((await admin(`/api/admin/papers/${id.id}`, "PATCH", { ok: false })).status, "needs a reason").toBe(400);
    await admin.ok(`/api/admin/papers/${id.id}`, "PATCH", { ok: false, note: "The photo is blurred." });
    expect(await go.ok("/companion/start")).toContain("The photo is blurred.");
    await go.ok("/api/helper/paper", "POST", paper("IDENTITY"));
    expect(await admin.ok(`/admin/companions/${c.id}`)).toContain("Please check");
    for (const p of await db.helperPaper.findMany({ where: { companionId: c.id, status: "WAITING" } })) await admin.ok(`/api/admin/papers/${p.id}`, "PATCH", { ok: true });
    expect(await now()).toMatchObject({ aadhaarVerified: true, policeVerified: true, credentialChecked: true, isActive: false });
    await admin.ok(`/api/admin/companions/${c.id}`, "PATCH", { isActive: true });
    expect(await now()).toMatchObject({ isActive: true, takingJobs: true });
    expect((await go("/companion")).status).toBe(200);
    // The face is for families they visit, and nobody else.
    const photo = (await now()).photoUrl!;
    expect((await clara(photo)).status).toBeGreaterThanOrEqual(400);
    const b = await visit(c.id, { scheduledAt: new Date(Date.now() + 150 * 864e5) });
    expect((await rohan(photo)).status).toBe(200);
    expect(await rohan.ok(`/dashboard/visits/${b.id}`)).toContain("first visit with Meera");
    await db.booking.delete({ where: { id: b.id } });
    // Leaving wipes the papers, the face and the number.
    await go.ok("/api/account", "DELETE", {});
    expect(await db.helperPaper.count({ where: { companionId: c.id } })).toBe(0);
    expect(await db.user.findUniqueOrThrow({ where: { id: c.userId } })).toMatchObject({ phoneLogin: null });
    expect((await now()).photoUrl).toBeNull();
    for (const url of [photo, id.fileUrl]) expect((await admin(url)).status).toBe(404);
    await db.companionProfile.update({ where: { id: c.id }, data: { isActive: false, takingJobs: false } });
  });
});

const visit = async (companionId: string | null, data: Json = {}) => {
  const p = await db.parentProfile.findUniqueOrThrow({ where: { id: mumId } });
  return db.booking.create({ data: { parentId: p.id, payerId: p.payerId, companionId, status: companionId ? "ASSIGNED" : "PENDING", serviceType: "OPD_ESCORT", scheduledAt: new Date(Date.now() + 36e5), hospitalOrLocation: "KMC", priceAmount: 999, currency: "INR", ...data } });
};

describe("working hours, leave and the start code", () => {
  it("never offers a job outside a helper's hours or on their leave", async () => {
    await db.companionProfile.updateMany({ where: { id: { not: sharmilaId } }, data: { takingJobs: false } });
    const ask = async (d: string) => { const { booking } = await rohan.ok("/api/bookings", "POST", { parentId: mumId, serviceType: "OPD_ESCORT", date: d, time: "11:00", hospitalOrLocation: "KMC", payWith: "later" }); const n = await db.jobOffer.count({ where: { bookingId: booking.id } }); await rohan.ok(`/api/bookings/${booking.id}/cancel`, "POST", {}); return n; };
    const d = day(131);
    expect((await sharmila("/api/helper/hours", "PATCH", { workDays: [], workFrom: 0, workTo: 1440 })).status).toBe(400);
    await sharmila.ok("/api/helper/hours", "PATCH", { workDays: [0, 1, 2, 3, 4, 5, 6], workFrom: 840, workTo: 1200 });
    expect(await ask(d), "starts at two").toBe(0);
    await sharmila.ok("/api/helper/hours", "PATCH", { workDays: [0, 1, 2, 3, 4, 5, 6], workFrom: 0, workTo: 1440 });
    await sharmila.ok("/api/helper/leave", "POST", { fromDay: d, toDay: d });
    expect(await ask(d), "on leave").toBe(0);
    const l = await db.helperLeave.findFirstOrThrow({ where: { companionId: sharmilaId, fromDay: d } });
    await clara(`/api/helper/leave/${l.id}`, "DELETE");
    expect(await db.helperLeave.count({ where: { id: l.id } })).toBe(1);
    await sharmila.ok(`/api/helper/leave/${l.id}`, "DELETE");
    expect(await ask(d)).toBe(1);
    await db.companionProfile.updateMany({ where: { isActive: true }, data: { takingJobs: true } });
  });

  it("starts with the family's code, refuses a wrong one, and says so when there is none", async () => {
    await db.booking.updateMany({ where: { companionId: sharmilaId, status: { in: ["EN_ROUTE", "IN_PROGRESS"] } }, data: { status: "COMPLETED" } });
    const b = await visit(sharmilaId), move = (status: string, x = {}) => sharmila(`/api/bookings/${b.id}/status`, "PATCH", { status, ...x });
    const code = (await rohan.ok(`/dashboard/visits/${b.id}`)).match(/Start code<\/span><strong[^>]*>(\d{4})</)?.[1];
    expect(code).toBeTruthy();
    expect(await sharmila.ok(`/companion/visit/${b.id}`), "the helper has to ask").not.toContain(`>${code}<`);
    expect((await move("EN_ROUTE", { etaMin: 20 })).status).toBe(200);
    expect(await rohan.ok(`/dashboard/visits/${b.id}`)).toContain("Expected by");
    await sharmila.ok(`/api/bookings/${b.id}/eta`, "PATCH", { minutes: 45 });
    expect((await clara(`/api/bookings/${b.id}/eta`, "PATCH", { minutes: 45 })).status).toBe(403);
    expect((await move("IN_PROGRESS", { code: code === "0000" ? "1111" : "0000" })).status).toBe(400);
    expect((await move("IN_PROGRESS", { code })).status).toBe(200);
    expect(await db.booking.findUniqueOrThrow({ where: { id: b.id } })).toMatchObject({ startProof: "CODE" });
    await move("COMPLETED");
    const second = await visit(sharmilaId, { scheduledAt: new Date(Date.now() + 9e6) });
    for (const status of ["EN_ROUTE", "IN_PROGRESS"]) await sharmila.ok(`/api/bookings/${second.id}/status`, "PATCH", { status });
    expect((await db.booking.findUniqueOrThrow({ where: { id: second.id } })).startProof).toBe("NO_CODE");
    expect(await db.notificationLog.count({ where: { bookingId: second.id, body: { contains: "start code was not used" } } })).toBeGreaterThan(0);
    await sharmila.ok(`/api/bookings/${second.id}/status`, "PATCH", { status: "COMPLETED" });
  });

  it("shows who is coming instead when a helper does not turn up", async () => {
    const nithin = (await db.companionProfile.findFirstOrThrow({ where: { user: { email: "nithin@demo.prime50.in" } } })).id;
    const b = await visit(nithin, { scheduledAt: new Date(Date.now() + 155 * 864e5), helperNote: "Sharmila could not come, so Nithin is coming instead.", backupDueAt: new Date(Date.now() + 36e5) });
    await db.bookingEvent.create({ data: { bookingId: b.id, companionId: sharmilaId, kind: "NO_SHOW", byName: "Test" } });
    const page = await rohan.ok(`/dashboard/visits/${b.id}`);
    expect(page).toContain("Your replacement is arranged"); expect(page).toContain("could not come"); expect(page).toMatch(/Nithin[^<]* is coming instead/);
    await db.booking.update({ where: { id: b.id }, data: { companionId: null, status: "PENDING" } });
    expect(await rohan.ok(`/dashboard/visits/${b.id}`)).toContain("We are finding someone else");
    await db.booking.update({ where: { id: b.id }, data: { status: "CANCELLED" } });
  });
});

describe("pay", () => {
  it("keeps bank details sealed and pays each visit once", async () => {
    expect((await sharmila("/api/helper/bank", "PUT", { kind: "UPI", holder: "Sharmila", upi: "nonsense" })).status).toBe(400);
    await sharmila.ok("/api/helper/bank", "PUT", { kind: "BANK", holder: "Sharmila Test", account: "123456789012", ifsc: "sbin0001234" });
    expect(JSON.stringify(await db.helperBank.findUniqueOrThrow({ where: { companionId: sharmilaId } }))).not.toContain("123456789012");
    expect(await sharmila.ok("/companion/earnings")).toContain("ending 9012");
    await visit(sharmilaId, { status: "REPORT_SENT", scheduledAt: new Date(Date.now() - 35 * 864e5) }); // a month that is over
    // Two people press the button at the same moment.
    await Promise.all([admin("/api/admin/payouts", "POST"), admin("/api/admin/payouts", "POST")]);
    await admin.ok("/api/admin/payouts", "POST");
    const p = await db.payout.findMany({ where: { companionId: sharmilaId }, include: { items: true } });
    expect(p).toHaveLength(1);
    expect(p[0].amount).toBe(p[0].items.reduce((n, i) => n + i.amount, 0));
    expect((await rohan(`/api/admin/payouts/${p[0].id}`, "POST")).status).toBe(403);
    expect((await admin.ok(`/api/admin/payouts/${p[0].id}`, "POST")).bank).toMatchObject({ account: "123456789012", ifsc: "SBIN0001234" });
    expect(await admin.ok("/admin/payouts")).not.toContain("123456789012");
    await admin.ok(`/api/admin/payouts/${p[0].id}`, "PATCH", { reference: "UTR12345" });
    expect((await admin(`/api/admin/payouts/${p[0].id}`, "PATCH", { reference: "UTR99999" })).status).toBe(409);
    expect(await sharmila.ok("/companion/earnings")).toContain("UTR12345");
  });
});

describe("complaints", () => {
  it("gives a number, a name and a deadline, and says so when we are late", async () => {
    const c = await rohan.ok("/api/cases", "POST", { topic: "A bill or refund", text: "I was charged twice, I think." });
    expect(c.number).toMatch(/^C-\d{6}$/); expect(c.owner).toBeTruthy(); expect(c.message).toContain("will answer by");
    expect((await rohan.ok("/api/cases", "POST", { topic: "A bill or refund", text: "I was charged twice, I think." })).id, "a double tap").toBe(c.id);
    for (const who of [clara, sharmila]) { expect((await who(`/api/cases/${c.id}`, "POST", { text: "Hello there" })).status).toBe(404); expect((await who.ok("/help"))).not.toContain(c.number); }
    await db.supportCase.update({ where: { id: c.id }, data: { dueAt: new Date(Date.now() - 1000) } });
    await admin.ok("/api/cron/chai-check", "POST"); await admin.ok("/api/cron/chai-check", "POST");
    expect(await db.notificationLog.count({ where: { body: { startsWith: `LATE: case ${c.number}` } } }), "said once").toBe(1);
    expect(await rohan.ok("/help")).toContain("We are late");
    await admin.ok(`/api/cases/${c.id}`, "POST", { text: "You were charged once. The other line is a hold." });
    expect((await admin(`/api/cases/${c.id}`, "PATCH", { close: true })).status, "only the family settles it").toBe(404);
    expect(await rohan.ok("/help")).toContain("The other line is a hold.");
    await rohan.ok(`/api/cases/${c.id}`, "PATCH", { close: true });
    await rohan.ok(`/api/cases/${c.id}`, "POST", { text: "It is still there today." });
    expect(await db.supportCase.findUniqueOrThrow({ where: { id: c.id } })).toMatchObject({ status: "OPEN", lateAt: null });
  });
});

describe("our own desk", () => {
  it("opens only the records each person needs", async () => {
    const root = await db.user.findUniqueOrThrow({ where: { email: "admin@demo.prime50.in" } });
    const two = await db.user.create({ data: { email: "desk2@demo.prime50.in", name: "Desk Two", passwordHash: root.passwordHash, role: "ADMIN" } });
    expect((await admin(`/api/admin/staff/${root.id}`, "PATCH", { areas: ["MONEY"] })).status, "not their own").toBe(400);
    await admin.ok(`/api/admin/staff/${two.id}`, "PATCH", { areas: ["HELPERS"] });
    const desk = await as("desk2");
    for (const p of ["/admin", "/admin/companions", `/admin/companions/${sharmilaId}`, "/admin/cases", "/admin/messages"]) expect((await desk(p)).status, p).toBe(200);
    for (const p of ["/admin/dispatch", "/admin/alerts", "/admin/care", `/admin/care/${mumId}`, "/admin/quality", "/admin/payouts", "/admin/team", "/admin/corporate", "/admin/hospital-intake"]) expect((await desk(p)).status, p).toBe(307);
    for (const [p, m, d] of [[`/api/parents/${mumId}`, "GET"], [`/api/parents/${mumId}/vault`, "GET"], ["/api/admin/payouts", "POST"], [`/api/admin/staff/${root.id}`, "PATCH", { areas: ["MONEY"] }], ["/api/admin/care", "GET"], ["/api/admin/corporate", "GET"]] as [string, string, Json?][]) {
      const r = await desk(p, m, d);
      if (p === "/api/admin/corporate" && r.status === 200) expect(JSON.stringify(r.json)).not.toContain("INFOSYS"); else expect(r.status, `${m} ${p}`).toBeGreaterThanOrEqual(403);
    }
    const home = await desk.ok("/admin");
    for (const secret of ["Meera Pai", "Maria", "Penicillin"]) expect(home, secret).not.toContain(secret);
    // A customer's complaint is not theirs to read.
    const c = await rohan.ok("/api/cases", "POST", { topic: "Something else", text: "A private family matter." });
    expect(c.owner).not.toBe("Desk Two");
    expect(await desk.ok("/admin/cases")).not.toContain("A private family matter.");
    expect((await desk(`/api/cases/${c.id}`, "POST", { text: "Let me look" })).status).toBe(404);
    const h = await sharmila.ok("/api/cases", "POST", { topic: "My pay", text: "Where is last week's pay?" });
    expect(await desk.ok("/admin/cases")).toContain(h.number);
    await db.supportCase.updateMany({ where: { ownerId: two.id }, data: { ownerId: root.id } });
    await db.user.delete({ where: { id: two.id } });
  });

  it("shows a family what their plan includes, and the visits used and left", async () => {
    const page = await rohan.ok("/dashboard/plan");
    for (const t of ["Visits used", "Visits left", "Not included"]) expect(page, t).toContain(t);
  });
});
