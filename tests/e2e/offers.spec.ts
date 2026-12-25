import { expect, test } from "@playwright/test";
import { as } from "./helpers";

test("a booking rings on the helper's phone, and the family sees who said yes", async ({ page, browser }) => {
  await as(page, "suresh", "/dashboard/book");
  await page.getByRole("button", { name: "Continue" }).click();
  await page.getByLabel("Date", { exact: true }).fill(new Date(Date.now() + 9 * 864e5).toISOString().slice(0, 10));
  await page.getByLabel("Hospital or clinic").fill("Offer Test Hospital");
  await page.getByRole("button", { name: "Continue" }).click();
  await page.getByRole("button", { name: "Confirm booking" }).click();
  await page.waitForURL(/\/dashboard\/visits\//);
  await expect(page.getByText("waiting for their answer")).toBeVisible();
  const phone = await browser.newContext({ viewport: { width: 375, height: 800 } }), nithin = await phone.newPage();
  await as(nithin, "nithin", "/companion");
  const job = nithin.getByRole("region", { name: "New job requests" }).getByRole("listitem").filter({ hasText: "Accept" }).filter({ hasText: "Udupi" }).first();
  await expect(job.getByText(/Answer within/)).toBeVisible();
  await expect(nithin.getByText("Offer Test Hospital")).toHaveCount(0);
  if (process.env.SHOTS) await nithin.screenshot({ path: `${process.env.SHOTS}/offer.png`, fullPage: true });
  await job.getByRole("button", { name: "Accept" }).click();
  await expect(nithin.getByText(/Offer Test Hospital/).first()).toBeVisible();
  await expect(page.getByText("Nithin Lobo").first()).toBeVisible({ timeout: 20_000 });
  await nithin.goto("/companion");
  await nithin.getByRole("switch", { name: "Taking new jobs" }).uncheck();
  await expect(nithin.getByText("You are not taking new jobs")).toBeVisible();
  await nithin.reload();
  await expect(nithin.getByText("You are not taking new jobs")).toBeVisible();
  await phone.close();
});
