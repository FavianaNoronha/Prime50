// Browser journeys. The numbers match the test list in the build plan.
import { expect } from "@playwright/test";
import { as, contrast, mode, test } from "./helpers";

test("13. choosing large text makes text and buttons large, and stays after a reload", async ({ page }) => {
  await page.goto("/");
  const html = page.locator("html");
  await expect(html).toHaveAttribute("data-ui-mode", "family");
  await mode(page, "Large");
  await expect(html).toHaveAttribute("data-ui-mode", "senior");
  const size = () => page.evaluate(() => parseFloat(getComputedStyle(document.body).fontSize));
  expect(await size()).toBeGreaterThanOrEqual(20);
  const heights = await page.locator(".btn-primary:visible").evaluateAll((els) => els.map((e) => e.getBoundingClientRect().height));
  expect(heights.length).toBeGreaterThan(0);
  expect(Math.min(...heights)).toBeGreaterThanOrEqual(56);
  await page.reload();
  await expect(html).toHaveAttribute("data-ui-mode", "senior");
  expect(await size()).toBeGreaterThanOrEqual(20);
});

test("14. from booking to review", async ({ page }) => {
  test.slow();
  await as(page, "rohan", "/dashboard/book");
  await page.getByRole("button", { name: "Continue" }).click();
  const date = new Date(Date.now() + 6 * 864e5).toISOString().slice(0, 10);
  await page.getByLabel("Date", { exact: true }).fill(date);
  await page.getByLabel("Hospital or clinic").fill("Journey Test Hospital");
  await page.getByRole("button", { name: "Continue" }).click();
  await page.getByRole("button", { name: "Confirm booking" }).click();
  await page.waitForURL(/\/dashboard\/visits\//);
  const visit = page.url();

  await as(page, "admin", "/admin/dispatch");
  const row = page.getByRole("listitem").filter({ hasText: "Journey Test Hospital" });
  const pick = row.getByLabel("Companion");
  await expect(pick.locator("option").first()).toContainText("Favourite: Sharmila"); // Meera's favourite comes first
  await row.getByRole("button", { name: "Assign" }).click();
  await expect(row.getByRole("button", { name: "Change" })).toBeVisible();

  await as(page, "rohan", visit);
  const code = await page.getByText("Start code").locator("xpath=..").locator("strong").innerText();
  await as(page, "sharmila", visit.replace("/dashboard/visits/", "/companion/visit/"));
  await page.getByLabel("I will be there in about").selectOption("20");
  await page.getByRole("button", { name: "I am on my way" }).click();
  await page.getByLabel(/Start code/).fill(code);
  await page.getByRole("button", { name: "Check in here" }).click();
  await expect(page.getByText(/Checked in at/)).toBeVisible({ timeout: 15_000 });
  await page.getByRole("button", { name: /Finish: member is safe/ }).click();
  await page.getByLabel("Your notes").fill("BP 134/84. Doctor said continue Telmisartan 40 mg in the morning. Come back after 4 weeks.");
  await page.getByRole("button", { name: "Write the report" }).click();
  await expect(page.getByLabel("BP upper")).toHaveValue("134");
  await page.getByLabel(/I compared every medicine/).check();
  await page.getByRole("button", { name: /Send to family/ }).click();
  await expect(page.getByRole("heading", { name: "Report sent to the family" })).toBeVisible();
  await page.goto("/companion/profile");
  const before = await page.locator("dl").first().innerText();

  await as(page, "rohan", visit);
  await expect(page.getByText("134/84").first()).toBeVisible();
  for (const axis of ["Punctuality", "Empathy", "Navigation", "Report", "Communication"]) await page.getByRole("radio", { name: new RegExp(`${axis}.*3 out of 5`, "i") }).check({ force: true });
  await page.getByRole("button", { name: "Send review" }).click();
  await expect(page.getByRole("heading", { name: "Your review" })).toBeVisible();
  await expect(page.getByLabel("Review").getByText("3.0 / 5")).toBeVisible();

  await as(page, "sharmila", "/companion/profile");
  expect(await page.locator("dl").first().innerText()).not.toBe(before);
  await as(page, "admin", "/admin/quality"); // 3 out of 5 also asks ops to call
  await expect(page.getByRole("listitem").filter({ hasText: "Meera Pai" }).filter({ hasText: "3 out of 5" }).first()).toBeVisible();
});

test("15. Meera's morning reaches her son", async ({ page }) => {
  await as(page, "meera");
  await page.getByRole("button", { name: /Having My Chai/ }).click();
  await expect(page.getByText("Your family knows")).toBeVisible();
  await page.getByRole("button", { name: "Feeling good" }).click();
  await expect(page.getByText(/“Feeling good”/)).toBeVisible();

  await page.getByRole("link", { name: /medicines/ }).click();
  const pill = page.getByRole("button", { name: /not taken yet/ }).first();
  const med = (await pill.getAttribute("aria-label"))!.split(",")[0];
  await pill.click();
  await expect(page.getByRole("button", { name: new RegExp(`${med}.*: taken`) }).first()).toBeVisible();
  await page.waitForLoadState("networkidle");

  await page.goto("/parent#yaadein");
  await page.getByRole("button", { name: "I would rather write it" }).click();
  await page.getByLabel("Write your memory").fill("We ate hot neer dosa while the rain came down on the tiles.");
  await page.getByRole("button", { name: "Send to my family" }).click();
  await expect(page.getByText("Your postcard has been sent")).toBeVisible();

  await as(page, "rohan", "/dashboard");
  await expect(page.locator("html")).toHaveAttribute("data-ui-mode", "family");
  await expect(page.getByText("Meera is well.")).toBeVisible();
  await page.goto("/dashboard/health");
  await expect(page.getByRole("button", { name: new RegExp(`${med}.*: taken`) }).first()).toBeVisible();
  await page.goto("/dashboard/yaadein");
  await expect(page.getByText("We ate hot neer dosa")).toBeVisible();
});

test("16. the helper books and warns", async ({ page }) => {
  await as(page, "rohan");
  await page.getByRole("button", { name: /Ask Prime50/ }).click();
  const helper = page.getByRole("dialog", { name: "Prime50 helper" });
  const say = async (t: string) => { await helper.getByLabel("Your message").fill(t); await helper.getByRole("button", { name: "Send" }).click(); };
  await say("Book an OPD escort for Mom to KMC Attavar tomorrow at 10 AM");
  await expect(helper.getByText(/KMC/).last()).toBeVisible();
  await helper.getByRole("button", { name: "Confirm" }).click();
  await expect(helper.getByRole("link", { name: /visit/i })).toBeVisible();
  await say("Your Aadhaar parcel is seized, join Skype digital arrest");
  await expect(helper.getByText("High risk", { exact: true })).toBeVisible();
});

test("17. the Fridge Gazette fits on one sheet", async ({ page }) => {
  await as(page, "rohan", "/dashboard/gazette");
  const sheet = page.getByRole("article", { name: "Sunday Fridge Gazette" });
  for (const h of ["This week", "Medicines, every day", "Your companion", /Scan to call/]) await expect(sheet.getByRole("heading", { name: h })).toBeVisible();
  await expect(sheet.getByRole("table")).toContainText("Telmisartan");
  await expect(sheet).toContainText("Sharmila");
  const images = await sheet.locator("img").evaluateAll((els) => (els as HTMLImageElement[]).map((i) => i.naturalWidth));
  expect(images.length).toBeGreaterThan(0);
  expect(Math.min(...images)).toBeGreaterThan(0);
  const large = await sheet.locator("tbody th").first().evaluate((e) => parseFloat(getComputedStyle(e).fontSize));
  expect(large).toBeGreaterThanOrEqual(20);
  for (const width of [1280, 375]) {
    await page.setViewportSize({ width, height: 800 });
    expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth), `overflow at ${width}`).toBeLessThanOrEqual(0);
  }
  await page.setViewportSize({ width: 1280, height: 800 });
  const pdf = (await page.pdf({ preferCSSPageSize: true, printBackground: true })).toString("latin1");
  expect(pdf.match(/\/Type\s*\/Page\b(?!s)/g)).toHaveLength(1);
});

test("18. the member's home is AAA contrast and works from the keyboard", async ({ page }) => {
  await as(page, "meera");
  for (const c of await contrast(page, "h1, h2, .btn-primary, .btn-brass, .btn-quiet, .btn-sos, .tile, .stamp")) expect(c.ratio, c.text).toBeGreaterThanOrEqual(c.text.length ? 7 : 0);
  const reached = new Set<string>();
  for (let i = 0; i < 50; i++) {
    await page.keyboard.press("Tab");
    reached.add(await page.evaluate(() => (document.activeElement as HTMLElement).innerText?.replace(/\s+/g, " ").trim().slice(0, 60) ?? ""));
  }
  const all = [...reached].join("|");
  for (const name of [/Listen to this morning/, /Chai|medicines/, /medicines/, /Book a helper/, /More/, /SOS|Emergency/i]) expect(all).toMatch(name);
  await page.getByRole("link", { name: /medicines/ }).focus();
  await page.keyboard.press("Enter");
  await expect(page.getByRole("heading", { name: /Today.s medicines/ })).toBeVisible();
  expect(await page.evaluate(() => { const s = getComputedStyle(document.activeElement ?? document.body); return s.outlineStyle; })).toBeTruthy();
});
