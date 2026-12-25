import { z } from "zod";
import { HttpError, body, requireUser, route } from "@/lib/api";
import { assertParent } from "@/lib/access";
import { db } from "@/lib/db";
import { logVoice } from "@/lib/voice-log";
import { voiceTrend } from "@/lib/wellness";

export const GET = route(async (req) => {
  const user = await requireUser("PAYER", "PARENT");
  const parent = await assertParent(user, new URL(req.url).searchParams.get("parentId") ?? "");
  const logs = await db.voiceWellnessLog.findMany({ where: { parentId: parent.id }, orderBy: { recordedAt: "asc" } });
  return { optIn: parent.voiceWellnessOptIn, logs, trend: voiceTrend(logs) };
});

/** Pace from the voice helper. Only the member's own voice counts, and only after they opted in. */
export const POST = route(async (req) => {
  const user = await requireUser("PAYER", "PARENT");
  const d = await body(req, z.object({ parentId: z.string(), transcript: z.string().max(6000), seconds: z.number().min(0).max(900), avgPauseSec: z.number().min(0).max(30) }));
  const parent = await assertParent(user, d.parentId);
  if (user.role !== "PARENT" && parent.relation !== "Self") throw new HttpError(403, "Only the member's own voice is measured.");
  return { logged: !!(await logVoice(parent, d, "HELPER")) };
});
