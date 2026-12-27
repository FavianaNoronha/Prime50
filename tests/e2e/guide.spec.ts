import { expect, type Page } from "@playwright/test";
import { as, mode, test } from "./helpers";

/** Records what would be read aloud, with only the voices we name. */
const voices = (page: Page, langs: string[]) => page.addInitScript((ls) => {
  const w = window as unknown as { said: { text: string; lang: string }[] };
  w.said = [];
  Object.defineProperty(window, "speechSynthesis", { value: { getVoices: () => ls.map((lang) => ({ lang })), cancel() {}, speak(u: SpeechSynthesisUtterance) { w.said.push({ text: u.text, lang: u.lang }); } } });
  Object.defineProperty(window, "SpeechSynthesisUtterance", { value: class { lang = ""; constructor(public text: string) {} } });
}, langs);
const said = (page: Page) => page.evaluate(() => (window as unknown as { said: { text: string; lang: string }[] }).said);

test("a newcomer hears what it is, asks, and books a first visit", async ({ page }) => {
  await voices(page, ["en-IN", "hi-IN"]);
  await page.goto("/");
  await page.waitForLoadState("networkidle");
  expect(await said(page), "nothing plays by itself").toEqual([]);
  await page.getByRole("button", { name: "Listen", exact: true }).click();
  await expect.poll(async () => (await said(page)).map((s) => s.text).join("")).toContain("people who are 50 or older");
  await page.getByLabel("Language").first().selectOption("hi-IN");
  await expect.poll(async () => (await said(page)).at(-1)?.lang).toBe("hi-IN");
  await page.getByLabel("Language").first().selectOption("te-IN");
  await expect(page.getByText("This device has no voice for that language")).toBeVisible();
  await page.getByLabel("Language").first().selectOption("en-IN");

  await page.getByRole("button", { name: "Ask a question" }).click();
  const guide = page.getByRole("dialog", { name: /guide/ });
  await expect(guide.getByText("I am an AI guide, not a person")).toBeVisible();
  await guide.getByRole("button", { name: "What does it cost?" }).click();
  await expect(guide.getByText(/One doctor visit is ₹999/)).toBeVisible();
  const type = async (t: string) => { await guide.getByLabel("Your question").fill(t); await guide.getByRole("button", { name: "Send" }).click(); await expect(guide.getByText("One moment")).toHaveCount(0); };
  await type("Book someone to take my mother to KMC hospital tomorrow at 10 am");
  await expect(guide.getByText("Not booked yet")).toBeVisible();
  await type("yes");
  await guide.getByLabel("Their full name").fill("Guide Mother");
  await guide.getByLabel("Their date of birth").fill("1990-01-01");
  await expect(guide.getByText("Membership opens at 50, so not yet.")).toBeVisible();
  await expect(guide.getByRole("button", { name: /^Book, and pay/ })).toBeDisabled();
  await guide.getByLabel("Their date of birth").fill("1955-01-01");
  await guide.getByLabel("Their home address").fill("5 Beach Road");
  await guide.getByLabel("Languages they speak").fill("Tulu");
  await guide.getByLabel("Your name").fill("Guide Child");
  await guide.getByLabel("Your phone or WhatsApp number").fill("+91 90000 00066");
  await guide.getByLabel("Your email").fill("guide@example.com");
  await guide.getByLabel(/Choose a password/).fill("a-good-password");
  await guide.getByRole("button", { name: "Put the pin in the middle" }).click();
  await guide.getByRole("button", { name: "Book, and pay ₹999 before the visit" }).click();
  await page.waitForURL(/\/dashboard\/visits\//);
  await expect(page.getByText("KMC Hospital Attavar").first()).toBeVisible();
});

test("someone with an account takes the visit through sign-in to the booking page", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("button", { name: "Ask a question" }).click();
  const guide = page.getByRole("dialog", { name: /guide/ });
  await guide.getByLabel("Your question").fill("Book a bank errand tomorrow at 11 am at Kadri branch");
  await guide.getByRole("button", { name: "Send" }).click();
  await guide.getByRole("button", { name: "Book this visit" }).click();
  await guide.getByRole("link", { name: "Sign in and book" }).click();
  await page.waitForURL(/\/login/);
  await page.getByLabel("Email").fill("rohan@demo.prime50.in");
  await page.getByLabel("Password").fill("demo1234");
  await page.getByRole("button", { name: "Sign in", exact: true }).click();
  await page.waitForURL(/\/dashboard\/book/);
  await expect(page.getByText(/Life-admin errand for/)).toBeVisible();
  await expect(page.getByText("Kadri branch")).toBeVisible();
});

test("#Elderlycare is for families and search, never on a parent's own screens", async ({ page }) => {
  const tag = page.getByText("#Elderlycare");
  await page.goto("/");
  await expect(tag).toBeVisible();
  await expect(page.locator('meta[property="og:description"]')).toHaveAttribute("content", /#Elderlycare/);
  await mode(page, "50+ Easy");
  await expect(tag).toBeHidden();
  await as(page, "meera");
  await expect(tag).toHaveCount(0);
});

test("the guide fits a phone in both styles, and stays away from staff and member screens", async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 740 });
  await page.goto("/");
  for (const m of ["Family", "50+ Easy"] as const) {
    await mode(page, m);
    await page.getByRole("button", { name: "Ask a question" }).click();
    const guide = page.getByRole("dialog", { name: /guide/ });
    if (m === "Family") { await guide.getByLabel("Your question").fill("Book a doctor visit tomorrow at 10 am to KMC"); await guide.getByRole("button", { name: "Send" }).click(); await guide.getByRole("button", { name: "Book this visit" }).click(); }
    await expect(guide.getByLabel("Who is the visit for?")).toBeVisible();
    expect(await guide.evaluate((d) => [...d.querySelectorAll("*")].filter((e) => e.checkVisibility() && !e.closest(".leaflet-container") && e.getBoundingClientRect().right > innerWidth + 1).length), m).toBe(0);
    expect(await guide.locator("button, input:not([type=hidden]), select").evaluateAll((els) => els.filter((e) => e.checkVisibility() && e.getBoundingClientRect().height < 43.5).map((e) => e.outerHTML.slice(0, 80))), m).toEqual([]);
    if (process.env.SHOTS) await page.screenshot({ path: `${process.env.SHOTS}/guide-${m[0]}.png` });
    await guide.getByRole("button", { name: "Close guide" }).click();
  }
  await as(page, "admin");
  await expect(page.getByRole("button", { name: "Ask Prime50" })).toHaveCount(0);
  await page.goto("/");
  await expect(page.getByRole("button", { name: "Ask Prime50" })).toHaveCount(0);
});
