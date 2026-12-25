import { body, requireUser, route } from "@/lib/api";
import { parentsFor } from "@/lib/access";
import { createMember, memberSchema } from "@/lib/join";

export const GET = route(async () => ({ parents: await parentsFor(await requireUser("PAYER", "PARENT", "ADMIN")) }));

export const POST = route(async (req) => {
  const user = await requireUser("PAYER");
  return { parent: await createMember(user, await body(req, memberSchema)) };
});
