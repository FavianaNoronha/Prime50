import { z } from "zod";
import { ServiceType } from "@prisma/client";
import { body, rateLimit, requireUser, route } from "@/lib/api";
import { fromIst } from "@/lib/format";
import { askFamily } from "@/lib/visit-requests";

const schema = z.object({ parentId: z.string(), serviceType: z.enum(ServiceType), date: z.iso.date(), time: z.string().regex(/^\d{2}:\d{2}$/), place: z.string().trim().min(3, "please say where").max(160), notes: z.string().trim().max(500).optional() });

export const POST = route(async (req) => {
  const user = await requireUser("PARENT");
  rateLimit(`ask:${user.id}`, 10, 60_000);
  const { date, time, ...d } = await body(req, schema);
  return { request: await askFamily(user, { ...d, scheduledAt: fromIst(date, time) }) };
});
