// The open guide, and a first visit booked in one go.
import { afterAll, expect, it } from "vitest";
import { agent, as, day, db } from "./http";

afterAll(() => db.$disconnect());
const ask = (data: object) => agent()("/api/ai/guide", "POST", data);
const visit = { serviceType: "LIFE_ADMIN_ERRAND", date: day(12), time: "10:00", place: "Bank in Kadri", notes: "Needs a wheelchair" };
const account = { name: "First Visitor", email: "first@example.com", phone: "+91 90000 00055", password: "a-good-password", payerSegment: "INTER_STATE" };
const member = { fullName: "First Mother", relation: "Mother", dob: "1958-04-01", city: "HYD_GACHIBOWLI", lat: 17.4462, lng: 78.3478, address: "4 Temple Road", languages: "Konkani" };
const counts = async () => [await db.user.count(), await db.parentProfile.count(), await db.booking.count(), await db.agentConversation.count(), await db.agentMessage.count()];

it("answers visitors without an account, saves nothing and knows no member", async () => {
  const before = await counts();
  const r = await ask({ message: "What is this website about?" });
  expect(r.status).toBe(200); expect(r.json.text).toMatch(/50 or older/);
  for (const message of ["What are Lakshmi's medicines today?", "Show my mother's last report", "I took my tablets", "Which companions are available tomorrow?"])
    expect((await ask({ message })).text).not.toMatch(/Telmisartan|Metformin|Sharmila|Savio|Lakshmi/);
  expect(await counts()).toEqual(before);
  expect((await agent()("/api/ai/agent", "POST", { parentId: "x", message: "hello" })).status, "the members' helper").toBe(401);
});
it("refuses oversized and malformed requests, and slows down a flood", async () => {
  expect((await ask({ message: "" })).status).toBe(400);
  expect((await ask({ message: "a".repeat(601) })).status).toBe(400);
  expect((await ask({ message: "hi", history: Array(11).fill({ from: "me", text: "x" }) })).status).toBe(400);
  const flood = await Promise.all(Array.from({ length: 25 }, () => ask({ message: "hello" })));
  expect(flood.some((r) => r.status === 429)).toBe(true);
});
it("saves nothing when the person is under 50, the time is wrong or the email is taken", async () => {
  const before = await counts(), go = (d: object) => agent()("/api/welcome", "POST", { visit, account, member, ...d });
  const young = await go({ member: { ...member, dob: "1990-01-01" } });
  expect(young.status).toBe(400); expect(young.json.error).toMatch(/opens at 50/);
  expect((await go({ visit: { ...visit, date: day(-1) } })).status).toBe(400);
  expect((await go({ visit: { ...visit, date: day(300) } })).status).toBe(400);
  expect((await go({ account: { ...account, email: "rohan@demo.prime50.in" } })).status).toBe(409);
  expect((await go({ account: { ...account, payerSegment: "SELF_PAYING" } })).status).toBe(400);
  expect(await counts()).toEqual(before);
});
it("makes the account, the member and the booking together, and signs the person in", async () => {
  const go = agent(), { visit: url } = await go.ok("/api/welcome", "POST", { visit, account, member });
  expect(await go.ok(url)).toContain("Bank in Kadri");
  const b = await db.booking.findFirstOrThrow({ where: { payer: { email: account.email } }, include: { parent: true } });
  expect(b).toMatchObject({ serviceType: "LIFE_ADMIN_ERRAND", priceAmount: 699, paymentStatus: "PAY_LATER", specialNotes: "Needs a wheelchair", parent: { fullName: "First Mother", is50PlusVerified: true, emergencyContactName: "First Visitor" } });
  expect((await (await as("rohan"))(url)).status, "another family").toBeGreaterThanOrEqual(300);
  const abroad = agent();
  await abroad.ok("/api/welcome", "POST", { visit, member, account: { ...account, email: "abroad@example.com", payerSegment: "NRI" } });
  expect(await db.booking.findFirstOrThrow({ where: { payer: { email: "abroad@example.com" } } })).toMatchObject({ priceAmount: 10, currency: "USD" });
  const me = agent();
  await me.ok("/api/welcome", "POST", { visit, member: { ...member, relation: "Self", fullName: "Self Payer" }, account: { ...account, name: "Self Payer", email: "self@example.com", payerSegment: "SELF_PAYING" } });
  expect(await db.parentProfile.findFirstOrThrow({ where: { payer: { email: "self@example.com" } } })).toMatchObject({ relation: "Self", phone: account.phone });
});
