// Every browser test, in six groups side by side. Each group has its own server and database, so they cannot disturb each other.
// The app is built once first. To run one file by itself: npx playwright test tests/e2e/sos.spec.ts --trace off
import { execSync, spawn } from "node:child_process";
import { readdirSync } from "node:fs";

const screens = "tests/e2e/extras.spec.ts", rest = readdirSync("tests/e2e").filter((f) => f.endsWith(".spec.ts") && !["extras.spec.ts", "pilot.spec.ts"].includes(f)).map((f) => `tests/e2e/${f}`);
const only = (who) => `every (${who}) screen`;
const groups = [[screens, "-g", only("admin|savio")], [screens, "-g", only("rohan|nithin")], [screens, "--grep-invert", only("admin|savio|rohan|nithin")], rest.filter((_, i) => i % 2), rest.filter((_, i) => !(i % 2)), ["tests/e2e/pilot.spec.ts"]];
execSync("npx next build", { stdio: ["ignore", "ignore", "inherit"], env: { ...process.env, NODE_ENV: "production", NEXT_DIST_DIR: ".next-test", NEXT_PUBLIC_DEMO_MODE: "true", NEXT_PUBLIC_GOOGLE_MAPS_KEY: "", APP_URL: "http://localhost:3200", JWT_SECRET: "test-only-secret-test-only-secret-1234", NEXT_TELEMETRY_DISABLED: "1" } });
const codes = await Promise.all(groups.map((args, i) => new Promise((done) => {
  const p = spawn("npx", ["playwright", "test", ...args, "--trace", "off", "--reporter", "line"], { env: { ...process.env, SKIP_BUILD: "1", E2E_PORT: String(3200 + i), ...(args[0].includes("pilot") && { FEATURES_DEFAULT: "off" }) }, stdio: ["ignore", "pipe", "inherit"] });
  let out = ""; p.stdout.on("data", (d) => { out += d; });
  p.on("exit", (code) => { console.log(`\nGroup ${i + 1}: ${out.replace(/\u001b\[[0-9;]*[A-Za-z]/g, "").split("\n").filter((l) => l.trim() && !/^\[\d+\/\d+\]/.test(l)).join("\n")}`); done(code ?? 1); });
})));
process.exit(codes.some(Boolean) ? 1 : 0);
