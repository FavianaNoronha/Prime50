import "server-only";
import { requirePage } from "./auth";
import { db } from "./db";

export async function companionContext() {
  const user = await requirePage("COMPANION");
  return { user, profile: await db.companionProfile.findUniqueOrThrow({ where: { userId: user.id } }) };
}
