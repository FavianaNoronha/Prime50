import { z } from "zod";
import { body, requireUser, route } from "@/lib/api";
import { assertParent } from "@/lib/access";
import { checkInChai, todaysChai } from "@/lib/chai";

export const GET = route(async (req) => {
  const user = await requireUser("PAYER", "PARENT", "ADMIN");
  const parent = await assertParent(user, new URL(req.url).searchParams.get("parentId") ?? "");
  return { checkIn: await todaysChai(parent.id) };
});

/** Safe to repeat: a second tap, or a tap saved while offline, updates the same row. */
export const POST = route(async (req) => {
  const user = await requireUser("PAYER", "PARENT");
  const d = await body(req, z.object({ parentId: z.string(), moodNote: z.string().trim().max(200).optional() }));
  const { row, repeated } = await checkInChai(user, await assertParent(user, d.parentId), d.moodNote);
  return { checkIn: row, repeated };
});
