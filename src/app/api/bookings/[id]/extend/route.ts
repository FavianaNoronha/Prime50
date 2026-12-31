import { z } from "zod";
import { body, requireUser, route } from "@/lib/api";
import { answerOvertime, requestOvertime } from "@/lib/bookings";

/** A companion asks for another half hour. The family answers with { approve }. */
export const POST = route(async (req, { id }) => {
  const user = await requireUser("COMPANION", "PAYER", "PARENT", "ADMIN");
  if (user.role === "COMPANION") return requestOvertime(user, id);
  const { approve } = await body(req, z.object({ approve: z.boolean() }));
  return answerOvertime(user, id, approve);
});
