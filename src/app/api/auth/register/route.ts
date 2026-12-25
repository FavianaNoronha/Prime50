import { body, rateLimit, route } from "@/lib/api";
import { startSession } from "@/lib/auth";
import { createPayer, payerSchema } from "@/lib/join";

export const POST = route(async (req) => {
  const d = await body(req, payerSchema);
  rateLimit("register", 30, 60_000);
  await startSession(await createPayer(d));
  return { home: "/dashboard/members/new" };
});
