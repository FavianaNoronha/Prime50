// Uses a free online PostgreSQL, such as Supabase, from this computer. The address stays in .env.online, which never goes to GitHub.
//   npm run online:setup             makes the tables and closes them to outside readers
//   npm run online:setup -- --demo   also adds the demo families, for trying it out
//   npm run online:dev               opens the app on the online database
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { execFileSync, spawn } from "node:child_process";
import { createServer } from "node:net";
import { parseEnv } from "node:util";
import { LIVE, writeLiveSchema } from "./live-schema.mjs";
import { onlineUrl } from "./online-url.mjs";

const [task, ...flags] = process.argv.slice(2), port = Number(process.env.PORT ?? 3000);
const run = (args, env = {}, stdio = "inherit") => execFileSync("npx", args, { stdio, env: { ...process.env, ...env } });
const free = () => new Promise((ok) => { const s = createServer().once("error", () => ok(false)).once("listening", () => s.close(() => ok(true))).listen(port); });
const localClient = () => run(["prisma", "generate"], {}, "ignore");

try {
  if (!existsSync(".env.online")) {
    writeFileSync(".env.online", `# The online database. This file stays on this computer: never send it to anyone or put it on GitHub.\n# In Supabase press Connect, choose Session pooler, and copy the address. Leave [YOUR-PASSWORD] in it.\nONLINE_DATABASE_URL=""\nONLINE_DATABASE_PASSWORD=''\n# Optional: keeps uploaded papers in Supabase too. Project Settings, API Keys, the secret key.\nSUPABASE_SECRET_KEY=''\n`, { mode: 0o600 });
    throw new Error("Made the file .env.online. Fill in its two lines, then run this again.");
  }
  const e = parseEnv(readFileSync(".env.online", "utf8")), DATABASE_URL = onlineUrl(e.ONLINE_DATABASE_URL, e.ONLINE_DATABASE_PASSWORD);
  // The app has one database client at a time, so an app that is already open would lose its own.
  if ((task === "dev" || flags.includes("--demo")) && !(await free())) throw new Error(`Prime50 is already open on port ${port}. Close it first.`);
  writeLiveSchema();
  // With the project's secret key, uploads go to a private Supabase bucket instead of this computer.
  const ref = /^postgres\.(\w+)$/.exec(decodeURIComponent(new URL(DATABASE_URL).username))?.[1], secret = e.SUPABASE_SECRET_KEY;
  const files = ref && secret ? { SUPABASE_URL: `https://${ref}.supabase.co`, SUPABASE_SECRET_KEY: secret } : {};
  if (task === "setup") {
    run(["prisma", "migrate", "deploy", "--schema", LIVE], { DATABASE_URL });
    run(["prisma", "db", "execute", "--schema", LIVE, "--file", "prisma/live/lock.sql"], { DATABASE_URL }, ["ignore", "ignore", "inherit"]);
    if (files.SUPABASE_URL) {
      const r = await fetch(`${files.SUPABASE_URL}/storage/v1/bucket`, { method: "POST", headers: { apikey: secret, ...(secret.startsWith("eyJ") && { Authorization: `Bearer ${secret}` }), "Content-Type": "application/json" }, body: JSON.stringify({ id: "prime50-files", name: "prime50-files", public: false }) });
      const said = r.ok ? "" : await r.text();
      if (!r.ok && !/exist|duplicate/i.test(said)) throw new Error(`Supabase did not accept the secret key for files (${r.status}).`);
      console.log("The private file store is ready.");
    }
    if (flags.includes("--demo")) {
      try { run(["prisma", "generate", "--schema", LIVE], {}, "ignore"); run(["tsx", "prisma/seed.ts"], { DATABASE_URL }); } finally { localClient(); }
    }
    console.log("The online database is ready. Open the app on it with: npm run online:dev");
  } else if (task === "dev") {
    run(["prisma", "generate", "--schema", LIVE], {}, "ignore");
    const app = spawn("npx", ["next", "dev", "-p", String(port)], { stdio: "inherit", env: { ...process.env, DATABASE_URL, ...files } });
    for (const s of ["SIGINT", "SIGTERM"]) process.on(s, () => app.kill(s));
    await new Promise((done) => app.once("exit", done));
    localClient();
  } else throw new Error("Use npm run online:setup or npm run online:dev.");
} catch (err) {
  // A failed command has already said why. Its own message would repeat the command line.
  console.error(err.status == null ? err.message : "That did not work. The reason is above.");
  process.exitCode = 1;
}
