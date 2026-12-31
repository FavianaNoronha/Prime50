// First-run setup: creates .env, the SQLite database and the demo data if they are missing, and brings an older database up to date.
import { copyFileSync, existsSync, readFileSync, writeFileSync } from "node:fs";
import { randomBytes } from "node:crypto";
import { execSync } from "node:child_process";

const secret = () => randomBytes(32).toString("hex");
if (!existsSync(".env")) {
  writeFileSync(".env", readFileSync(".env.example", "utf8").replace('JWT_SECRET=""', `JWT_SECRET="${secret()}"`).replace('FILE_KEY=""', `FILE_KEY="${secret()}"`));
  console.log("Created .env with new secrets");
} else if (!/^FILE_KEY=/m.test(readFileSync(".env", "utf8"))) {
  // Files saved until now used the login secret as their key, so it is copied and they stay readable.
  const env = readFileSync(".env", "utf8"), old = /^JWT_SECRET="?([^"\n]*)"?/m.exec(env)?.[1];
  writeFileSync(".env", `${env.trimEnd()}\n\n# Encrypts stored documents. Never change or lose it, or the files cannot be opened.\nFILE_KEY="${old || secret()}"\n`);
}

// The online database uses a different client. If that window was closed suddenly, the local one is put back here.
const client = "node_modules/.prisma/client/schema.prisma";
if (existsSync(client) && readFileSync(client, "utf8").includes('provider = "postgresql"')) execSync("npx prisma generate", { stdio: "ignore" });

const url = process.env.DATABASE_URL ?? /^DATABASE_URL="?([^"\n]*)"?/m.exec(readFileSync(".env", "utf8"))?.[1] ?? "";
if (url.startsWith("file:")) {
  const raw = url.slice(5), file = raw.startsWith("/") ? raw : `prisma/${raw.replace(/^\.\//, "")}`;
  if (!existsSync(file)) {
    console.log("Creating the local database and demo data");
    execSync("npx prisma db push", { stdio: "inherit" });
    execSync("npx tsx prisma/seed.ts", { stdio: "inherit" });
  } else {
    const { PrismaClient } = await import("@prisma/client");
    const db = new PrismaClient({ datasourceUrl: url });
    const columns = async (t) => (await db.$queryRawUnsafe(`PRAGMA table_info("${t}")`)).map((c) => c.name);
    const older = !(await columns("EmergencyVaultDoc")).includes("inEmergency");
    if (older) {
      copyFileSync(file, `${file}.before-update`);
      // City names changed. Every table that has a city is moved to the new names.
      const names = { GOA_PANJIM: "NORTH_GOA_PANJIM_PORVORIM", GOA_MARGAO: "SOUTH_GOA_MARGAO", GOA_MAPUSA: "NORTH_GOA_MAPUSA", MANGALORE: "MNG_CENTRAL", HYDERABAD_WEST: "HYD_GACHIBOWLI", HYDERABAD_CENTRAL: "HYD_SECUNDERABAD" };
      for (const { name } of await db.$queryRawUnsafe(`SELECT name FROM sqlite_master WHERE type='table' AND name NOT LIKE 'sqlite_%'`))
        if ((await columns(name)).includes("city")) for (const [from, to] of Object.entries(names)) await db.$executeRawUnsafe(`UPDATE "${name}" SET city = ? WHERE city = ?`, to, from);
    }
    // New columns that must be different for everyone are added here first. They start empty, so there is nothing to lose, and Prisma does not have to ask.
    let copied = older;
    for (const [table, column] of [["Booking", "slotKey"], ["User", "phoneLogin"], ["User", "googleId"], ["Payout", "advanceKey"]]) {
      const has = await columns(table);
      if (!has.length || has.includes(column)) continue; // a table that is not there yet is made below, complete
      if (!copied) { copyFileSync(file, `${file}.${new Date().toISOString().slice(0, 10)}.before-update`); copied = true; }
      await db.$executeRawUnsafe(`ALTER TABLE "${table}" ADD COLUMN "${column}" TEXT`);
      await db.$executeRawUnsafe(`CREATE UNIQUE INDEX "${table}_${column}_key" ON "${table}"("${column}")`);
    }
    // Adds any new tables and columns after an update. Prisma stops rather than drop data, so nothing is lost.
    try {
      // The one-time change turns whole visits into halves (2 to 2.0), which Prisma asks to have confirmed. The copy above is the safety net.
      execSync(`npx prisma db push --skip-generate${older ? " --accept-data-loss" : ""}`, { stdio: "pipe", env: { ...process.env, DATABASE_URL: url } });
      if (older) {
        await db.$executeRawUnsafe(`UPDATE "EmergencyVaultDoc" SET "inEmergency" = 1 WHERE "docType" IN ('INSURANCE','HOSPITAL_LIST','CONSENT')`);
        console.log(`Database updated. The copy from before is ${file}.before-update`);
      }
    } catch (e) {
      console.warn("The local database could not be updated by itself. Run: npx prisma db push\n", String(e.stderr ?? e).slice(0, 600));
    }
    await db.$disconnect();
  }
}
