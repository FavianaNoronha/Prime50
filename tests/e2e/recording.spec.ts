import { expect } from "@playwright/test";
import { as, test } from "./helpers";

test("a voice postcard can be recorded, sent and played by the family", async ({ page }) => {
  // A generated tone stands in for the microphone, so the test never asks this computer for the real one.
  await page.addInitScript(() => {
    navigator.mediaDevices.getUserMedia = async () => {
      const ctx = new AudioContext(), tone = ctx.createOscillator(), out = ctx.createMediaStreamDestination();
      tone.connect(out);
      tone.start();
      return out.stream;
    };
  });
  await as(page, "meera", "/parent#yaadein");
  await page.getByRole("button", { name: "Konkani" }).click();
  await page.getByRole("button", { name: "Record my memory" }).click();
  await page.waitForTimeout(2500);
  await page.getByRole("button", { name: "Stop recording" }).click();
  await page.getByRole("button", { name: "Send to my family" }).click();
  await expect(page.getByText("Your postcard has been sent")).toBeVisible();
  await as(page, "rohan", "/dashboard/yaadein");
  const audio = page.getByLabel("Meera's voice").first();
  await expect(audio).toBeVisible();
  expect(await audio.evaluate(async (a: HTMLAudioElement) => { a.muted = true; await a.play(); return a.error; })).toBeNull();
});
