// Voice Wellness: speaking pace against the member's own past, and nothing more.
// It never names or suggests an illness. Pure functions, so the rules can be unit tested.
const DAY = 86400_000;
export const BASELINE_DAYS = 90;
export const RECENT_DAYS = 14;
export const PAUSE_SHIFT_PCT = 15;

export interface VoiceSample { speechRateWpm: number; avgPauseSec: number; recordedAt: Date | string }
const mean = (n: number[]) => n.reduce((a, b) => a + b, 0) / n.length;
const at = (s: VoiceSample) => new Date(s.recordedAt).getTime();

/** Average pace over the 90 days that end at `until`. Null until there are at least three clips. */
export function baseline(samples: VoiceSample[], until: Date = new Date()) {
  const inside = samples.filter((s) => at(s) <= until.getTime() && at(s) > until.getTime() - BASELINE_DAYS * DAY);
  if (inside.length < 3) return null;
  return { clips: inside.length, speechRateWpm: mean(inside.map((s) => s.speechRateWpm)), avgPauseSec: mean(inside.map((s) => s.avgPauseSec)) };
}
export const deltaPct = (value: number, base: number) => (base ? Math.round(((value - base) / base) * 1000) / 10 : 0);

export interface Trend { state: "LEARNING" | "STEADY" | "SHIFT"; pausePct: number | null; ratePct: number | null; headline: string; advice: string }

/** Compares the last two weeks with the 90 days before them. One slow day is never enough to raise it. */
export function voiceTrend(samples: VoiceSample[]): Trend {
  const sorted = [...samples].sort((a, b) => at(a) - at(b));
  const learning: Trend = { state: "LEARNING", pausePct: null, ratePct: null, headline: "Still learning their usual pace", advice: "This needs a few clips over about a month before it can compare." };
  if (!sorted.length) return learning;
  const cut = at(sorted[sorted.length - 1]) - RECENT_DAYS * DAY;
  const recent = sorted.filter((s) => at(s) > cut);
  const base = baseline(sorted, new Date(cut));
  if (!base || recent.length < 3) return learning;
  const pausePct = deltaPct(mean(recent.map((s) => s.avgPauseSec)), base.avgPauseSec);
  const ratePct = deltaPct(mean(recent.map((s) => s.speechRateWpm)), base.speechRateWpm);
  const longer = recent.filter((s) => deltaPct(s.avgPauseSec, base.avgPauseSec) > PAUSE_SHIFT_PCT).length;
  const lasted = at(recent[recent.length - 1]) - at(recent[0]) >= 7 * DAY;
  if (pausePct > PAUSE_SHIFT_PCT && longer / recent.length >= 2 / 3 && lasted)
    return {
      state: "SHIFT", pausePct, ratePct, headline: `Pauses have been about ${Math.round(pausePct)}% longer for two weeks`,
      advice: "A cold, poor sleep, a new medicine or a noisy room can all do this. If it carries on, it is worth mentioning at the next doctor visit.",
    };
  return { state: "STEADY", pausePct, ratePct, headline: "Speaking at their usual pace", advice: "Nothing to do. This keeps comparing each new clip with their own past." };
}

/** Works out pace from what was said and how long it took. Null when the clip is too short to mean anything. */
export function measureSpeech(transcript: string, seconds: number, avgPauseSec: number) {
  const words = transcript.toLowerCase().split(/\s+/).map((w) => w.replace(/[^\p{L}\p{M}\p{N}']/gu, "")).filter(Boolean);
  if (words.length < 8 || seconds < 5) return null;
  const speechRateWpm = Math.round((words.length / seconds) * 60);
  if (speechRateWpm > 320) return null;
  return { speechRateWpm, avgPauseSec: Math.round(avgPauseSec * 100) / 100, lexicalScore: Math.round((new Set(words).size / words.length) * 100) / 100, sessionSec: Math.round(seconds) };
}
