import { z } from "zod";
import { body, rateLimit, route } from "@/lib/api";
import { db } from "@/lib/db";

const schema = z.object({
  kind: z.enum(["CORPORATE", "HOSPITAL"]),
  organisation: z.string().trim().min(2).max(120),
  contactName: z.string().trim().min(2).max(80),
  email: z.email(),
  message: z.string().trim().max(1000).optional(),
});

export const POST = route(async (req) => {
  rateLimit("partner-inquiry", 20, 60_000);
  await db.partnerInquiry.create({ data: await body(req, schema) });
  return { ok: true };
});
