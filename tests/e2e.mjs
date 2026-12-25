// Walks the main journeys over HTTP against a running server with fresh demo data:
//   npm run build && npm run start:test      then, in a second terminal: npm run test:e2e
// start:test uses its own database (prisma/test.db), so your demo data is not touched.
import assert from "node:assert/strict";
const BASE = process.env.BASE_URL ?? "http://localhost:3000";
let passed = 0;
const step = async (name, fn) => {
  try { await fn(); passed++; console.log("ok   ", name); } catch (e) { process.exitCode = 1; console.log("FAIL ", name, "\n      ", e.message); }
};
const agent = () => {
  const jar = {};
  const go = async (path, method = "GET", data) => {
    const form = data instanceof FormData;
    const res = await fetch(BASE + path, { method, redirect: "manual", headers: { cookie: Object.entries(jar).map(([k, v]) => `${k}=${v}`).join("; "), ...(data && !form ? { "Content-Type": "application/json" } : {}) }, body: data ? (form ? data : JSON.stringify(data)) : undefined });
    for (const c of res.headers.getSetCookie()) { const [k, ...v] = c.split(";")[0].split("="); jar[k] = v.join("="); }
    const text = await res.text();
    let json = null; try { json = JSON.parse(text); } catch {}
    return { status: res.status, json, text, location: res.headers.get("location") };
  };
  go.ok = async (...a) => { const r = await go(...a); assert.ok(r.status < 300, `${a[1] ?? "GET"} ${a[0]} gave ${r.status} ${r.json?.error ?? r.location ?? ""}`); return r.json ?? r.text; };
  return go;
};
const as = async (who) => { const a = agent(); await a.ok("/api/auth/demo-switch", "POST", { email: `${who}@demo.prime50.in` }); return a; };
const pages = (go, list) => Promise.all(list.map(async (p) => { const t = await go.ok(p); assert.ok(!/Something went wrong|Application error/.test(t), `${p} shows an error`); }));
const day = (n) => new Date(Date.now() + n * 864e5 + 5.5 * 36e5).toISOString().slice(0, 10);

const anon = agent();
const [payer, member, companion, admin, hospital, hr, other] = await Promise.all(["rohan", "meera", "sharmila", "admin", "hospital", "hr", "ananya"].map(as));
const parents = (await payer.ok("/api/parents")).parents;
const mum = (await member.ok("/api/parents")).parents[0];

await step("public pages", () => pages(anon, ["/", "/login", "/register"]));
await step("signed-out people are kept out", async () => {
  for (const p of ["/dashboard", "/parent", "/companion", "/admin"]) assert.equal((await anon(p)).status, 307, p);
  assert.equal((await anon("/api/parents")).status, 401);
});
await step("password login works and rejects a wrong one", async () => {
  const a = agent();
  assert.equal((await a("/api/auth/login", "POST", { email: "rohan@demo.prime50.in", password: "wrong" })).status, 401);
  await a.ok("/api/auth/login", "POST", { email: "rohan@demo.prime50.in", password: "demo1234" });
  await a.ok("/dashboard");
});
await step("family pages", () => pages(payer, ["/dashboard", "/dashboard/book", "/dashboard/visits", "/dashboard/health", "/dashboard/community", "/dashboard/scam-shield", "/dashboard/plan", "/dashboard/members/new"]));
await step("Easy Mode page", () => pages(member, ["/parent"]));
await step("companion pages", () => pages(companion, ["/companion", "/companion/profile"]));
await step("admin pages", () => pages(admin, ["/admin", "/admin?region=GOA", "/admin/dispatch", "/admin/alerts", "/admin/companions", "/admin/hospital-intake", "/admin/corporate"]));
await step("hospital desk and HR see only their own page", async () => {
  await pages(hospital, ["/admin/hospital-intake"]); await pages(hr, ["/admin/corporate"]);
  assert.equal((await hospital("/admin")).status, 307); assert.equal((await hr("/admin/hospital-intake")).status, 307);
  assert.equal((await hospital("/api/admin/hospital-referrals")).status, 403);
  assert.equal((await hr("/api/admin/companions")).status, 403);
});
await step("one family cannot reach another", async () => {
  assert.ok([403, 404].includes((await other(`/api/medications?parentId=${mum.id}`)).status));
  assert.ok([403, 404].includes((await other(`/api/parents/${mum.id}/vault`)).status));
  assert.ok([403, 404].includes((await other("/api/sos", "POST", { parentId: mum.id })).status));
});
await step("age gate", async () => {
  const p = { fullName: "Too Young", relation: "Father", city: mum.city, address: "12 Test Road", languages: "English" };
  assert.equal((await payer("/api/parents", "POST", { ...p, dob: "1990-01-01" })).status, 400);
  await payer.ok("/api/parents", "POST", { ...p, fullName: "Test Member", dob: "1955-01-01" });
});

let booking;
await step("agent drafts a booking, and books only after yes", async () => {
  const before = (await member.ok("/api/bookings")).bookings.length;
  const r = await member.ok("/api/ai/agent", "POST", { parentId: mum.id, message: "Book someone to take me to KMC Hospital Attavar tomorrow at 4 PM, I need a wheelchair" });
  assert.equal((await member.ok("/api/bookings")).bookings.length, before, "booked without a yes");
  await member.ok("/api/ai/agent", "POST", { parentId: mum.id, conversationId: r.conversationId, message: "yes" });
  const after = (await member.ok("/api/bookings")).bookings;
  assert.equal(after.length, before + 1);
  booking = after.find((b) => b.bookedViaAgent && b.status === "PENDING");
  assert.ok(booking, "no pending agent booking");
});
await step("booking and paying in the sandbox", async () => {
  const { booking: b } = await payer.ok("/api/bookings", "POST", { parentId: mum.id, serviceType: "LIFE_ADMIN_ERRAND", date: day(3), time: "11:00", hospitalOrLocation: "Canara Bank, Hampankatta", payWith: "checkout" });
  const c = await payer.ok("/api/payments/checkout", "POST", { kind: "booking", bookingId: b.id });
  await payer.ok("/api/payments/confirm", "POST", { paymentId: c.paymentId });
  assert.equal((await payer.ok("/api/bookings")).bookings.find((x) => x.id === b.id).paymentStatus, "PAID");
  assert.equal((await payer("/api/payments/checkout", "POST", { kind: "booking", bookingId: b.id })).status, 400, "could pay twice");
});
await step("dispatch, visit, checked report", async () => {
  const c = (await admin.ok("/api/admin/companions")).companions.find((x) => x.user.name.startsWith("Sharmila"));
  const status = (go, s, x) => go(`/api/bookings/${booking.id}/status`, "PATCH", { status: s, ...x });
  assert.equal((await status(payer, "ASSIGNED", { companionId: c.id })).status, 403, "family could assign");
  assert.equal((await status(admin, "ASSIGNED", { companionId: c.id })).status, 200);
  await pages(companion, [`/companion/visit/${booking.id}`]);
  for (const s of ["EN_ROUTE", "IN_PROGRESS", "COMPLETED"]) { const r = await status(companion, s, { gps: { lat: 15.45, lng: 73.8 } }); assert.equal(r.status, 200, `${s}: ${r.json?.error}`); }
  const meds = async () => JSON.stringify((await member.ok(`/api/medications?parentId=${mum.id}`)).medications.map((m) => [m.name, m.dosage]));
  const before = await meds();
  const f = new FormData(); f.set("bookingId", booking.id); f.set("notes", "Dr. Kamat checked BP, 138/86. New: Pantoprazole 40 mg before breakfast. Come back in 4 weeks.");
  const d = await companion.ok("/api/ai/visit-debrief", "POST", f);
  assert.equal(d.debrief.vitals.systolic, 138);
  assert.equal(await meds(), before, "a draft changed the medicines");
  await companion.ok("/api/ai/visit-debrief", "POST", { bookingId: booking.id, report: d.debrief });
  assert.match(await meds(), /Pantoprazole/);
  await pages(payer, [`/dashboard/visits/${booking.id}`]);
});
await step("scam shield and SOS reach the ops desk and can be closed", async () => {
  await member.ok("/api/scam-shield", "POST", { parentId: mum.id, text: "Your Aadhaar parcel is seized. Join Skype video call with CBI or you will be arrested" });
  const s = await member.ok("/api/sos", "POST", { parentId: mum.id });
  assert.ok((await member.ok("/api/sos", "POST", { parentId: mum.id })).repeated, "a second press made a second alert");
  assert.match(await admin.ok("/admin/alerts"), /arrested/);
  assert.equal((await payer(`/api/sos/${s.id}/resolve`, "PATCH", { note: "fine now" })).status, 403);
  await admin.ok(`/api/sos/${s.id}/resolve`, "PATCH", { note: "Called, all well" });
});
await step("a companion needs all three checks", async () => {
  const c = (await admin.ok("/api/admin/companions")).companions.find((x) => !x.isActive);
  const url = `/api/admin/companions/${c.id}`;
  await admin.ok(url, "PATCH", { aadhaarVerified: false });
  assert.equal((await admin(url, "PATCH", { isActive: true })).status, 400);
  await admin.ok(url, "PATCH", { aadhaarVerified: true, policeVerified: true, credentialChecked: true });
  assert.equal((await admin.ok(url, "PATCH", { isActive: true })).isActive, true);
});
await step("hospital referral becomes a member", async () => {
  await hospital.ok("/api/admin/hospital-referrals", "POST", { hospitalName: "Manipal Hospital Goa", city: mum.city, patientName: "Test Patient", patientAge: 71, familyContact: "Test Family", familyPhone: "+91 90000 00000", dischargeDate: day(2), diagnosis: "Knee replacement", careNeeded: "Physio", packDays: 15 });
  const r = (await admin.ok("/api/admin/hospital-referrals")).referrals.find((x) => x.patientName === "Test Patient");
  const email = `family${Date.now()}@example.com`;
  const { message } = await admin.ok(`/api/admin/hospital-referrals/${r.id}`, "PATCH", { action: "activate", email, address: "1 Test Lane", languages: "English" });
  const fam = agent();
  await fam.ok("/api/auth/login", "POST", { email, password: message.split(": ").pop() });
  await pages(fam, ["/dashboard", "/dashboard/plan"]);
});
await step("corporate codes", async () => {
  await admin.ok("/api/admin/corporate", "POST", { companyName: "Test Co", contactEmail: "hr@example.com", benefitCode: `test-${Date.now() % 1e6}`, seatsTotal: 5, discountPercent: 20 });
  assert.equal((await hr("/api/admin/corporate", "POST", {})).status, 403);
  assert.equal((await hr.ok("/api/admin/corporate")).accounts.length, 1);
});
console.log(`\n${passed} passed`);
