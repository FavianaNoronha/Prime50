import { defineConfig } from "@playwright/test";

// Uses the Chrome already on this computer. Set PW_CHANNEL="" after "npx playwright install chromium" to use Playwright's own.
// scripts/e2e.mjs runs several of these side by side, each with its own port and its own fresh database.
const port = process.env.E2E_PORT ?? "3200";
export default defineConfig({
  testDir: "tests/e2e",
  outputDir: `test-results/${port}`,
  workers: 1, // the journeys share one set of demo families
  timeout: 60_000,
  use: { baseURL: `http://localhost:${port}`, channel: process.env.PW_CHANNEL ?? "chrome", locale: "en-IN", timezoneId: "Asia/Kolkata" },
  webServer: { command: `node tests/server.mjs ${port} e2e${port}`, url: `http://localhost:${port}/login`, timeout: 200_000, reuseExistingServer: false, gracefulShutdown: { signal: "SIGTERM", timeout: 3000 } },
});
