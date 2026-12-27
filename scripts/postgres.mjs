// Works with a real PostgreSQL that lives only while this runs.
//   npm run test:live                    checks the app on PostgreSQL, then starts it the way the live site does
//   npm run test:team                    starts the team test version the way Render does, and checks its password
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
    ANTHROPIC_API_KEY: "", OPENAI_API_KEY: "", MSG91_AUTH_KEY: "", GOOGLE_MAPS_SERVER_KEY: "", MSG91_TEMPLATE_ID: "", GOOGLE_CLIENT_ID: "", GOOGLE_CLIENT_SECRET: "", RAZORPAY_KEY_ID: "", RAZORPAY_KEY_SECRET: "", STRIPE_SECRET_KEY: "", RESEND_API_KEY: "", WHATSAPP_TOKEN: "", WHATSAPP_PHONE_NUMBER_ID: "", OPS_WHATSAPP: "", CRON_SECRET: "",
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
    const parent = await go("/api/parents", "POST", { fullName: "Live Parent", relation: "Mother", dob: "1956-03-02", city: "HYD_GACHIBOWLI", lat: 17.4462, lng: 78.3478, address: "1 Test Road", languages: "Tulu", emergencyContactName: "Live Test", emergencyContactPhone: "+91 90000 00000", emergencyConsentSigned: true });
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

/** The team's test version, built and started with the same two commands as in render.yaml. */
async function team(dir) {
  const env = { cwd: dir, NODE_ENV: "production", ONLINE_DATABASE_URL: `postgresql://test:[YOUR-PASSWORD]@localhost:${PORT}/live`, ONLINE_DATABASE_PASSWORD: "test", TEAM_PASSWORD: "mango-river-lamp", JWT_SECRET: "a".repeat(40), FILE_KEY: "b".repeat(40), RENDER_EXTERNAL_URL: "https://prime50-team.test", WEATHER: "off", TIMERS: "on", WHATSAPP_TOKEN: "must-not-be-used" };
  const is = (what, ok) => { console.log(`${ok ? "ok  " : "FAIL"} ${what}`); if (!ok) process.exitCode = 1; };
  const refuses = (more) => { try { run(process.execPath, ["scripts/team.mjs", "start", "-p", "3301"], { ...env, ...more }, "ignore"); return false; } catch { return true; } };
  is("it does not start without a long password", refuses({ TEAM_PASSWORD: "" }) && refuses({ TEAM_PASSWORD: "short" }));
  run(process.execPath, ["scripts/team.mjs", "build"], env, ["ignore", "ignore", "inherit"]);
  run("npx", ["tsx", "prisma/seed.ts"], { cwd: dir, DATABASE_URL: url("live"), JWT_SECRET: env.JWT_SECRET, FILE_KEY: env.FILE_KEY }, "ignore");
  const { cwd, ...rest } = env, server = spawn(process.execPath, ["--max-old-space-size=256", "scripts/team.mjs", "start"], { cwd, env: { ...process.env, ...rest, PORT: "3300" }, stdio: ["ignore", "ignore", "inherit"], detached: true });
  try {
    const at = "http://localhost:3300";
    for (let i = 0; ; i++) { if (await fetch(`${at}/api/health`).then((r) => r.ok, () => false)) break; if (i > 120) throw new Error("The team version did not start."); await new Promise((r) => setTimeout(r, 500)); }
    const jar = {};
    const go = async (p, init = {}) => {
      const r = await fetch(at + p, { redirect: "manual", ...init, headers: { ...init.headers, cookie: Object.entries(jar).map(([k, v]) => `${k}=${v}`).join("; ") } });
      for (const c of r.headers.getSetCookie()) { const [k, ...v] = c.split(";")[0].split("="); jar[k] = v.join("="); }
      return { status: r.status, to: r.headers.get("location"), robots: r.headers.get("x-robots-tag"), set: r.headers.getSetCookie(), text: await r.text() };
    };
    const json = (data) => ({ method: "POST", body: JSON.stringify(data), headers: { "Content-Type": "application/json" } });
    const form = (password, to) => ({ method: "POST", body: new URLSearchParams({ password, to }) });
    const demo = json({ email: "admin@demo.prime50.in" });
    const shut = await Promise.all(["/", "/login", "/admin", "/contact", "/_next/image?url=%2Ficon-512.png&w=640&q=75"].map((p) => go(p)));
    is("strangers only see the password page", shut.every((r) => r.status === 307 && r.to.startsWith("https://prime50-team.test/team?to=") && r.robots.includes("noindex")));
    is("strangers cannot become a demo person", (await go("/api/auth/demo-switch", demo)).status === 401);
    is("a pass-through header does not open it", (await go("/admin", { headers: { "x-middleware-subrequest": "src/middleware:src/middleware:src/middleware:src/middleware:src/middleware" } })).status === 307);
    const page = await go("/team?to=%2F%22%3E%3Cscript%3Ealert(1)%3C%2Fscript%3E");
    is("the password page is safe and says not to add real people", page.status === 200 && !page.text.includes("<script>alert") && /do not add real people/.test(page.text));
    is("a wrong password is refused", (await go("/team", form("mango", "/admin"))).status === 401);
    const away = await go("/team", form("mango-river-lamp", "//evil.example"));
    is("the right one opens it, over https only, and never sends people elsewhere", away.status === 303 && away.to === "/" && /HttpOnly.*Secure/.test(away.set.join()));
    is("then the whole team can look around as anyone", (await go("/")).status === 200 && (await go("/api/auth/demo-switch", demo)).status === 200 && (await go("/admin")).status === 200);
    await go("/api/auth/demo-switch", json({ email: "rohan@demo.prime50.in" }));
    is("a family's pages open", (await Promise.all(["/dashboard", "/dashboard/book", "/dashboard/plan"].map((p) => go(p)))).every((r) => r.status === 200));
    // The free plan has 512 MB. Only this copy of the app is counted.
    for (let i = 0; i < 6; i++) await Promise.all(["/dashboard", "/admin", "/admin/dispatch", "/parent", "/companion", "/"].map((p) => go(p, { headers: { "x-forwarded-for": "load" } })));
    const mb = Math.round(String(execFileSync("ps", ["-axo", "pgid,rss"])).split("\n").map((l) => l.trim().split(/\s+/)).filter(([g]) => Number(g) === server.pid).reduce((n, [, r]) => n + Number(r), 0) / 1024);
    is(`it fits the free plan's memory (${mb} MB)`, mb > 50 && mb < 450);
    delete jar.p50_team;
    is("someone signed in still needs the password", (await go("/dashboard")).status === 307);
    const guesses = []; for (let i = 0; i < 12; i++) guesses.push((await go("/team", form(`guess-${i}`, "/"))).status);
    is("guessing is slowed down", guesses.includes(429));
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
    if (task === "team") await team(dir);
    else {
      run("npx", ["prisma", "generate", "--schema", LIVE], { cwd: dir }, "ignore");
      run("npx", ["vitest", "run", "--project", "api"], { cwd: dir, TEST_DATABASE_URL: url("test") });
      await live(dir);
    }
  }
} catch (e) { console.error(e.message ?? e); process.exitCode = 1; } finally {
  await pg.stop().catch(() => {});
  rmSync(tmp, { recursive: true, force: true });
}
process.exit();
