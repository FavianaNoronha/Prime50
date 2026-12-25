// First-run setup: creates .env, the SQLite database and the demo data if they are missing.
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { randomBytes } from "node:crypto";
import { execSync } from "node:child_process";

if (!existsSync(".env")) {
  const env = readFileSync(".env.example", "utf8").replace(
    'JWT_SECRET=""',
    `JWT_SECRET="${randomBytes(32).toString("hex")}"`,
  );
  writeFileSync(".env", env);
  console.log("Created .env with a new JWT_SECRET");
}

if (!existsSync("prisma/dev.db") && /^DATABASE_URL="file:/m.test(readFileSync(".env", "utf8"))) {
  console.log("Creating the local database and demo data");
  execSync("npx prisma db push", { stdio: "inherit" });
  execSync("npx tsx prisma/seed.ts", { stdio: "inherit" });
} else if (/^DATABASE_URL="file:/m.test(readFileSync(".env", "utf8"))) {
  // Adds any new tables and columns after an update. Prisma stops rather than drop data, so nothing is lost.
  try {
    execSync("npx prisma db push --skip-generate", { stdio: "pipe" });
  } catch {
    console.warn("The local database could not be updated by itself. Run: npx prisma db push");
  }
}
