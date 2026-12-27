import { createHash } from "node:crypto";
import { z } from "zod";
import { HttpError, body, rateLimit, route } from "@/lib/api";
import { endTrip, googleReady, googleReal } from "@/lib/google";
import { arrive } from "@/lib/google-arrive";

/** Stands in for Google in demo mode, with invented addresses only, so nobody can use it to open a real account. */
export const POST = route(async (req) => {
  if (googleReal() || !googleReady()) throw new HttpError(404, "Not found.");
  rateLimit("google-demo", 60, 60_000);
  const { name } = await body(req, z.object({ name: z.string().trim().min(2, "please enter a name").max(80) }));
  const trip = await endTrip();
  if (!trip) throw new HttpError(400, "That took too long. Please start again from the sign-in page.");
  const id = createHash("sha256").update(name.toLowerCase()).digest("hex").slice(0, 12);
  return { home: await arrive({ googleId: `demo-${id}`, email: `${id}@google-demo.invalid`, name }, trip) };
});
