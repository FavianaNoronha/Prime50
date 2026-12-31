// Starts a production build on its own port with its own fresh database: node tests/server.mjs <port> <name>
// Your demo database, uploads and .next folder are never touched. No outside service is contacted.
import { execSync, spawn } from "node:child_process";
import { rmSync } from "node:fs";
import path from "node:path";

const [port, name] = process.argv.slice(2);
const tmp = path.resolve("tests/.tmp", name);
rmSync(tmp, { recursive: true, force: true });
const env = {
  ...process.env, NODE_ENV: "production", NEXT_DIST_DIR: ".next-test", DATABASE_URL: process.env.TEST_DATABASE_URL ?? `file:${path.join(tmp, "test.db")}`, STORAGE_DIR: path.join(tmp, "storage"),
  TEAM_PASSWORD: "", JWT_SECRET: "test-only-secret-test-only-secret-1234", NEXT_PUBLIC_DEMO_MODE: "true", APP_URL: `http://localhost:${port}`, WEATHER: "off", NEXT_TELEMETRY_DISABLED: "1",
  ANTHROPIC_API_KEY: "", OPENAI_API_KEY: "", MSG91_AUTH_KEY: "", MSG91_TEMPLATE_ID: "", GOOGLE_CLIENT_ID: "", GOOGLE_CLIENT_SECRET: "", RAZORPAY_KEY_ID: "", RAZORPAY_KEY_SECRET: "", STRIPE_SECRET_KEY: "", NEXT_PUBLIC_GOOGLE_MAPS_KEY: "", GOOGLE_MAPS_SERVER_KEY: "",
  // Most tests cover every part of the app. The tests of the pilot set-up start a server with TEST_FEATURES=off, which is how the app really starts.
  FEATURES_DEFAULT: process.env.TEST_FEATURES ?? "on",
  TIMERS: "off", CRON_SECRET: "test-cron", FILE_KEY: "test-file-key", RAZORPAY_WEBHOOK_SECRET: "test-razorpay", STRIPE_WEBHOOK_SECRET: "test-stripe", SUPABASE_URL: "", SUPABASE_SECRET_KEY: "",
  WHATSAPP_TOKEN: "", WHATSAPP_PHONE_NUMBER_ID: "", WHATSAPP_APP_SECRET: "test-app-secret", WHATSAPP_VERIFY_TOKEN: "test-verify", WHATSAPP_NUMBER: "910000000000", OPS_WHATSAPP: "",
};
const run = (cmd) => execSync(cmd, { env, stdio: ["ignore", "ignore", "inherit"] });
run(`mkdir -p "${tmp}"`);
run(process.env.TEST_DATABASE_URL ? "npx prisma migrate deploy --schema prisma/live/schema.prisma" : "npx prisma db push --skip-generate");
run("npx tsx prisma/seed.ts");
if (!process.env.SKIP_BUILD) run("npx next build");
const server = spawn(process.execPath, ["node_modules/next/dist/bin/next", "start", "-p", port], { env, stdio: "inherit" });
for (const s of ["SIGTERM", "SIGINT"]) process.on(s, () => server.kill());
server.on("exit", (code) => process.exit(code ?? 0));
