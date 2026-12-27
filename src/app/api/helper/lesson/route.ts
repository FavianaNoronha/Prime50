import { z } from "zod";
import { body, rateLimit, requireUser, route } from "@/lib/api";
import { passLesson } from "@/lib/helper";

export const POST = route(async (req) => {
  const user = await requireUser("COMPANION");
  rateLimit(`lesson:${user.id}`, 30, 60_000);
  const d = await body(req, z.object({ lesson: z.string().max(40), answers: z.array(z.number().int().min(0).max(5)).max(10) }));
  await passLesson(user, d.lesson, d.answers);
});
