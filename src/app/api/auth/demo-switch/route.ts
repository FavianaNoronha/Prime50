import { z } from "zod";
import { HttpError, body, route } from "@/lib/api";
import { homeFor, startSession } from "@/lib/auth";
import { DEMO_MODE } from "@/lib/catalog";
import { db } from "@/lib/db";

// Passwordless login for seeded people only, and only while NEXT_PUBLIC_DEMO_MODE is "true".
export const POST = route(async (req) => {
  if (!DEMO_MODE) throw new HttpError(404, "Not found.");
  const { email } = await body(req, z.object({ email: z.string() }));
  const user = email.endsWith("@demo.prime50.in") ? await db.user.findUnique({ where: { email } }) : null;
  if (!user) throw new HttpError(404, "That demo person is missing. Run npm run db:reset.");
  await startSession(user);
  return { home: homeFor(user.role) };
});
