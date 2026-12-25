import { z } from "zod";
import { body, requireUser, route } from "@/lib/api";
import { rescheduleBooking } from "@/lib/dispatch-engine";
import { fromIst } from "@/lib/format";

const schema = z.object({ date: z.iso.date("please choose a date"), time: z.string().regex(/^\d{2}:\d{2}$/, "please choose a time"), anyCompanion: z.boolean().optional() });

export const POST = route(async (req, { id }) => {
  const user = await requireUser("PAYER", "PARENT", "ADMIN");
  const d = await body(req, schema);
  return rescheduleBooking(user, id, fromIst(d.date, d.time), d.anyCompanion);
});
