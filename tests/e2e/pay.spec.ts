// What a helper earns, how they choose their days, and the desk's settings.
import path from "node:path";
import { expect, type Page } from "@playwright/test";
import { as, noTiles, test } from "./helpers";

const shot = async (page: Page, name: string) => { if (process.env.SHOTS) await page.screenshot({ path: path.join(process.env.SHOTS, `${name}.png`), fullPage: true }); };
const fits = async (page: Page) => expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0);

test("a helper sees this month, their level and how to reach the next", async ({ page }) => {
  await noTiles(page); await page.setViewportSize({ width: 375, height: 850 });
  await as(page, "savio", "/companion");
  await page.getByRole("link", { name: "This month" }).click();
  await expect(page.getByRole("heading", { name: /Savio/ })).toBeVisible();
  const level = page.getByRole("region", { name: "Your level" });
  await expect(level).toContainText("for a two-hour visit"); await level.getByText("How levels work").click();
  await expect(level).toContainText("never lower your level"); await expect(level.getByRole("row", { name: /Platinum/ })).toContainText("₹550");
  await fits(page); await shot(page, "earnings-375");
});

test("a helper picks slots, then full days, and adds leave", async ({ page }) => {
  await noTiles(page); await page.setViewportSize({ width: 375, height: 850 });
  await as(page, "nithin", "/companion/profile");
  const box = page.locator("section", { has: page.getByRole("heading", { name: "When you work" }) });
  await box.getByLabel("Mon 09:00 to 11:00").check(); await box.getByRole("button", { name: "Save my slots" }).click(); await expect(box.getByText("Saved")).toBeVisible();
  await page.reload(); await expect(box.getByLabel("Mon 09:00 to 11:00")).toBeChecked(); await expect(box.getByLabel("Tue 09:00 to 11:00")).not.toBeChecked();
  await box.getByRole("button", { name: /Full days, 09:00 to 17:00/ }).click(); await expect(box.getByLabel("Sat 15:00 to 17:00")).toBeChecked(); await expect(box.getByText("Saved")).toBeVisible();
  await fits(page); await shot(page, "slots-375");
  const leave = page.locator("section", { has: page.getByRole("heading", { name: "Leave", exact: true }) });
  const d = new Date(Date.now() + 40 * 864e5).toISOString().slice(0, 10);
  await expect(leave.getByRole("radio", { name: "Planned leave" })).toBeChecked();
  await leave.getByLabel("First day off").fill(d); await leave.getByLabel("Last day off").fill(d); await leave.getByRole("button", { name: "Add leave" }).click();
  await expect(leave.getByText("Added. No new jobs on those days.")).toBeVisible();
});

test("the owner changes a rate and sees every helper's month", async ({ page }) => {
  await as(page, "admin", "/admin/payouts/rules");
  await expect(page.getByText("Nobody has confirmed them yet")).toBeVisible(); await shot(page, "pay-rules");
  await page.getByLabel("Travel for each visit, ₹").fill("70"); await page.getByRole("button", { name: "Save rates and levels" }).click();
  await expect(page.getByText("Nobody has confirmed them yet")).toHaveCount(0); await page.reload();
  await expect(page.getByLabel("Travel for each visit, ₹")).toHaveValue("70");
  await page.getByLabel("Travel for each visit, ₹").fill("60"); await page.getByRole("button", { name: "Save rates and levels" }).click(); await expect(page.getByRole("heading", { name: "Changes" })).toBeVisible();
  await page.getByRole("link", { name: "Month by month" }).click(); await page.getByRole("link", { name: "Nithin Lobo" }).click();
  await expect(page.getByRole("region", { name: /Nithin Lobo/ })).toContainText("completed"); await shot(page, "pay-months");
  await page.setViewportSize({ width: 375, height: 850 }); await fits(page); await page.goto("/admin/payouts/rules"); await fits(page); await shot(page, "pay-rules-375");
  await page.goto("/admin/companions"); await page.getByRole("link", { name: "Savio D'Souza" }).click(); await expect(page.getByText("Change their level")).toBeVisible(); await fits(page); await shot(page, "helper-desk-375");
});
