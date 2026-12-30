import "server-only";
import type { ParentProfile } from "@prisma/client";
import { db } from "./db";
import { BASELINE_DAYS, baseline, deltaPct, measureSpeech } from "./wellness";
import { isOn } from "./switches";

/** Keeps the speaking pace of one clip, and only for members who opted in. */
export async function logVoice(parent: ParentProfile, clip: { transcript: string; seconds: number; avgPauseSec: number }, source: "YAADEIN" | "HELPER") {
  if (!parent.voiceWellnessOptIn || !(await isOn("voice_wellness", parent.city))) return null;
  const m = measureSpeech(clip.transcript, clip.seconds, clip.avgPauseSec);
  if (!m) return null;
  const past = await db.voiceWellnessLog.findMany({ where: { parentId: parent.id, recordedAt: { gt: new Date(Date.now() - BASELINE_DAYS * 86400_000) } } });
  const base = baseline(past);
  return db.voiceWellnessLog.create({ data: { parentId: parent.id, ...m, source, baselineDeltaPct: base ? deltaPct(m.avgPauseSec, base.avgPauseSec) : null } });
}
