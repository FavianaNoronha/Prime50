import path from "node:path";
import { expect } from "@playwright/test";
import { as, test } from "./helpers";

const shot = (n: string) => (process.env.SHOTS ? { path: path.join(process.env.SHOTS, `${n}.png`), fullPage: true } : null);
const PNG = { name: "paper.png", mimeType: "image/png", buffer: Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==", "base64") };

test("a new family joins with a mobile number, and another with Google", async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 800 });
  await page.goto("/register");
  await page.getByLabel("Mobile number").fill("98860 10101");
  await page.getByRole("button", { name: "Send me a code" }).click();
  const code = (await page.getByText(/your code is \d{6}/).innerText()).match(/\d{6}/)![0];
  const s = shot("join-code"); if (s) await page.screenshot(s);
  await page.getByLabel("Six-digit code").fill(code);
  await page.getByRole("button", { name: "Continue", exact: true }).click();
  await page.waitForURL("/register/details");
  await page.getByLabel("Your full name").fill("Tara Test");
  const d = shot("join-details"); if (d) await page.screenshot(d);
  await page.getByRole("button", { name: "Create my account" }).click();
  await page.waitForURL("/dashboard/members/new");

  await page.context().clearCookies();
  await page.goto("/login");
  const l = shot("login"); if (l) await page.screenshot(l);
  await page.getByRole("link", { name: /Google/ }).click();
  await page.getByLabel(/pretend Google/).fill("Gopal Test");
  await page.getByRole("button", { name: "Continue" }).click();
  await page.waitForURL("/register/details");
  await page.getByRole("button", { name: "Create my account" }).click();
  await page.waitForURL("/dashboard/members/new");
});

test("a helper applies on a phone, and our desk checks and approves", async ({ page }) => {
  test.setTimeout(120_000);
  await page.setViewportSize({ width: 375, height: 800 });
  await page.goto("/careers");
  await page.getByLabel("Mobile number").first().fill("98860 20202");
  await page.getByRole("button", { name: "Send me a code" }).click();
  await page.getByLabel("Six-digit code").fill((await page.getByText(/your code is \d{6}/).innerText()).match(/\d{6}/)![0]);
  await page.getByRole("button", { name: "Continue", exact: true }).click();
  await page.waitForURL(/register\/details/);
  await page.getByLabel("Your full name").fill("Hema Test");
  await page.getByLabel("Languages you speak").fill("Konkani, English");
  await page.getByLabel("Your training or experience").fill("GNM nursing");
  await page.getByRole("button", { name: "Start my application" }).click();
  await page.waitForURL("/companion/start");
  for (const name of [/clear photo/, /One photo ID/, /Police clearance/, /Training certificate/]) {
    const row = page.getByRole("listitem").filter({ hasText: name });
    await row.locator("input[type=file]").setInputFiles(PNG);
    await expect(row.getByText("Received. Waiting for our desk.")).toBeVisible();
  }
  const right: Record<string, number[]> = { "Arriving at the door": [1, 2], "In an emergency": [0, 1], "Money and phones": [1, 0], "What stays private": [1, 2], "Notes, not advice": [1, 0], "Getting there together": [1, 2] };
  for (const [title, answers] of Object.entries(right)) {
    const card = page.locator("details").filter({ hasText: title });
    await card.locator("summary").click();
    for (const [i, a] of answers.entries()) await card.locator("fieldset").nth(i).getByRole("radio").nth(a).check();
    await card.getByRole("button", { name: "Check my answers" }).click();
    await expect(card.getByText("Passed")).toBeVisible();
  }
  const s = shot("apply"); if (s) await page.screenshot(s);
  await page.getByRole("button", { name: "Send my application" }).click();
  await expect(page.getByText("Our desk is checking your papers")).toBeVisible();

  await page.setViewportSize({ width: 1280, height: 850 });
  await as(page, "admin", "/admin/companions");
  await page.getByRole("link", { name: "Hema Test" }).click();
  const c = shot("desk-check"); await expect(page.getByRole("button", { name: /^Accept/ })).toHaveCount(4); if (c) await page.screenshot(c);
  for (let n = 4; n > 0; n--) { await page.getByRole("button", { name: /^Accept/ }).first().click(); await expect(page.getByRole("button", { name: /^Accept/ })).toHaveCount(n - 1); }
  await page.getByRole("button", { name: "Approve" }).click();
  await expect(page.getByText("Active, and can take jobs")).toBeVisible();
});

test("a complaint gets a number, a name and an answer", async ({ page }) => {
  await as(page, "ananya", "/help");
  await page.getByLabel("What happened?").fill("The helper came an hour late.");
  await page.getByRole("button", { name: "Send" }).click();
  await expect(page.getByText(/Your number is C-\d{6}/)).toBeVisible();
  await as(page, "admin", "/admin/cases");
  const row = page.getByRole("listitem").filter({ hasText: "an hour late" }).first();
  await row.getByRole("textbox").fill("We are sorry. We have spoken to them.");
  await row.getByRole("button", { name: "Send the answer" }).click();
  await expect(page.getByText("Nobody is waiting for an answer.")).toBeVisible();
  await as(page, "ananya", "/help");
  await expect(page.getByText("We have spoken to them.")).toBeVisible();
  const s = shot("help"); if (s) await page.screenshot(s);
  await page.getByRole("button", { name: "This is settled" }).click();
  await expect(page.getByText("Settled", { exact: true })).toBeVisible();
});

test("a family sees who is coming, and what the plan holds", async ({ page }) => {
  await as(page, "clara", "/dashboard/visits");
  await page.locator("a[href^='/dashboard/visits/']").first().click();
  await expect(page.getByRole("list", { name: "Checks" })).toContainText("Police check: checked by our desk");
  await as(page, "rohan", "/dashboard/plan");
  await expect(page.getByRole("region", { name: "Your plan now" })).toContainText("Visits left");
});
