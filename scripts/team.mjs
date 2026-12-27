// The team's test version online: sample families, one shared password, nothing connected. Render runs both.
//   node scripts/team.mjs build     brings the database up to date and builds the app
//   node scripts/team.mjs start     starts it
import { execFileSync } from "node:child_process";
import { createRequire } from "node:module";
import { LIVE, writeLiveSchema } from "./live-schema.mjs";
import { onlineUrl, pasted } from "./online-url.mjs";

const [task, ...rest] = process.argv.slice(2), e = process.env;
try {
  // Every problem is listed at once, so nobody has to deploy again for each one.
  const wrong = [];
  // Demo mode lets anyone be anyone, so without the password it must never be on a public address.
  if ((e.TEAM_PASSWORD ?? "").trim().length < 12) wrong.push("TEAM_PASSWORD must have at least 12 characters.");
  if ((e.JWT_SECRET ?? "").length < 32) wrong.push("JWT_SECRET is missing or shorter than 32 letters.");
  let DATABASE_URL = "";
  try { DATABASE_URL = onlineUrl(pasted("ONLINE_DATABASE_URL", e.ONLINE_DATABASE_URL), pasted("ONLINE_DATABASE_PASSWORD", e.ONLINE_DATABASE_PASSWORD)); } catch (err) { wrong.push(err.message); }
  if (wrong.length) throw new Error(`Please correct these under Environment, then deploy again:\n${wrong.map((w) => `- ${w}`).join("\n")}`);
  const env = {
    ...e, DATABASE_URL, NEXT_PUBLIC_DEMO_MODE: "true", APP_URL: e.APP_URL || e.RENDER_EXTERNAL_URL || "", NEXT_TELEMETRY_DISABLED: "1",
    // Sample families must never cause a real message, charge or AI bill, whatever else was set on the host.
    WHATSAPP_TOKEN: "", WHATSAPP_PHONE_NUMBER_ID: "", OPS_WHATSAPP: "", RESEND_API_KEY: "", ANTHROPIC_API_KEY: "", OPENAI_API_KEY: "", MSG91_AUTH_KEY: "", MSG91_TEMPLATE_ID: "", GOOGLE_CLIENT_ID: "", GOOGLE_CLIENT_SECRET: "", RAZORPAY_KEY_ID: "", RAZORPAY_KEY_SECRET: "", STRIPE_SECRET_KEY: "", NEXT_PUBLIC_GOOGLE_MAPS_KEY: "", GOOGLE_MAPS_SERVER_KEY: "",
  };
  const run = (...args) => execFileSync("npx", args, { stdio: "inherit", env });
  if (task === "build") {
    writeLiveSchema();
    run("prisma", "migrate", "deploy", "--schema", LIVE);
    run("prisma", "db", "execute", "--schema", LIVE, "--file", "prisma/live/lock.sql");
    run("prisma", "generate", "--schema", LIVE);
    run("next", "build");
  } else if (task === "start") {
    // Next runs inside this same process, because the free plan has room for only one.
    Object.assign(process.env, env);
    process.argv = [process.argv[0], "next", "start", ...rest];
    createRequire(import.meta.url)("next/dist/bin/next");
  } else throw new Error("Use build or start.");
} catch (err) {
  console.error(err.status == null ? err.message : "That did not work. The reason is above.");
  process.exitCode = 1;
}
