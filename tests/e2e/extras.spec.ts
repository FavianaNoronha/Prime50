import path from "node:path";
import { expect } from "@playwright/test";
import { as, mode, noTiles, test } from "./helpers";

test("a tap made without signal is kept and sent later", async ({ page, context }) => {
  await as(page, "clara", "/dashboard/health");
  const pill = page.getByRole("button", { name: /not taken yet/ }).first();
  const med = (await pill.getAttribute("aria-label"))!.split(":")[0];
  await context.setOffline(true);
  await pill.click();
  await expect(page.getByRole("button", { name: `${med}: taken` })).toBeVisible();
  await context.setOffline(false);
  await expect.poll(async () => { const r = await page.request.get("/dashboard/health"); return (await r.text()).includes(`${med}: taken`); }, { timeout: 15_000 }).toBe(true);
});

const PAGES: Record<string, string[]> = {
  VISITOR: ["/", "/contact", "/careers", "/privacy", "/terms", "/delete-account", "/login", "/register", "/register?as=helper", "/forgot"],
  rohan: ["/dashboard", "/dashboard/more", "/dashboard/details", "/dashboard/book", "/dashboard/health", "/dashboard/yaadein", "/dashboard/gazette", "/dashboard/documents", "/dashboard/whatsapp", "/dashboard/community", "/dashboard/plan", "/dashboard/visits", "/dashboard/map", "/dashboard/family", "/dashboard/care", "/dashboard/spending", "/dashboard/benefits", "/dashboard/doctor"],
  neha: ["SHARED"],
  suresh: ["/dashboard", "/dashboard/more", "/dashboard/book", "/dashboard/plan", "/account"],
  ananya: ["/account", "/help", "/dashboard", "/dashboard/members/new"],
  clara: ["/dashboard", "VISIT"],
  meera: ["/parent", "/dashboard/more", "/dashboard/details", "/dashboard/book", "/dashboard/visits", "/parent#yaadein", "/parent#medicines", "/parent#scam", "/dashboard/health", "/dashboard/yaadein", "/dashboard/documents", "/dashboard/whatsapp", "/dashboard/family", "/dashboard/care", "/dashboard/benefits", "/dashboard/doctor", "/help"],
  savio: ["/companion", "COMPANION_VISIT", "/companion/profile", "/companion/earnings", "/help"],
  nithin: ["/companion", "/companion/earnings"],
  admin: ["/admin", "/admin/dispatch", "/admin/alerts", "/admin/quality", "/admin/clubs", "/admin/areas", "/admin/companions", "/admin/care", "ADMIN_CARE", "/admin/messages", "/admin/cases", "/admin/payouts", "/admin/payouts/months", "/admin/payouts/rules", "/admin/team", "/admin/features", "ADMIN_HELPER", "/account"],
};
for (const [who, list] of Object.entries(PAGES))
  test(`every ${who} screen fits a phone and a laptop in both styles`, async ({ page }) => {
    test.setTimeout(180_000);
    const errors: string[] = [];
    page.on("pageerror", (e) => errors.push(`${page.url()} ${e.message}`));
    page.on("console", (m) => { if (m.type() === "error") errors.push(`${page.url()} ${m.text()}`); });
    await noTiles(page);
    if (who !== "VISITOR") await as(page, who);
    // The visit happening now has its own address, so it is looked up.
    for (const [name, home, link] of [["VISIT", "/dashboard/visits", "a[href^='/dashboard/visits/']"], ["COMPANION_VISIT", "/companion", "a[href^='/companion/visit/']"]]) if (list.includes(name)) {
      await page.goto(home);
      const hrefs = await page.locator(link).filter({ hasText: /Maria/ }).evaluateAll((a) => a.map((x) => x.getAttribute("href")!));
      list[list.indexOf(name)] = hrefs[0];
    }
    if (list[0] === "SHARED") list[0] = new URL(page.url()).pathname;
    if (list.includes("ADMIN_CARE")) { await page.goto("/admin/care"); list[list.indexOf("ADMIN_CARE")] = (await page.locator("a[href^='/admin/care/']").first().getAttribute("href"))!; }
    if (list.includes("ADMIN_HELPER")) { await page.goto("/admin/companions"); list[list.indexOf("ADMIN_HELPER")] = (await page.locator("a[href^='/admin/companions/']").first().getAttribute("href"))!; }
    for (const style of ["Normal", "Large"] as const) {
      await page.goto(list[0]);
      await mode(page, style);
      for (const url of list) for (const width of [375, 1280]) {
        await page.setViewportSize({ width, height: 850 });
        await page.goto(url);
        await page.waitForLoadState("networkidle");
        expect.soft(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth), `${style} ${url} at ${width}`).toBeLessThanOrEqual(0);
        if (process.env.SHOTS) await page.screenshot({ path: path.join(process.env.SHOTS, `${who}-${style === "Normal" ? "f" : "e"}-${width}${url.replace(/[/#]/g, "_").replace(/_c[a-z0-9]{20,}/, "_id")}.png`), fullPage: true });
      }
    }
    // Leave each person in the style they started with, since it is saved to their account.
    await page.goto(list[0]);
    await mode(page, who === "meera" ? "Large" : "Normal");
    await page.waitForLoadState("networkidle");
    expect(errors).toEqual([]);
  });
