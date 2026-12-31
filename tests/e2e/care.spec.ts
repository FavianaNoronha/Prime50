// Their own doctor, and how they get there.
import path from "node:path";
import { expect, type Page } from "@playwright/test";
import { as, mode, noTiles, test } from "./helpers";

const shot = async (page: Page, name: string) => { if (process.env.SHOTS) await page.screenshot({ path: path.join(process.env.SHOTS, `${name}.png`), fullPage: true }); };
const fits = async (page: Page) => expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0);

test("a family saves a doctor, books a visit to them and chooses the ride", async ({ page }) => {
  test.slow(); await noTiles(page); await page.setViewportSize({ width: 375, height: 850 });
  await as(page, "ananya", "/dashboard/health"); await mode(page, "Normal");
  const box = page.getByRole("region", { name: "Doctors and insurance" });
  await box.getByLabel("Doctor’s name").fill("Dr. Sample Rao"); await box.getByLabel("Clinic or hospital").fill("Sample Heart Clinic");
  await box.getByRole("button", { name: "Save doctor" }).click();
  await expect(box.getByRole("listitem")).toContainText("Sample Heart Clinic");
  await box.getByLabel("TPA, if there is one").fill("Sample TPA"); await Promise.all([page.waitForResponse((r) => r.request().method() === "PATCH" || r.request().method() === "PUT"), box.getByRole("button", { name: "Save these" }).click()]);
  await page.reload(); await expect(box.getByLabel("TPA, if there is one")).toHaveValue("Sample TPA"); await fits(page); await shot(page, "doctors-375");

  await page.goto("/dashboard/book"); await page.getByRole("button", { name: "Continue" }).click();
  await expect(page.getByLabel("Which doctor?")).toContainText("Dr. Sample Rao");
  await expect(page.getByLabel("Hospital or clinic")).toHaveValue("Sample Heart Clinic");
  await page.getByLabel("Date", { exact: true }).fill(new Date(Date.now() + 8 * 864e5).toISOString().slice(0, 10));
  await expect(page.getByRole("radio", { name: /family books and pays/ })).toBeChecked();
  await expect(page.getByRole("radio", { name: /scooter|two-wheeler|bike/i })).toHaveCount(0);
  await page.getByRole("radio", { name: /helper books it/ }).check(); await page.getByRole("radio", { name: /^Auto/ }).check(); await fits(page); await shot(page, "ride-375");
  await page.getByRole("button", { name: "Continue" }).click();
  await expect(page.getByText("Dr. Sample Rao, Sample Heart Clinic")).toBeVisible(); await expect(page.getByText(/not in the total below/)).toBeVisible(); await shot(page, "ride-check-375");
  // The visit is booked first and paid for next. Paying has its own tests.
  const [booked] = await Promise.all([page.waitForResponse((r) => r.url().endsWith("/api/bookings") && r.request().method() === "POST"), page.getByRole("button", { name: /^Pay ₹/ }).click()]);
  await page.goto(`/dashboard/visits/${(await booked.json()).booking.id}`);

  const ride = page.getByRole("region", { name: "The ride" });
  await expect(ride).toContainText("The helper books the auto");
  await ride.getByText("Change", { exact: true }).click(); await ride.getByLabel("Who arranges it?").selectOption("OWN_DRIVER"); await ride.getByRole("button", { name: "Save the ride" }).click();
  await expect(ride).toContainText("Your own driver takes them."); await fits(page); await shot(page, "visit-ride-375");
  await page.goto("/dashboard/doctor");
  await expect(page.getByRole("article", { name: "Summary for the doctor" })).toContainText("TPA Sample TPA");
});

test("the companion sees the rule on every ride", async ({ page }) => {
  await noTiles(page); await page.setViewportSize({ width: 375, height: 850 });
  await as(page, "sharmila", "/companion"); await page.getByRole("link", { name: /Meera/ }).first().click();
  await expect(page.getByText("Never take a member on a two-wheeler, and never drive a member's car.")).toBeVisible();
  await fits(page); await shot(page, "helper-ride-375");
});
