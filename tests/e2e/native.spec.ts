// Runs the pages with Capacitor's real Android bridge script and a stand-in for the phone behind it.
import { readFileSync } from "node:fs";
import { expect, test, type Page } from "@playwright/test";
import { as } from "./helpers";

const BRIDGE = readFileSync("node_modules/@capacitor/android/capacitor/src/main/assets/native-bridge.js", "utf8");
type Call = { pluginId: string; methodName: string; options: Record<string, unknown> };
const calls = (page: Page, plugin: string, method: string) => page.evaluate(([p, m]) => (window as unknown as { calls: Call[] }).calls.filter((c) => c.pluginId === p && c.methodName === m), [plugin, method]);

async function phone(page: Page) {
  await page.addInitScript(() => {
    const w = window as unknown as Record<string, unknown> & { calls: Call[]; Capacitor: Record<string, unknown> & { fromNative(r: object): void } };
    w.calls = [];
    const plugin = (name: string, methods: string[]) => ({ name, methods: methods.map((m) => ({ name: m, rtype: "promise" })) });
    w.Capacitor = { PluginHeaders: [plugin("LocalNotifications", ["requestPermissions", "schedule", "cancel"]), plugin("TextToSpeech", ["speak", "stop"]), plugin("Browser", ["open"])] } as never;
    w.androidBridge = { postMessage(text: string) {
      const c = JSON.parse(text);
      w.calls.push(c);
      setTimeout(() => w.Capacitor.fromNative({ callbackId: c.callbackId, pluginId: c.pluginId, methodName: c.methodName, success: true, data: c.methodName === "requestPermissions" ? { display: "granted" } : {} }));
    } };
  });
  await page.addInitScript(BRIDGE);
}

test("in the phone app, reminders, reading aloud and papers use the phone", async ({ page }) => {
  await phone(page);
  await as(page, "meera", "/parent#medicines");
  await page.getByRole("switch", { name: /Remind me on this phone/ }).check();
  await expect.poll(async () => (await calls(page, "LocalNotifications", "schedule")).length).toBe(1);
  const [{ options }] = await calls(page, "LocalNotifications", "schedule");
  expect(JSON.stringify(options)).toContain("Time for your morning medicines.");
  expect(JSON.stringify(options)).not.toMatch(/Telmisartan|Metformin/);
  await page.goto("/parent");
  await page.getByRole("button", { name: /Play|Listen/ }).first().click();
  await expect.poll(async () => (await calls(page, "TextToSpeech", "speak")).length).toBe(1);
  await page.request.post(`/api/parents/${await page.evaluate(async () => (await (await fetch("/api/parents")).json()).parents?.[0]?.id ?? "")}/vault`, { multipart: { docType: "OTHER", title: "Phone paper", file: { name: "a.pdf", mimeType: "application/pdf", buffer: Buffer.from("%PDF-1.4 a") } } }).then((r) => expect(r.ok(), "upload").toBe(true));
  await page.goto("/dashboard/documents");
  await page.locator("a[href^='/api/files/']").first().click();
  await expect.poll(async () => (await calls(page, "Browser", "open")).length).toBe(1);
  const url = String((await calls(page, "Browser", "open"))[0].options.url);
  // The phone's viewer is not signed in, so the link must work by itself.
  expect((await fetch(url)).status).toBe(200);
});

test("the website does not show phone-only controls", async ({ page }) => {
  await as(page, "meera", "/parent#medicines");
  await expect(page.getByRole("heading", { name: /Today.s medicines/ }).first()).toBeVisible();
  await expect(page.getByText("Remind me on this phone")).toHaveCount(0);
});
