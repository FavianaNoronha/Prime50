// The app as a pilot starts it: every extra part switched off. scripts/e2e.mjs runs this file with FEATURES_DEFAULT=off.
import path from "node:path";
import { expect, type Page } from "@playwright/test";
import { as, contrast, mode, noTiles, test } from "./helpers";

test.skip(process.env.FEATURES_DEFAULT !== "off", "needs FEATURES_DEFAULT=off");
const shot = async (page: Page, name: string) => { if (process.env.SHOTS) await page.screenshot({ path: path.join(process.env.SHOTS, `pilot-${name}.png`) }); };
const sos = (page: Page) => page.getByRole("button", { name: "Emergency SOS" });

test("Emergency is on every page a member can open, in the same place, for both kinds of member", async ({ page }) => {
  test.slow(); await noTiles(page); await page.setViewportSize({ width: 390, height: 844 });
  for (const [who, home] of [["meera", "/parent"], ["suresh", "/dashboard"]]) {
    await as(page, who);
    for (const size of ["Normal", "Large"] as const) {
      await mode(page, size);
      for (const p of [home, "/dashboard/more", "/dashboard/book", "/dashboard/visits", "/dashboard/health", "/dashboard/documents", "/dashboard/details", "/dashboard/care", "/help", "/account"]) {
        await page.goto(p);
        await expect(sos(page), `${who} ${p}`).toBeInViewport({ ratio: 1 });
        const box = (await sos(page).boundingBox())!;
        expect(box.height).toBeGreaterThanOrEqual(56); expect(box.y).toBeGreaterThan(700);
        expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth), `${who} ${p} ${size}`).toBeLessThanOrEqual(0);
      }
    }
  }
  await as(page, "rohan", "/dashboard"); await expect(sos(page)).toHaveCount(0);
});

test("112 can be called from the first second of the countdown, and cancelling sends nothing", async ({ page }) => {
  await as(page, "suresh", "/dashboard");
  let sent = 0; page.on("request", (r) => { if (r.url().endsWith("/api/sos")) sent++; });
  await sos(page).click();
  const box = page.getByRole("dialog", { name: "Emergency SOS" });
  await expect(box.getByText("Sending for help in")).toBeVisible();
  await expect(box.getByRole("link", { name: /Call 112/ })).toHaveAttribute("href", "tel:112"); await shot(page, "sos");
  await box.getByRole("button", { name: "Cancel, I am fine" }).click();
  await page.waitForTimeout(6000);
  expect(sent).toBe(0);
});

test("the member's day fits one screen, and one tap tells the family", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await as(page, "meera"); await shot(page, "home");
  const dock = (await page.getByRole("navigation", { name: "Home and emergency" }).boundingBox())!;
  const more = (await page.getByRole("link", { name: "More" }).boundingBox())!;
  expect(more.y + more.height, "nothing important hides behind the Emergency button").toBeLessThanOrEqual(dock.y);
  await expect(page.getByText(/Yaadein|Radio|assistant|suspicious/)).toHaveCount(0);
  for (const c of await contrast(page, "h1, h2, .btn, section a strong")) expect(c.ratio, c.text).toBeGreaterThanOrEqual(7);
  await page.getByRole("button", { name: "I am well today" }).click();
  await expect(page.getByText("Rohan knows you are well")).toBeVisible();
  await as(page, "rohan");
  await expect(page.getByText("Meera is well.")).toBeVisible(); await shot(page, "family");
});

test("a member books with taps only, then asks the family once the plan is used up", async ({ page }) => {
  test.slow(); await page.setViewportSize({ width: 390, height: 844 });
  await as(page, "meera");
  const book = async (n: string) => {
    await page.goto("/dashboard/book");
    await page.getByRole("button", { name: /Medicines or an errand/ }).click();
    await page.getByRole("button", { name: "Bank work" }).click();
    await page.getByRole("button", { name: "Tomorrow" }).click();
    await page.getByRole("button", { name: n, exact: true }).click();
    await expect(page.getByRole("heading", { name: "Is this right?" })).toBeVisible();
    const yes = (await page.getByRole("button", { name: /^(Yes, book it|Ask Rohan)$/ }).boundingBox())!, dock = (await page.getByRole("navigation", { name: "Home and emergency" }).boundingBox())!;
    expect(yes.y + yes.height, "the last button is not hidden behind Emergency").toBeLessThanOrEqual(dock.y);
  };
  for (const t of ["2:00 PM", "4:00 PM"]) { await book(t); await shot(page, "confirm"); await page.getByRole("button", { name: "Yes, book it" }).click(); await page.waitForURL(/\/dashboard\/visits\//); }
  await book("5:00 PM");
  await expect(page.getByText(/₹699.*Rohan will be asked first/)).toBeVisible();
  await page.getByRole("button", { name: "Ask Rohan" }).click();
  await expect(page.getByRole("heading", { name: "We have asked Rohan" })).toBeVisible();
  await page.getByRole("button", { name: "Done" }).click();
  await expect(page.getByText(/Waiting for Rohan/)).toBeVisible();

  await as(page, "rohan");
  const needs = page.getByRole("region", { name: "Needs you" });
  await expect(needs).toContainText("Meera would like: Medicines and errands"); await shot(page, "needs");
  await needs.getByRole("link", { name: "See and book" }).click();
  await expect(page.getByText("Medicines and errands for Meera")).toBeVisible(); await expect(page.getByText("Bank work")).toBeVisible();
  await page.getByRole("button", { name: /^Pay ₹/ }).click();
  await page.getByRole("button", { name: "Pretend it was paid" }).click();
  await page.waitForURL(/\/dashboard\/visits\//);
  await page.goto("/dashboard"); await expect(page.getByText(/Meera would like/)).toHaveCount(0);
});

test("the family has four tabs, and nothing that is off is on offer", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await as(page, "rohan");
  const tabs = page.getByRole("navigation", { name: "Tabs" });
  await expect(tabs.getByRole("link")).toHaveText(["Home", "Visits", "Health", "More"]);
  await page.goto("/dashboard/book"); await expect(page.getByRole("radio", { name: /visit|errand|outing/i })).toHaveCount(3); await expect(tabs.getByRole("link", { name: "Visits" })).toHaveAttribute("aria-current", "page");
  await tabs.getByRole("link", { name: "More" }).click(); await expect(page.getByRole("heading", { name: "Extras" })).toHaveCount(0); await shot(page, "more");
  await page.goto("/dashboard/yaadein"); await expect(page).toHaveURL(/\/dashboard$/);
  await page.context().clearCookies(); await page.goto("/");
  await expect(page.getByText(/Home attendant|Digital safety visit|Yaadein|Gazette|Scam Shield/)).toHaveCount(0);
  await expect(page.getByText("Medicines and errands").first()).toBeVisible();
});

test("text size changes the text and nothing else", async ({ page }) => {
  await as(page, "meera", "/dashboard/more");
  const size = page.getByRole("group", { name: "Text size" });
  await size.getByRole("button", { name: "Normal" }).click(); await page.goto("/parent");
  await expect(page.locator("html")).toHaveAttribute("data-ui-mode", "family");
  await expect(page.getByRole("link", { name: "Book a helper" })).toBeVisible(); await expect(sos(page)).toBeVisible();
  await as(page, "rohan", "/dashboard/more");
  await size.getByRole("button", { name: "Large" }).click(); await page.goto("/dashboard");
  await expect(page.getByRole("heading", { name: "Next visit" })).toBeVisible(); await expect(sos(page)).toHaveCount(0);
  await mode(page, "Normal");
});

test("the desk turns a part on for one area, and it appears there", async ({ page }) => {
  await as(page, "admin", "/admin/features"); await shot(page, "features");
  await page.getByRole("link", { name: /Mangalore/ }).click(); await page.waitForURL(/area=MNG_CENTRAL/);
  await page.getByRole("button", { name: "Turn on Clubs and meetups" }).click();
  await expect(page.getByRole("button", { name: "Turn off Clubs and meetups" })).toBeVisible();
  await as(page, "rohan", "/dashboard/more"); await expect(page.getByRole("link", { name: "Clubs and meetups" })).toBeVisible();
  await as(page, "clara", "/dashboard/more"); await expect(page.getByRole("link", { name: "Clubs and meetups" })).toHaveCount(0);
});
