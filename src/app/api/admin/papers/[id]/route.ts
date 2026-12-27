import { z } from "zod";
import { body, route } from "@/lib/api";
import { checkPaper } from "@/lib/helper";
import { requireStaff } from "@/lib/staff";

export const PATCH = route(async (req, { id }) => {
  const staff = await requireStaff("HELPERS"), d = await body(req, z.object({ ok: z.boolean(), note: z.string().trim().max(300).optional() }));
  await checkPaper(staff, id, d.ok, d.note);
});
