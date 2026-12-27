import path from "node:path";
import { expect, type Page } from "@playwright/test";
import { as, noTiles, test } from "./helpers";

const shot = async (page: Page, name: string) => { if (process.env.SHOTS) await page.screenshot({ path: path.join(process.env.SHOTS, `${name}.png`), fullPage: true }); };
const fits = async (page: Page) => expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0);

test("a family pins the home, or joins the waiting list outside the area", async ({ page, context }) => {
  await noTiles(page); await page.setViewportSize({ width: 375, height: 850 });
  await context.grantPermissions(["geolocation"]); await context.setGeolocation({ latitude: 17.4177, longitude: 78.3391 });
  await as(page, "ananya", "/dashboard/members/new");
  await page.getByLabel("Full name").fill("Lalitha Rao"); await page.getByLabel("Date of birth").fill("1957-02-03");
  await page.getByLabel("Home address").fill("Flat 4, Sample Towers"); await page.getByLabel("Pincode").fill("500032"); await page.getByLabel("Languages they speak").fill("Telugu");
  await page.getByRole("button", { name: "Create member card" }).click();
  await expect(page.getByText(/Please put a pin on the home/)).toBeVisible();
  await page.getByRole("button", { name: "I am at the home now" }).click();
  const wait = page.getByRole("group", { name: "Waiting list" });
  await expect(wait).toContainText("just outside"); await fits(page); await shot(page, "waitlist-375");
  await wait.getByLabel("Phone").fill("98450 55555"); await wait.getByRole("button", { name: "Tell me when you open here" }).click();
  await expect(page.getByText("We will message you when we open near 500032.")).toBeVisible();
  await page.getByLabel("Search for a society, building or area").fill("Gachibowli"); await page.getByRole("button", { name: "Search" }).click();
  await expect(page.getByText(/not connected yet/)).toBeVisible(); await page.getByRole("button", { name: /Gachibowli.*middle of the area/ }).click();
  await page.getByRole("button", { name: "Put the pin in the middle" }).click();
  await expect(page.getByText("The pin is on the home.")).toBeVisible(); await expect(page.getByText("just outside")).toHaveCount(0); await shot(page, "pin-375");
  await page.getByRole("button", { name: "Create member card" }).click();
  await page.waitForURL("/dashboard");
});

test("the desk sees the home, hospitals and helpers beside an SOS, and sends someone", async ({ page, browser }) => {
  await noTiles(page); await as(page, "ananya", "/dashboard");
  const { parents } = await (await page.request.get("/api/parents")).json();
  const id = parents.find((p: { fullName: string }) => p.fullName === "Padma Reddy").id;
  expect((await page.request.post("/api/sos", { data: { parentId: id } })).ok()).toBe(true);
  const desk = await (await browser.newContext()).newPage(); await noTiles(desk);
  await as(desk, "admin", "/admin/alerts");
  await expect(desk.getByRole("link", { name: "Ambulance: 108" })).toHaveAttribute("href", "tel:108");
  await expect(desk.getByRole("region", { name: "Nearest hospitals" }).getByRole("listitem")).toHaveCount(3);
  await expect(desk.locator(".leaflet-container path.leaflet-interactive")).toHaveCount(5); await shot(desk, "sos-desk-1280");
  desk.on("dialog", (d) => void d.accept());
  await desk.getByRole("region", { name: "Nearest helpers" }).getByRole("button", { name: "Ask to go now" }).click();
  await expect(desk.getByText(/asked Imran Khan to go at/)).toBeVisible();
  await desk.setViewportSize({ width: 375, height: 850 }); await fits(desk); await shot(desk, "sos-desk-375");
  await desk.getByLabel("How did it end?").fill("Test over"); await desk.getByRole("button", { name: "Close alert" }).click();
  await expect(desk.getByText("No open emergencies.")).toBeVisible();
});

test("the member's own phone says where it is when SOS is pressed", async ({ page, context, browser }) => {
  await context.grantPermissions(["geolocation"]); await context.setGeolocation({ latitude: 12.8712, longitude: 74.8431, accuracy: 20 });
  await as(page, "meera", "/parent");
  await page.getByRole("button", { name: /Emergency SOS/ }).click();
  await page.getByRole("dialog", { name: "Emergency SOS" }).getByRole("button", { name: "Send now" }).click();
  const desk = await (await browser.newContext()).newPage(); await noTiles(desk); await as(desk, "admin", "/admin/alerts");
  await expect(desk.getByText("From their phone when they pressed")).toBeVisible({ timeout: 12_000 });
  await desk.getByLabel("How did it end?").fill("Test over"); await desk.getByRole("button", { name: "Close alert" }).click();
});

test("a helper saves where they set out from", async ({ page }) => {
  await noTiles(page); await as(page, "savio", "/companion/profile");
  await page.getByRole("button", { name: "Set it on the map" }).click();
  const box = page.getByRole("dialog", { name: "Where you set out from" });
  await box.getByRole("button", { name: "Put the pin in the middle" }).click(); await box.getByRole("button", { name: "Save the pin" }).click();
  await expect(page.getByText("Your rough starting place is saved.")).toBeVisible();
});
