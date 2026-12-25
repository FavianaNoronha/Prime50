import { z } from "zod";
import { assertParent } from "@/lib/access";
import { body, rateLimit, requireUser, route } from "@/lib/api";
import { sendCareMessage } from "@/lib/care-chat";

export const POST = route(async (req) => {
  const user = await requireUser("PAYER", "PARENT", "ADMIN");
  rateLimit(`care:${user.id}`, 30, 60_000);
  const { parentId, text } = await body(req, z.object({ parentId: z.string(), text: z.string().trim().min(1, "please write something").max(2000) }));
  await sendCareMessage(user, await assertParent(user, parentId), text);
  return { ok: true };
});
