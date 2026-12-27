import { expect } from "@playwright/test";
import { as, test } from "./helpers";

test("SOS without signal says so, keeps trying, and shows when the desk answers", async ({ page, context, browser }) => {
  test.setTimeout(90_000);
  await as(page, "meera", "/parent");
  await context.setOffline(true);
  await page.getByRole("button", { name: /Emergency SOS/ }).click();
  const box = page.getByRole("dialog", { name: "Emergency SOS" });
  await box.getByRole("button", { name: "Send now" }).click();
  await expect(box.getByRole("alert")).toHaveText("The alert did not send");
  await expect(box.getByRole("link", { name: "Call 112" })).toHaveAttribute("href", "tel:112");
  await context.setOffline(false);
  await expect(box.getByRole("alert").first(), "sent by itself once the signal is back").toHaveText("Alert sent", { timeout: 25_000 });

  const desk = await (await browser.newContext()).newPage();
  await as(desk, "admin", "/admin/alerts");
  await expect(desk.getByText("Nobody has answered yet")).toBeVisible();
  await desk.getByRole("button", { name: "I am on it" }).click();
  await expect(desk.getByText(/is on it since/)).toBeVisible();
  await expect(box.getByRole("status")).toHaveText(/Our desk has seen your alert/, { timeout: 10_000 });
  await desk.getByLabel("How did it end?").fill("Test over");
  await desk.getByRole("button", { name: "Close alert" }).click();
  await expect(desk.getByText("No open emergencies.")).toBeVisible();
});

test("SOS on a signal that hangs offers the phone within seconds", async ({ page }) => {
  await as(page, "meera", "/parent");
  await page.route("**/api/sos", () => { /* never answers */ });
  await page.getByRole("button", { name: /Emergency SOS/ }).click();
  const box = page.getByRole("dialog", { name: "Emergency SOS" });
  await box.getByRole("button", { name: "Send now" }).click();
  await expect(box.getByRole("link", { name: "Call 112" })).toBeVisible();
  await expect(box.getByRole("alert")).toHaveText("The alert did not send", { timeout: 15_000 });
});
