import { expect } from "@playwright/test";
import { PrismaClient } from "@prisma/client";
import path from "node:path";
import { hashPassword } from "../../src/lib/password";
import { codeFor, stepAt } from "../../src/lib/totp";
import { mode, test } from "./helpers";

test("an admin sets up the phone code, saves backup codes and reaches the desk", async ({ page }) => {
  const db = new PrismaClient({ datasourceUrl: `file:${path.resolve(`tests/.tmp/e2e${process.env.E2E_PORT ?? "3200"}/test.db`)}` }), email = "desk.e2e@example.com";
  await db.user.create({ data: { email, name: "Desk Person", role: "ADMIN", passwordHash: hashPassword("a-long-password") } });
  try {
    await page.goto("/login");
    await mode(page, "Normal").catch(() => {});
    await page.getByLabel("Email").fill(email);
    await page.getByLabel("Password").fill("a-long-password");
    await page.locator("form").getByRole("button", { name: "Sign in" }).click();
    await expect(page.getByRole("heading", { name: "Set up your sign-in code" })).toBeVisible();
    await page.waitForLoadState("networkidle");
    await page.screenshot({ path: "test-results/code-setup.png", fullPage: true });
    await page.setViewportSize({ width: 360, height: 700 });
    expect(await page.evaluate(() => document.documentElement.scrollWidth), "fits a small phone").toBeLessThanOrEqual(360);
    const secret = (await page.locator("[data-key]").getAttribute("data-key"))!;
    await page.getByLabel("Code", { exact: true }).fill("000000");
    await page.getByRole("button", { name: "Continue" }).click();
    await expect(page.locator("form").getByRole("alert")).toHaveText(/not right/);
    await page.getByLabel("Code", { exact: true }).fill(codeFor(secret, stepAt(Date.now())));
    await page.getByRole("button", { name: "Continue" }).click();
    await expect(page.getByRole("list", { name: "Backup codes" }).getByRole("listitem")).toHaveCount(10);
    await page.getByRole("button", { name: "I have saved them" }).click();
    await expect(page).toHaveURL(/\/admin$/);
  } finally { await db.user.deleteMany({ where: { email } }); await db.$disconnect(); }
});
