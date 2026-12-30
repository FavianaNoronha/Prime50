import { z } from "zod";
import { body, rateLimit, requireUser, route } from "@/lib/api";
import { agentTurn } from "@/lib/ai/agent";
import { assertParent } from "@/lib/access";
import { assertOn } from "@/lib/switches";

const schema = z
  .object({
    conversationId: z.string().optional(),
    parentId: z.string(),
    message: z.string().trim().max(4000).optional(),
    action: z.enum(["confirm", "cancel"]).optional(),
  })
  .refine((d) => d.message || d.action, { message: "say or type something first" });

export const POST = route(async (req) => {
  const user = await requireUser("PAYER", "PARENT");
  rateLimit(`agent:${user.id}`, 30, 60_000);
  const input = await body(req, schema);
  await assertOn("assistant", (await assertParent(user, input.parentId)).city);
  return agentTurn(user, input);
});
