import { body, rateLimit, requireUser, route } from "@/lib/api";
import { bankSchema, setBank } from "@/lib/helper";

export const PUT = route(async (req) => {
  const user = await requireUser("COMPANION");
  rateLimit(`bank:${user.id}`, 6, 10 * 60_000);
  await setBank(user, await body(req, bankSchema));
});
