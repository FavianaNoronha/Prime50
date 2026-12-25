import path from "node:path";
import { expect, test } from "@playwright/test";
import { as, mode } from "./helpers";

test("a tap made without signal is kept and sent later", async ({ page, context }) => {
  await as(page, "clara", "/dashboard");
  const pill = page.getByRole("button", { name: /not taken yet/ }).first();
  const med = (await pill.getAttribute("aria-label"))!.split(":")[0];
  await context.setOffline(true);
  await pill.click();
  await expect(page.getByRole("button", { name: `${med}: taken` })).toBeVisible();
  await context.setOffline(false);
  await expect.poll(async () => { const r = await page.request.get("/dashboard"); return (await r.text()).includes(`${med}: taken`); }, { timeout: 15_000 }).toBe(true);
});

const PAGES: Record<string, string[]> = {
  rohan: ["/dashboard", "/dashboard/book", "/dashboard/health", "/dashboard/yaadein", "/dashboard/gazette"],
  meera: ["/parent", "/parent#yaadein", "/parent#medicines", "/parent#scam", "/dashboard/health", "/dashboard/yaadein"],
  savio: ["/companion", "/companion/profile"],
  admin: ["/admin", "/admin/dispatch", "/admin/alerts", "/admin/quality", "/admin/companions"],
};
for (const [who, list] of Object.entries(PAGES))
  test(`every ${who} screen fits a phone and a laptop in both styles`, async ({ page }) => {
    test.setTimeout(180_000);
    const errors: string[] = [];
    page.on("pageerror", (e) => errors.push(e.message));
    page.on("console", (m) => { if (m.type() === "error") errors.push(`${page.url()} ${m.text()}`); });
    await as(page, who);
    for (const style of ["Family", "50+ Easy"] as const) {
      await page.goto(list[0]);
      await mode(page, style);
      for (const url of list) for (const width of [375, 1280]) {
        await page.setViewportSize({ width, height: 850 });
        await page.goto(url);
        await page.waitForLoadState("networkidle");
        expect.soft(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth), `${style} ${url} at ${width}`).toBeLessThanOrEqual(0);
        if (process.env.SHOTS) await page.screenshot({ path: path.join(process.env.SHOTS, `${who}-${style === "Family" ? "f" : "e"}-${width}${url.replace(/[/#]/g, "_")}.png`), fullPage: true });
      }
    }
    // Leave each person in the style they started with, since it is saved to their account.
    await page.goto(list[0]);
    await mode(page, who === "meera" ? "50+ Easy" : "Family");
    await page.waitForLoadState("networkidle");
    expect(errors).toEqual([]);
  });
