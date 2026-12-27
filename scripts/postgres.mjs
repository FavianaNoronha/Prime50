// Works with a real PostgreSQL that lives only while this runs.
//   npm run test:live                    checks the app on PostgreSQL, then starts it the way the live site does
//   npm run live:migration -- <name>     writes the next database change after prisma/schema.prisma was edited
import { execFileSync, spawn } from "node:child_process";
import { cpSync, existsSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import EmbeddedPostgres from "embedded-postgres";
import { codeFor, stepAt } from "../src/lib/totp.ts";
import { LIVE, writeLiveSchema } from "./live-schema.mjs";

const [task, name] = process.argv.slice(2), PORT = 54329, root = process.cwd();
const tmp = mkdtempSync(path.join(tmpdir(), "prime50-pg-"));
const pg = new EmbeddedPostgres({ databaseDir: path.join(tmp, "data"), user: "test", password: "test", port: PORT, persistent: false, onLog() {}, onError() {} });
const url = (d) => `postgresql://test:test@localhost:${PORT}/${d}`;
const run = (cmd, args, { cwd = root, ...env } = {}, stdio = "inherit") => execFileSync(cmd, args, { cwd, stdio, env: { ...process.env, ...env } });

async function live(dir) {
  // The settings a live site has, with test secrets and nothing outside connected.
  const env = {
    cwd: dir, NODE_ENV: "production", DATABASE_URL: url("live"), STORAGE_DIR: path.join(tmp, "files"), JWT_SECRET: "a".repeat(40), FILE_KEY: "b".repeat(40), NEXT_PUBLIC_DEMO_MODE: "false", APP_URL: "https://prime50.test", WEATHER: "off", TIMERS: "on", NEXT_TELEMETRY_DISABLED: "1",
    ANTHROPIC_API_KEY: "", OPENAI_API_KEY: "", RAZORPAY_KEY_ID: "", RAZORPAY_KEY_SECRET: "", STRIPE_SECRET_KEY: "", RESEND_API_KEY: "", WHATSAPP_TOKEN: "", WHATSAPP_PHONE_NUMBER_ID: "", OPS_WHATSAPP: "", CRON_SECRET: "",
  };
  run("npm", ["run", "build:live"], env, ["ignore", "ignore", "inherit"]);
  let refused = false;
  try { run(process.execPath, ["scripts/check-live.mjs"], { ...env, NEXT_PUBLIC_DEMO_MODE: "true" }, "ignore"); } catch { refused = true; }
  if (!refused) throw new Error("check-live let demo mode through.");
  const { cwd, ...rest } = env, server = spawn("npm", ["run", "start:live", "--", "-p", "3300"], { cwd, env: { ...process.env, ...rest }, stdio: ["ignore", "ignore", "inherit"], detached: true });
  try {
    const at = "http://localhost:3300";
    for (let i = 0; ; i++) { if (await fetch(at).then((r) => r.ok, () => false)) break; if (i > 120) throw new Error("The live build did not start."); await new Promise((r) => setTimeout(r, 500)); }
    let cookie = "";
    const go = async (p, method = "GET", data) => {
      const r = await fetch(at + p, { method, redirect: "manual", headers: { cookie, ...(data && { "Content-Type": "application/json" }) }, body: data && JSON.stringify(data) });
      const set = r.headers.getSetCookie(); if (set.length) cookie = set.map((c) => c.split(";")[0]).join("; ");
      return { status: r.status, text: await r.text(), set };
    };
    const is = (what, ok) => { console.log(`${ok ? "ok  " : "FAIL"} ${what}`); if (!ok) process.exitCode = 1; };
    const sql = pg.getPgClient("live"); await sql.connect();
    const { rows } = await sql.query("SELECT count(*)::int AS n, count(*) FILTER (WHERE NOT relrowsecurity)::int AS open FROM pg_class WHERE relnamespace = 'public'::regnamespace AND relkind = 'r'");
    await sql.end();
    is("every table is closed to outside readers", rows[0].n > 30 && rows[0].open === 0);
    const home = await go("/");
    is("no demo bar or demo notes", !/Demo: view as|demonstration/.test(home.text));
    is("no signing in as someone else", (await go("/api/auth/demo-switch", "POST", { email: "admin@demo.prime50.in" })).status === 404);
    is("the practice WhatsApp chat is off", (await go("/api/whatsapp/simulate", "POST", {})).status === 404);
    is("the timer address needs its password", (await go("/api/cron/chai-check", "POST")).status >= 401);
    const joined = await go("/api/auth/register", "POST", { name: "Live Test", email: "live@example.com", password: "a-long-password", payerSegment: "INTER_STATE" });
    is("signing up works, with a secure cookie", joined.status === 200 && joined.set.some((c) => /p50_session=.*HttpOnly/i.test(c) && /Secure/i.test(c)));
    const parent = await go("/api/parents", "POST", { fullName: "Live Parent", relation: "Mother", dob: "1956-03-02", city: "UDUPI", address: "1 Test Road", languages: "Tulu", emergencyContactName: "Live Test", emergencyContactPhone: "+91 90000 00000", emergencyConsentSigned: true });
    const parentId = JSON.parse(parent.text).id ?? JSON.parse(parent.text).parent?.id;
    is("a member can be added", parent.status === 200 && !!parentId);
    is("nobody gets a pretend payment", (await go("/api/payments/checkout", "POST", { kind: "plan", planTier: "COMPLETE" })).status === 503);
    is("booking works without online payment", (await go("/dashboard/book")).text.includes("Book a visit"));
    const sos = await go("/api/sos", "POST", { parentId });
    is("SOS says when nobody was phoned", sos.status === 200 && JSON.parse(sos.text).reached === false);
    const made = String(run("npm", ["run", "-s", "live:admin", "--", "boss@example.com", "Boss"], env, "pipe")), token = /token=(\S+)/.exec(made)?.[1];
    cookie = "";
    is("the first admin chooses a password from the link", (await go("/api/auth/reset", "POST", { token, password: "another-long-password" })).status === 200);
    is("a password alone does not open the desk", (await go("/admin")).status === 307 && (await go("/api/admin/companions")).status === 401);
    const secret = /data-key="([A-Z2-7]{32})"/.exec((await go("/login/code")).text)?.[1];
    is("the desk opens after the code from the phone", (await go("/api/auth/code", "POST", { code: codeFor(secret, stepAt(Date.now())) })).status === 200 && (await go("/admin")).status === 200);
    is("an admin cannot fake the time", (await go("/api/cron/chai-check?at=11:45", "POST")).status === 400);
    is("the account can be deleted", (cookie = "", await go("/api/auth/login", "POST", { email: "live@example.com", password: "a-long-password" })).status === 200 && (await go("/api/account", "DELETE", { password: "a-long-password" })).status === 200);
  } finally { process.kill(-server.pid, "SIGTERM"); }
}

try {
  await pg.initialise(); await pg.start();
  for (const d of ["changes", "test", "live"]) await pg.createDatabase(d);
  writeLiveSchema();
  const prisma = (args, db, stdio) => run("npx", ["prisma", ...args], { DATABASE_URL: url(db) }, stdio);
  if (existsSync("prisma/live/migrations")) prisma(["migrate", "deploy", "--schema", LIVE], "changes", "ignore");
  const diff = String(prisma(["migrate", "diff", "--from-url", url("changes"), "--to-schema-datamodel", LIVE, "--script"], "changes", "pipe"));
  const same = /^\s*(-- This is an empty migration\.\s*)?$/.test(diff);
  if (task === "migration") {
    if (same) console.log("Nothing has changed.");
    else {
      if (!/^[a-z0-9_]+$/.test(name ?? "")) throw new Error("Give the change a short name, such as add_photos.");
      const dir = `prisma/live/migrations/${new Date().toISOString().replace(/\D/g, "").slice(0, 14)}_${name}`;
      mkdirSync(dir, { recursive: true });
      writeFileSync(`${dir}/migration.sql`, diff);
      writeFileSync("prisma/live/migrations/migration_lock.toml", 'provider = "postgresql"\n');
      console.log(`Wrote ${dir}/migration.sql. Please read it before it goes live, above all any line that says DROP.`);
    }
  } else {
    if (!same) throw new Error("prisma/schema.prisma has changed. Run: npm run live:migration -- <name>");
    // A copy, because the PostgreSQL version of Prisma would replace the one your local app is using.
    const dir = path.join(tmp, "app");
    mkdirSync(dir);
    for (const f of String(run("git", ["ls-files", "-co", "--exclude-standard"], {}, "pipe")).split("\n").filter((f) => f && existsSync(f) && !/^(android|ios)\//.test(f))) cpSync(f, path.join(dir, f));
    cpSync(LIVE, path.join(dir, LIVE));
    run("cp", [process.platform === "darwin" ? "-cR" : "-R", "node_modules", dir]);
    run("npx", ["prisma", "generate", "--schema", LIVE], { cwd: dir }, "ignore");
    run("npx", ["vitest", "run", "--project", "api"], { cwd: dir, TEST_DATABASE_URL: url("test") });
    await live(dir);
  }
} catch (e) { console.error(e.message ?? e); process.exitCode = 1; } finally {
  await pg.stop().catch(() => {});
  rmSync(tmp, { recursive: true, force: true });
}
process.exit();
