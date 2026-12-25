// The live site runs on PostgreSQL. This writes prisma/live/schema.prisma from prisma/schema.prisma, so there is only one to edit.
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { pathToFileURL } from "node:url";

export const LIVE = "prisma/live/schema.prisma";
export function writeLiveSchema() {
  const from = readFileSync("prisma/schema.prisma", "utf8"), to = from.replace('provider = "sqlite"', 'provider = "postgresql"');
  if (to === from) throw new Error("prisma/schema.prisma no longer says sqlite, so the live version cannot be made.");
  mkdirSync("prisma/live", { recursive: true });
  writeFileSync(LIVE, `// Made by scripts/live-schema.mjs. Edit prisma/schema.prisma instead.\n${to}`);
}
if (import.meta.url === pathToFileURL(process.argv[1]).href) writeLiveSchema();
