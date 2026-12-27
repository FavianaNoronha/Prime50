import { expect } from "@playwright/test";
import { as, test } from "./helpers";

test("a brother is invited, signs up from the link and sees only what was switched on", async ({ page, browser }) => {
  await as(page, "clara", "/dashboard/family");
  await page.getByText("Invite someone").click();
  await page.getByLabel("Their name").fill("Peter Fernandes");
  await page.getByLabel("Safety alerts").check();
  await page.getByRole("button", { name: "Make an invitation" }).click();
  const url = new URL((await page.getByTestId("invite-link").textContent())!).pathname;
  const other = await browser.newContext({ viewport: { width: 375, height: 800 } }), peter = await other.newPage();
  await peter.goto(url);
  await expect(peter.getByRole("heading", { name: "Clara invites you to help look after Joseph" })).toBeVisible();
  await peter.getByRole("link", { name: "Create an account" }).click();
  await peter.getByLabel(/name/i).first().fill("Peter Fernandes");
  await peter.getByLabel(/email/i).fill("peter.circle@example.com");
  await peter.getByLabel(/password/i).fill("long-enough-pass");
  await peter.getByRole("button", { name: "Create account" }).click();
  await peter.getByRole("button", { name: "Join the circle" }).click();
  await expect(peter.getByRole("heading", { name: "Joseph Fernandes" })).toBeVisible();
  await expect(peter.getByRole("heading", { name: "Coming up" })).toBeVisible();
  await expect(peter.getByRole("heading", { name: "Health" })).toHaveCount(0);
  await peter.getByLabel("What needs doing?").fill("Fix the bathroom rail");
  await peter.getByRole("button", { name: "Add to the list" }).click();
  await expect(peter.getByText("Fix the bathroom rail", { exact: true }).first()).toBeVisible();
  await page.reload();
  await expect(page.getByText("Fix the bathroom rail", { exact: true }).first()).toBeVisible();
  await page.getByText("Change what Peter sees").click();
  await page.getByRole("group", { name: "What Peter Fernandes may see" }).getByLabel("Health").check();
  await expect(page.getByText("Sees: visits and calendar, health, safety alerts.")).toBeVisible();
  await peter.reload();
  await expect(peter.getByRole("heading", { name: "Health" })).toBeVisible();
  await other.close();
});

test("a companion adds spending, and the family pays it back", async ({ page, browser }) => {
  const phone = await browser.newContext({ viewport: { width: 375, height: 800 } }), savio = await phone.newPage();
  await as(savio, "savio", "/companion");
  await savio.getByRole("link", { name: /Maria/ }).first().click();
  await savio.getByLabel("What did you pay for?").fill("Coconut water");
  await savio.getByLabel("Rupees").fill("60");
  await savio.locator("#ex-rec").setInputFiles({ name: "receipt.png", mimeType: "image/png", buffer: Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==", "base64") });
  await savio.getByRole("button", { name: "Add spending" }).click();
  await expect(savio.getByText("Coconut water")).toBeVisible();
  await as(page, "clara", "/dashboard/visits");
  await page.getByRole("link", { name: /Maria/ }).first().click();
  const row = page.getByRole("listitem").filter({ hasText: "Coconut water" });
  await row.getByRole("button", { name: "I have paid this back" }).click();
  await expect(row.getByText("Paid back", { exact: true })).toBeVisible();
  await phone.close();
});

test("the doctor summary prints on one page", async ({ page }) => {
  for (const who of ["rohan", "meera", "suresh"]) {
    await as(page, who, "/dashboard/doctor");
    const pdf = (await page.pdf({ preferCSSPageSize: true, printBackground: true })).toString("latin1");
    expect(pdf.match(/\/Type\s*\/Page\b(?!s)/g)?.length, who).toBe(1);
  }
});
