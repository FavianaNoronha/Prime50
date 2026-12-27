import { body, rateLimit, requireUser, route } from "@/lib/api";
import { dueText } from "@/lib/case-rules";
import { caseSchema, openCase } from "@/lib/cases";

export const POST = route(async (req) => {
  const user = await requireUser("PAYER", "PARENT", "COMPANION");
  rateLimit(`case:${user.id}`, 10, 10 * 60_000);
  const c = await openCase(user, await body(req, caseSchema));
  return { id: c.id, number: c.number, owner: c.owner?.name ?? null, dueAt: c.dueAt, message: `Your number is ${c.number}. ${c.owner ? `${c.owner.name} will answer` : "Our desk will answer"} by ${dueText(c.dueAt)}.` };
});
