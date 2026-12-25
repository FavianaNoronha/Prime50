import { z } from "zod";
import { ServiceType } from "@prisma/client";
import { body, rateLimit, route, visitorKey } from "@/lib/api";
import { guideTurn } from "@/lib/ai/guide-server";

const text = (max: number) => z.string().trim().max(max);
const schema = z.object({
  message: text(600).min(1, "say or type something first"),
  history: z.array(z.object({ from: z.enum(["me", "guide"]), text: text(1200).min(1) })).max(10).default([]),
  lang: z.enum(["en-IN", "hi-IN", "kn-IN", "te-IN", "mr-IN"]).default("en-IN"),
  state: z.object({
    expecting: z.enum(["booking", "scam", "age"]).optional(),
    slots: z.object({ serviceType: z.enum(ServiceType).optional(), date: z.iso.date().optional(), time: z.string().regex(/^\d{2}:\d{2}$/).optional(), timeGuessed: z.boolean().optional(), place: text(160).optional(), notes: text(500).optional() }).optional(),
  }).default({}),
});

/** Open to everyone. It reads and writes nothing in the database: the conversation lives only in the visitor's browser. */
export const POST = route(async (req) => {
  const visitor = visitorKey(req);
  rateLimit(`guide:${visitor}`, 20, 60_000);
  return guideTurn(await body(req, schema), visitor);
});
