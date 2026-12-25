import { defineConfig } from "@playwright/test";

// Uses the Chrome already on this computer. Set PW_CHANNEL="" after "npx playwright install chromium" to use Playwright's own.
export default defineConfig({
  testDir: "tests/e2e",
  workers: 1, // the journeys share one set of demo families
  timeout: 60_000,
  use: { baseURL: "http://localhost:3200", channel: process.env.PW_CHANNEL ?? "chrome", locale: "en-IN", timezoneId: "Asia/Kolkata" },
  webServer: { command: "node tests/server.mjs 3200 e2e", url: "http://localhost:3200/login", timeout: 200_000, reuseExistingServer: false, gracefulShutdown: { signal: "SIGTERM", timeout: 3000 } },
});
