// The member's own doctors and insurance, and how they travel.
import { afterAll, beforeAll, expect, it } from "vitest";
import type { ParentProfile } from "@prisma/client";
import { as, day, db, type Go } from "./http";

let rohan: Go, clara: Go, sharmila: Go, neha: Go, ananya: Go, admin: Go, mum: ParentProfile, padma: ParentProfile;
beforeAll(async () => {
  [rohan, clara, sharmila, neha, ananya, admin] = await Promise.all(["rohan", "clara", "sharmila", "neha", "ananya", "admin"].map(as));
  mum = await db.parentProfile.findFirstOrThrow({ where: { fullName: "Meera Pai" } });
  padma = await db.parentProfile.findFirstOrThrow({ where: { fullName: "Padma Reddy" } });
});
afterAll(() => db.$disconnect());
const visit = (extra: object) => ({ parentId: mum.id, serviceType: "OPD_ESCORT", hospitalOrLocation: "Care Test Clinic", payWith: "later", ...extra });

it("keeps a member's doctors and insurance inside the family", async () => {
  const url = `/api/parents/${mum.id}/doctors`, d = { name: "Dr. Care Test", clinic: "Care Test Clinic", speciality: "Heart" };
  for (const who of [clara, sharmila, neha, admin]) {
    expect((await who(url, "POST", d)).status).toBeGreaterThanOrEqual(403);
    expect((await who(`/api/parents/${mum.id}/care`, "PATCH", { insurer: "Not mine" })).status).toBeGreaterThanOrEqual(403);
  }
  const { doctor } = await rohan.ok(url, "POST", d);
  expect((await rohan(url, "POST", { ...d, name: "dr care test" })).status).toBe(409);
  expect((await clara(`/api/doctors/${doctor.id}`, "DELETE")).status).toBeGreaterThanOrEqual(403);
  await rohan.ok(`/api/parents/${mum.id}/care`, "PATCH", { preferredHospital: mum.preferredHospital, insurer: "Care Test Insurance", tpa: "Care Test TPA" });
  expect(await rohan.ok("/dashboard/doctor")).toContain("Care Test Insurance");

  const { booking } = await rohan.ok("/api/bookings", "POST", visit({ date: day(51), time: "10:00" }));
  expect(booking).toMatchObject({ doctorName: "Dr. Care Test", ride: "FAMILY", vehicle: "CAB" });
  await rohan.ok(`/api/doctors/${doctor.id}`, "DELETE");
  // An emptied field is emptied here too.
  await rohan.ok(`/api/parents/${mum.id}/care`, "PATCH", { preferredHospital: mum.preferredHospital });
  expect(await db.parentProfile.findUnique({ where: { id: mum.id } })).toMatchObject({ insurer: null, tpa: null, preferredHospital: mum.preferredHospital });
});

it("allows a cab, an auto or the family's own driver, and nothing else", async () => {
  for (const wrong of [{ vehicle: "BIKE" }, { vehicle: "TWO_WHEELER" }, { ride: "HELPER_DRIVES" }]) expect((await rohan("/api/bookings", "POST", visit({ date: day(52), time: "10:00", ...wrong }))).status).toBe(400);
  const { booking } = await rohan.ok("/api/bookings", "POST", visit({ date: day(52), time: "10:00", ride: "HELPER", vehicle: "AUTO" }));
  expect(booking).toMatchObject({ ride: "HELPER", vehicle: "AUTO" });
  const url = `/api/bookings/${booking.id}/ride`;
  for (const who of [clara, sharmila]) expect((await who(url, "PATCH", { ride: "NONE" })).status).toBe(403);
  expect((await rohan(url, "PATCH", { ride: "HELPER", vehicle: "BIKE" })).status).toBe(400);
  await rohan.ok(url, "PATCH", { ride: "OWN_DRIVER", vehicle: "CAB" });
  expect(await db.booking.findUnique({ where: { id: booking.id } })).toMatchObject({ ride: "OWN_DRIVER", vehicle: null });
  await rohan.ok(`/api/bookings/${booking.id}/cancel`, "POST", {});
  expect((await rohan(url, "PATCH", { ride: "FAMILY" })).status).toBe(400);
});

it("shows the desk the family's own hospital in an SOS, and leaves the choice to 108", async () => {
  await db.parentProfile.update({ where: { id: padma.id }, data: { preferredHospital: "continental hospital", insurer: "Care Test Insurance" } });
  const alert = await db.sosAlert.create({ data: { parentId: padma.id, triggeredBy: "Test" } });
  let page = await admin.ok("/admin/alerts");
  expect(page).toContain("Their own hospital"); expect(page).toContain("minute guide"); expect(page).toContain("108 and the ambulance crew decide");
  expect(page).toContain("Care Test Insurance");
  await db.parentProfile.update({ where: { id: padma.id }, data: { preferredHospital: "Somewhere Unlisted" } });
  page = await admin.ok("/admin/alerts");
  expect(page).toContain("We cannot say how far it is"); expect(page).not.toContain("minute guide");
  await db.sosAlert.update({ where: { id: alert.id }, data: { status: "RESOLVED" } });
  await db.parentProfile.update({ where: { id: padma.id }, data: { preferredHospital: padma.preferredHospital, insurer: padma.insurer } });
});
