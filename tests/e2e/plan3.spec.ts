import { expect } from "@playwright/test";
import { as, noTiles, test } from "./helpers";

test("cancelling shows the cost first, and a medical emergency makes it free", async ({ page }) => {
  await as(page, "rohan", "/dashboard/visits");
  await page.getByRole("link", { name: /Accompanied doctor visit for Meera/ }).first().click();
  await page.getByRole("button", { name: "Cancel visit" }).click();
  const box = page.getByRole("dialog");
  await expect(box.getByTestId("cancel-breakdown")).toContainText("free to cancel");
  await box.getByLabel(/medical emergency/).check();
  await expect(box.getByTestId("cancel-breakdown")).toContainText("Medical emergency: nothing is charged");
  await box.getByRole("button", { name: "Go back" }).click();
  await expect(page.getByRole("button", { name: "Cancel visit" })).toBeVisible();
});

test("the family follows a visit on the map, and extra time shows up", async ({ page, browser }) => {
  await as(page, "clara", "/dashboard/visits");
  await noTiles(page);
  await page.getByRole("link", { name: /Maria/ }).first().click();
  await expect(page.locator(".leaflet-container")).toBeVisible();
  await expect(page.getByRole("link", { name: "Open in Google Maps" })).toHaveAttribute("href", /15\.28/);
  // Clara is on Complete, so the extra time is added at once.
  const phone = await browser.newContext({ geolocation: { latitude: 15.2901, longitude: 73.991 }, permissions: ["geolocation"], viewport: { width: 375, height: 800 } }), savio = await phone.newPage();
  await as(savio, "savio", "/companion");
  await savio.getByRole("link", { name: /Maria/ }).first().click();
  await savio.getByRole("switch", { name: /Share my location/ }).check();
  await expect(savio.getByText("The family can see you on the map.")).toBeVisible();
  await savio.getByRole("button", { name: /ask for half an hour more/ }).click();
  await expect(savio.getByText("The extra time was approved.")).toBeVisible();
  await expect(page.getByRole("link", { name: "Open in Google Maps" })).toHaveAttribute("href", /15\.2901/, { timeout: 20_000 });
  await expect(page.getByText("30 min, included")).toBeVisible({ timeout: 15_000 });
  await phone.close();
});

test("a family adds, finds, changes and deletes a paper", async ({ page }) => {
  await as(page, "rohan", "/dashboard/documents");
  await page.getByRole("button", { name: "Add a document" }).click();
  await page.getByLabel("What is it?").selectOption("PENSION_BANK");
  await page.getByLabel("Name", { exact: true }).fill("Pension passbook");
  await page.getByRole("button", { name: "Save document" }).click();
  await expect(page.getByRole("dialog")).toBeHidden();
  await page.getByLabel("Find a paper").fill("passbook");
  await page.getByRole("button", { name: "Find" }).click();
  await expect(page.getByText("Pension passbook", { exact: true })).toBeVisible();
  await expect(page.getByText("Star Health senior citizen policy", { exact: true })).toBeHidden();
  await page.getByRole("button", { name: "Add file or change" }).click();
  await page.getByLabel("Runs out on").fill("2030-01-01");
  await page.getByRole("button", { name: "Save changes" }).click();
  await expect(page.getByText(/Valid until/)).toBeVisible();
  page.on("dialog", (d) => void d.accept());
  await page.getByRole("button", { name: "Delete" }).click();
  await expect(page.getByText("Nothing matches.")).toBeVisible();
});

test("the practice chat catches a scam", async ({ page }) => {
  await as(page, "meera", "/dashboard/whatsapp");
  await page.getByRole("button", { name: "a fake police message" }).click();
  await expect(page.getByRole("log")).toContainText("HIGH RISK");
});

test("UPI comes first when paying in rupees", async ({ page }) => {
  await as(page, "ananya", "/dashboard/plan");
  await page.getByRole("button", { name: "Choose" }).first().click();
  await expect(page.getByRole("radio").first()).toBeChecked();
  await page.getByRole("button", { name: "Continue" }).click();
  await expect(page.getByText("ready to pay by UPI")).toBeVisible();
  await page.getByRole("button", { name: "Pretend it was paid" }).click();
  await expect(page.getByText("Your plan", { exact: true })).toBeVisible();
});

test("the waiting list is clear to a member", async ({ page }) => {
  await as(page, "rohan", "/dashboard/community");
  const card = page.getByRole("listitem").filter({ hasText: "Panambur beach sunrise" });
  await card.getByRole("button", { name: "Join the waiting list" }).click();
  await expect(card.getByRole("button", { name: /Waiting/ })).toBeVisible();
  await expect(card).toContainText("12 going, full");
});
