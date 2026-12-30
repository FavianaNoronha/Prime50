import { z } from "zod";
import { HttpError, bodyWithFiles, rateLimit, requireUser, route } from "@/lib/api";
import { assertParent } from "@/lib/access";
import { toEnglish } from "@/lib/ai/translate";
import { db } from "@/lib/db";
import { firstName } from "@/lib/format";
import { notifyFamily } from "@/lib/notifications";
import { saveUpload } from "@/lib/storage";
import { logVoice } from "@/lib/voice-log";
import { LANG_NAMES } from "@/lib/yaadein";
import { assertOn } from "@/lib/switches";

const schema = z.object({
  parentId: z.string(), promptText: z.string().trim().min(3).max(200), language: z.enum(LANG_NAMES),
  transcript: z.string().trim().max(6000).default(""), transcriptEn: z.string().trim().max(6000).optional(),
  seconds: z.number().min(0).max(900).default(0), avgPauseSec: z.number().min(0).max(30).default(0),
});

export const GET = route(async (req) => {
  const user = await requireUser("PAYER", "PARENT");
  const parent = await assertParent(user, new URL(req.url).searchParams.get("parentId") ?? "");
  return { postcards: await db.memoryPostcard.findMany({ where: { parentId: parent.id }, include: { replies: { orderBy: { createdAt: "asc" } } }, orderBy: { createdAt: "desc" } }) };
});

export const POST = route(async (req) => {
  const user = await requireUser("PAYER", "PARENT");
  rateLimit(`yaadein:${user.id}`, 10, 60_000);
  const { data: d, file } = await bodyWithFiles(req, schema);
  const parent = await assertParent(user, d.parentId);
  await assertOn("yaadein", parent.city);
  const audio = file("audio"), photo = file("photo");
  if (!audio && d.transcript.length < 3) throw new HttpError(400, "Please record or write your memory first.");
  const [audioUrl, photoUrl, en] = await Promise.all([
    audio ? saveUpload(audio, "audio") : null, photo ? saveUpload(photo, "image") : null, d.transcriptEn || toEnglish(d.transcript, d.language),
  ]);
  const log = await logVoice(parent, d, "YAADEIN");
  const postcard = await db.memoryPostcard.create({
    data: { parentId: parent.id, promptText: d.promptText, language: d.language, audioUrl, photoUrl, transcriptOriginal: d.transcript, transcriptEn: en, speechRateWpm: log?.speechRateWpm, avgPauseSec: log?.avgPauseSec },
  });
  await notifyFamily(parent, `${firstName(parent.fullName)} sent a new voice postcard: "${d.promptText}"`);
  return { postcard };
});
