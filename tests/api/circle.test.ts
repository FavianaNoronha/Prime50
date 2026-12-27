// Family circle, missed medicines, spending with receipts, care manager, doctor summary and government help.
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import type { ParentProfile, User } from "@prisma/client";
import { agent, as, day, db, type Go } from "./http";

let rohan: Go, clara: Go, ananya: Go, meera: Go, neha: Go, admin: Go, sharmila: Go, savio: Go, hospital: Go;
let mum: ParentProfile, joseph: ParentProfile, nehaU: User;
const png = () => new File([Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==", "base64")], "receipt.png", { type: "image/png" });
const withFile = (data: object, name: string) => { const f = new FormData(); f.set("data", JSON.stringify(data)); f.set(name, png()); return f; };
const link = () => db.familyLink.findFirstOrThrow({ where: { parentId: mum.id, userId: nehaU.id } });
const allow = async (rights: object) => rohan.ok(`/api/family/${(await link()).id}`, "PATCH", rights);
const shared = () => `/dashboard/shared/${mum.id}`;
const told = (userId: string, text: string) => db.notificationLog.count({ where: { userId, body: { contains: text } } });

beforeAll(async () => {
  [rohan, clara, ananya, meera, neha, admin, sharmila, savio, hospital] = await Promise.all(["rohan", "clara", "ananya", "meera", "neha", "admin", "sharmila", "savio", "hospital"].map(as));
  mum = await db.parentProfile.findFirstOrThrow({ where: { fullName: "Meera Pai" } });
  joseph = await db.parentProfile.findFirstOrThrow({ where: { fullName: "Joseph Fernandes" } });
  nehaU = await db.user.findFirstOrThrow({ where: { name: "Neha Pai" } });
});
afterAll(() => db.$disconnect());

describe("family circle", () => {
  it("shows a relative only what is switched on, and changes at once", async () => {
    await allow({ seeVisits: false, seeHealth: false, seeDocuments: false, seeSpending: false, getAlerts: false });
    let page = await neha.ok(shared());
    expect(page).toContain("To do");
    for (const secret of ["Telmisartan", "KMC Hospital", "Auto rickshaw", "Visit report", "Star Health Gold", "Penicillin", "Kadri Temple Road", "<h2 class=\"display mb-3 text-3xl\">Documents"]) expect(page, secret).not.toContain(secret);
    await allow({ seeHealth: true });
    page = await neha.ok(shared());
    expect(page).toContain("Telmisartan"); expect(page).not.toContain("Auto rickshaw");
    await allow({ seeSpending: true, seeHealth: false });
    page = await neha.ok(shared());
    expect(page).toContain("Auto rickshaw"); expect(page).not.toContain("Not ticked yet");
  });

  it("keeps every other door closed to a relative, even with everything on", async () => {
    await allow({ seeVisits: true, seeHealth: true, seeDocuments: true, seeSpending: true, getAlerts: true });
    const booking = await db.booking.findFirstOrThrow({ where: { parentId: mum.id } }), med = await db.medication.findFirstOrThrow({ where: { parentId: mum.id } });
    const doc = await db.emergencyVaultDoc.findFirstOrThrow({ where: { parentId: mum.id } }), spent = await db.visitExpense.findFirstOrThrow({ where: { parentId: mum.id, paidBackAt: null } });
    expect((await neha(`/dashboard/visits/${booking.id}`)).status).toBe(404);
    for (const [url, method, data] of [
      [`/api/bookings/${booking.id}/cancel`, "GET"], [`/api/bookings/${booking.id}/live`, "GET"], [`/api/medications/${med.id}/toggle-taken`, "PATCH", { taken: true }],
      [`/api/documents/${doc.id}`, "DELETE"], [`/api/expenses/${spent.id}`, "PATCH", { paidBack: true }], ["/api/care-messages", "POST", { parentId: mum.id, text: "Hello" }],
      [`/api/parents/${mum.id}/med-alerts`, "PATCH", { on: false }], ["/api/family", "POST", { parentId: mum.id, name: "A friend", relation: "Friend" }], [`/api/family/${(await link()).id}`, "PATCH", { seeHealth: true }],
    ] as [string, string, object?][]) expect([403, 404], `${method} ${url}`).toContain((await neha(url, method, data)).status);
    expect((await db.visitExpense.findUniqueOrThrow({ where: { id: spent.id } })).paidBackAt).toBeNull();
  });

  it("other families, companions and desks see nothing", async () => {
    expect((await clara(shared())).status).toBe(404); expect((await ananya(shared())).status).toBe(404);
    for (const who of [clara, savio, hospital, admin]) expect((await who("/api/tasks", "POST", { parentId: mum.id, title: "Not mine" })).status).toBe(403);
    expect((await agent()("/api/tasks", "POST", { parentId: mum.id, title: "Nobody" })).status).toBe(401);
    expect((await clara(`/api/family/${(await link()).id}`, "DELETE")).status).toBe(403);
    expect((await neha(`/dashboard/shared/${joseph.id}`)).status).toBe(404);
  });

  it("opens a file for a relative only while that part is on", async () => {
    const form = withFile({}, "file"); form.delete("data"); form.set("docType", "INSURANCE"); form.set("title", "Circle paper");
    await rohan.ok(`/api/parents/${mum.id}/vault`, "POST", form);
    const { fileUrl } = await db.emergencyVaultDoc.findFirstOrThrow({ where: { title: "Circle paper" } });
    await allow({ seeDocuments: true }); expect((await neha(fileUrl!)).status).toBe(200);
    await allow({ seeDocuments: false }); expect((await neha(fileUrl!)).status).toBeGreaterThanOrEqual(400);
    expect((await clara(fileUrl!)).status).toBeGreaterThanOrEqual(400);
  });

  it("an invitation works once, runs out, and is never stored in readable form", async () => {
    const { url } = await rohan.ok("/api/family", "POST", { parentId: mum.id, name: "Kiran Pai", relation: "Son", seeHealth: true });
    const code = url.split("/").pop();
    expect(JSON.stringify(await db.familyLink.findMany({ where: { name: "Kiran Pai" } }))).not.toContain(code);
    const kiran = agent();
    expect(await kiran.ok(`/join/${code}`)).toContain("Create an account");
    expect((await kiran("/api/family/join", "POST", { code })).status).toBe(401);
    expect((await rohan("/api/family/join", "POST", { code })).status).toBe(400);
    expect((await neha("/api/family/join", "POST", { code })).status).toBe(409);
    expect((await sharmila("/api/family/join", "POST", { code })).status).toBe(403);
    await kiran.ok("/api/auth/register", "POST", { name: "Kiran Pai", email: "kiran.circle@example.com", password: "long-enough-pass", phone: "+91 00000 77001", payerSegment: "INTER_STATE", acceptTerms: true });
    expect((await kiran.ok("/api/family/join", "POST", { code })).home).toBe(shared());
    // Someone with no member of their own lands on the shared page.
    expect((await kiran("/dashboard")).location).toBe(shared());
    expect((await ananya("/api/family/join", "POST", { code })).status).toBe(404);
    const late = (await rohan.ok("/api/family", "POST", { parentId: mum.id, name: "Late", relation: "Son" })).url.split("/").pop();
    await db.familyLink.updateMany({ where: { name: "Late" }, data: { codeExpires: new Date(Date.now() - 1000) } });
    expect((await ananya("/api/family/join", "POST", { code: late })).status).toBe(404);
    await rohan.ok(`/api/family/${(await db.familyLink.findFirstOrThrow({ where: { name: "Kiran Pai" } })).id}`, "DELETE");
    expect((await kiran(shared())).status).toBe(404);
  });

  it("everyone shares one to-do list and calendar", async () => {
    await neha.ok("/api/tasks", "POST", { parentId: mum.id, title: "Order the walking stick", dueOn: day(2), who: "Neha" });
    expect(await rohan.ok("/dashboard/family")).toContain("Order the walking stick");
    const t = await db.familyTask.findFirstOrThrow({ where: { title: "Order the walking stick" } });
    expect((await clara(`/api/tasks/${t.id}`, "PATCH", { done: true })).status).toBe(403);
    await meera.ok(`/api/tasks/${t.id}`, "PATCH", { done: true });
    expect(await db.familyTask.findUniqueOrThrow({ where: { id: t.id } })).toMatchObject({ doneBy: "Meera Pai" });
  });
});

describe("missed medicines", () => {
  const cron = (at: string) => admin.ok(`/api/cron/chai-check?at=${at}`, "POST");
  it("reminds the member, then tells the family once, and relatives only with both permissions", async () => {
    await db.medication.updateMany({ where: { parentId: mum.id }, data: { supplyAsOf: new Date(Date.now() - 3 * 864e5), takenToday: false } });
    await db.medication.updateMany({ where: { parentId: joseph.id }, data: { supplyAsOf: new Date(Date.now() - 3 * 864e5), takenToday: false } });
    await db.medReminder.deleteMany();
    await db.notificationLog.deleteMany({ where: { body: { contains: "has not ticked off" } } }); // other files move the clock too
    await allow({ getAlerts: true, seeHealth: false });
    const mine = (r: { medicines: { parentId: string; step: string }[] }) => r.medicines.filter((m) => m.parentId === mum.id).map((m) => m.step);
    const first = await cron("10:35");
    expect(mine(first)).toEqual(["MEMBER"]);
    expect(first.medicines.some((m: { parentId: string }) => m.parentId === joseph.id), "off by default").toBe(false);
    expect(mine(await cron("10:40"))).toEqual([]);
    expect(await told(mum.payerId, "has not ticked off")).toBe(0);
    expect(mine(await cron("11:31"))).toEqual(["FAMILY"]); expect(mine(await cron("11:35"))).toEqual([]);
    expect(await told(mum.payerId, "has not ticked off")).toBe(1); expect(await told(nehaU.id, "has not ticked off")).toBe(0);
    await db.medReminder.deleteMany(); await allow({ seeHealth: true });
    await cron("11:31"); expect(await told(nehaU.id, "has not ticked off")).toBe(1);
  });
  it("stays quiet when everything is ticked or alerts are off", async () => {
    await db.medReminder.deleteMany();
    await db.medication.updateMany({ where: { parentId: mum.id }, data: { takenToday: true, takenOn: day(0) } });
    expect((await cron("11:31")).medicines).toEqual([]);
    await db.medication.updateMany({ where: { parentId: mum.id }, data: { takenToday: false } });
    await rohan.ok(`/api/parents/${mum.id}/med-alerts`, "PATCH", { on: false });
    expect((await cron("11:31")).medicines).toEqual([]);
    expect((await clara(`/api/parents/${mum.id}/med-alerts`, "PATCH", { on: true })).status).toBe(403);
  });
  it("an SOS reaches relatives with alerts on, without health details", async () => {
    await meera.ok("/api/sos", "POST", { parentId: mum.id });
    const note = await db.notificationLog.findFirstOrThrow({ where: { userId: nehaU.id, body: { contains: "pressed SOS" } } });
    expect(note.body).not.toMatch(/Penicillin|Blood|Kadri/);
    await db.sosAlert.updateMany({ where: { parentId: mum.id }, data: { status: "RESOLVED" } });
  });
});

describe("spending with receipts", () => {
  it("goes from the companion to the family, and only the family can settle it", async () => {
    const live = await db.booking.findFirstOrThrow({ where: { status: "IN_PROGRESS", companion: { user: { name: "Savio D'Souza" } } }, include: { parent: true } }), url = `/api/bookings/${live.id}/expenses`;
    expect((await sharmila(url, "POST", { what: "Not my visit", amountInr: 10 })).status).toBe(403);
    expect((await clara(url, "POST", { what: "Not a companion", amountInr: 10 })).status).toBe(403);
    for (const amountInr of [0, -5, 1.5, 2001]) expect((await savio(url, "POST", withFile({ what: "Wrong amount", amountInr }, "receipt"))).status, String(amountInr)).toBe(400);
    expect((await savio(url, "POST", { what: "Cab fare", amountInr: 180 })).status, "no receipt").toBe(400);
    const { expense } = await savio.ok(url, "POST", withFile({ what: "Thyroid tablets", amountInr: 235 }, "receipt"));
    expect(await told(live.payerId, "₹235")).toBe(1);
    for (const who of [clara, savio]) expect((await who(expense.receiptUrl)).status).toBe(200);
    for (const who of [rohan, sharmila, neha]) expect((await who(expense.receiptUrl)).status).toBeGreaterThanOrEqual(400);
    expect(await clara.ok(`/dashboard/visits/${live.id}`)).toContain("Thyroid tablets");
    expect((await rohan(`/api/expenses/${expense.id}`, "PATCH", { paidBack: true })).status).toBe(403);
    expect((await savio(`/api/expenses/${expense.id}`, "PATCH", { paidBack: true })).status).toBe(403);
    await clara.ok(`/api/expenses/${expense.id}`, "PATCH", { paidBack: true });
    expect((await savio(`/api/expenses/${expense.id}`, "DELETE")).status).toBe(409);
    const slip = (await savio.ok(url, "POST", withFile({ what: "Typed twice", amountInr: 99 }, "receipt"))).expense;
    const spent = (await db.visitExpense.aggregate({ where: { bookingId: live.id }, _sum: { amountInr: true } }))._sum.amountInr!;
    expect((await savio(url, "POST", withFile({ what: "One rupee over", amountInr: 2001 - spent }, "receipt"))).status).toBe(400);
    expect((await sharmila(`/api/expenses/${slip.id}`, "DELETE")).status).toBe(403);
    await savio.ok(`/api/expenses/${slip.id}`, "DELETE");
    expect(await db.visitExpense.findUnique({ where: { id: slip.id } })).toBeNull();
  });
  it("cannot be added before check-in or after the report", async () => {
    const past = await db.booking.findFirstOrThrow({ where: { parentId: mum.id, status: "REPORT_SENT" }, include: { companion: { include: { user: true } } } });
    const who = await as(past.companion!.user.email!.split("@")[0]);
    expect((await who(`/api/bookings/${past.id}/expenses`, "POST", withFile({ what: "Too late", amountInr: 10 }, "receipt"))).status).toBe(400);
  });
});

describe("care manager", () => {
  it("lets one family and the desk talk, hides ID numbers, and keeps others out", async () => {
    await rohan.ok("/api/care-messages", "POST", { parentId: mum.id, text: "Her Aadhaar is 2345 6789 0123, is that needed?" });
    const m = await db.careMessage.findFirstOrThrow({ where: { parentId: mum.id }, orderBy: { createdAt: "desc" } });
    expect(m.text).not.toContain("2345 6789"); expect(m.readAt).toBeNull();
    expect(await admin.ok(`/admin/care/${mum.id}`)).toContain("is that needed?");
    expect((await db.careMessage.findUniqueOrThrow({ where: { id: m.id } })).readAt).not.toBeNull();
    await admin.ok("/api/care-messages", "POST", { parentId: mum.id, text: "No, please do not send it." });
    expect(await told(mum.payerId, "has written to you"), "the alert does not repeat the words").toBe(1);
    expect(await told(mum.payerId, "please do not send it")).toBe(0);
    expect(await rohan.ok("/dashboard/care")).toContain("No, please do not send it.");
    for (const who of [clara, neha, sharmila, hospital]) expect((await who("/api/care-messages", "POST", { parentId: mum.id, text: "Hi" })).status).toBe(403);
    expect(await clara.ok("/dashboard/care")).not.toContain("please do not send it");
  });
  it("is honest when nobody is chosen, and only ops can choose", async () => {
    expect((await clara("/api/care-messages", "POST", { parentId: joseph.id, text: "Hello" })).status).toBe(400);
    const nandini = await db.user.findFirstOrThrow({ where: { name: "Nandini Shenoy" } });
    expect((await clara("/api/admin/care", "PATCH", { parentId: joseph.id, careManagerId: nandini.id })).status).toBe(403);
    expect((await admin("/api/admin/care", "PATCH", { parentId: joseph.id, careManagerId: nehaU.id })).status).toBe(400);
    await admin.ok("/api/admin/care", "PATCH", { parentId: joseph.id, careManagerId: nandini.id });
    await clara.ok("/api/care-messages", "POST", { parentId: joseph.id, text: "Hello Nandini" });
  });
});

it("the doctor summary has the facts and none of the voice comparison", async () => {
  const t = await rohan.ok("/dashboard/doctor");
  for (const w of ["Penicillin", "Telmisartan", "148"]) expect(t).toContain(w);
  expect(t).not.toMatch(/speech rate|words a minute|avgPause/i);
  expect(await clara.ok("/dashboard/doctor")).not.toContain("Meera Pai");
});

it("government help adds a task and makes no promise", async () => {
  const t = await rohan.ok("/dashboard/benefits");
  expect(t).toContain("14567"); expect(t).toContain("not a promise");
  expect(t, "Meera is 68").toMatch(/Later:.*Ayushman/s);
});
