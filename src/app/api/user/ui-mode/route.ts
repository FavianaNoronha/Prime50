import { z } from "zod";
import { body, route } from "@/lib/api";
import { getUser } from "@/lib/auth";
import { db } from "@/lib/db";

export const PATCH = route(async (req) => {
  const { mode } = await body(req, z.object({ mode: z.enum(["family", "senior"]) }));
  const user = await getUser(); // visitors on the landing page can switch too; it is just not saved
  if (user) await db.user.update({ where: { id: user.id }, data: { uiMode: mode === "senior" ? "SENIOR" : "FAMILY" } });
  return { mode, saved: !!user };
});
