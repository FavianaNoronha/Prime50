import { test as base, expect, type BrowserContext, type Page } from "@playwright/test";

/** The browser's voice speaks through the real loudspeaker, even in a hidden browser, so an SOS in a test sounded real. Here it stays silent. */
const silence = (c: BrowserContext) => c.addInitScript(() => {
  const voices = ["en-IN", "hi-IN", "en-US"].map((lang) => ({ lang, name: lang }));
  Object.defineProperty(window, "SpeechSynthesisUtterance", { configurable: true, value: class { lang = ""; constructor(public text: string) {} } });
  Object.defineProperty(window, "speechSynthesis", { configurable: true, value: { getVoices: () => voices, cancel() {}, speak(u: SpeechSynthesisUtterance) { setTimeout(() => u.onend?.(new Event("end") as SpeechSynthesisEvent), 0); } } });
});
export const test = base.extend<object, { quiet: void }>({
  context: async ({ context }, use) => { await silence(context); await noTiles(context); await use(context); },
  // Tests open a second person's browser with browser.newContext, which must be silent as well.
  quiet: [async ({ browser }, use) => { const make = browser.newContext.bind(browser); browser.newContext = async (o) => { const c = await make(o); await silence(c); await noTiles(c); return c; }; await use(); }, { scope: "worker", auto: true }],
});

/** Signs in as a demo person and opens their first page. */
export async function as(page: Page, who: string, path?: string) {
  const r = await page.request.post("/api/auth/demo-switch", { data: { email: `${who}@demo.prime50.in` } });
  expect(r.ok()).toBe(true);
  await page.goto(path ?? (await r.json()).home);
  await page.waitForLoadState("networkidle");
  expect(await page.evaluate(() => String(window.speechSynthesis.speak)), "tests must never speak aloud").not.toContain("native code");
}
/** Visitors have the text size in the top bar. After sign-in it is on a page of its own, so tests set it the way that button does. */
export const mode = async (page: Page, name: "Normal" | "Large") => {
  const bar = page.locator("header").getByRole("group", { name: "Text size" });
  if (await bar.count()) return bar.getByRole("button", { name }).click();
  const m = name === "Large" ? "senior" : "family";
  await page.evaluate((v) => { document.documentElement.dataset.uiMode = v; document.cookie = `p50_mode=${v};path=/;max-age=31536000;samesite=lax`; localStorage.setItem("p50_mode", v); }, m);
  expect((await page.request.patch("/api/user/ui-mode", { data: { mode: m } })).ok()).toBe(true);
};

/** Contrast of an element's text against the first solid colour behind it. */
export const contrast = (page: Page, selector: string) => page.locator(selector).evaluateAll((els) => {
  const ctx = Object.assign(document.createElement("canvas"), { width: 1, height: 1 }).getContext("2d", { willReadFrequently: true })!;
  const rgba = (c: string) => { ctx.clearRect(0, 0, 1, 1); ctx.fillStyle = c; ctx.fillRect(0, 0, 1, 1); return [...ctx.getImageData(0, 0, 1, 1).data]; };
  const lum = (c: number[]) => { const [r, g, b] = c.map((v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }); return 0.2126 * r + 0.7152 * g + 0.0722 * b; };
  return els.filter((e) => e.checkVisibility() && e.textContent?.trim()).map((e) => {
    let up: Element | null = e, bg = [255, 255, 255, 255];
    while (up) { const c = rgba(getComputedStyle(up).backgroundColor); if (c[3] > 250) { bg = c; break; } up = up.parentElement; }
    const [a, b] = [lum(rgba(getComputedStyle(e).color)), lum(bg)].sort((x, y) => y - x);
    return { text: e.textContent!.trim().slice(0, 40), ratio: (a + 0.05) / (b + 0.05) };
  });
});

/** Map pictures come from the internet, which tests never use. */
export const noTiles = (page: Page | BrowserContext) => page.route(/tile\.openstreetmap\.org/, (r) => r.fulfill({ contentType: "image/png", body: Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==", "base64") }));
