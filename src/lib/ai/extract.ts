// Offline reading of a companion's notes. It lifts out only what is written down and never guesses a dose.
import type { MedSlot } from "@prisma/client";
import { istClock } from "../format";
import type { Debrief, ExtractedMed, ExtractedVitals } from "./debrief-types";
import { parseDate } from "./when";

const NOT_A_DRUG = new Set("increased reduced raised lowered changed decreased started stopped continue continued tablet tablets tab capsule cap syrup dose dosage morning evening night afternoon from take taken takes give given with after before about sugar pressure weight insulin-dose doctor medicine medicines new only now then also and the for daily twice once was were his her their same still said told prescribed added restart".split(" "));

export function detectLanguage(text: string) {
  if (/[\u0C80-\u0CFF]/.test(text)) return "Kannada";
  if (/[\u0C00-\u0C7F]/.test(text)) return "Telugu";
  if (/[\u0900-\u097F]/.test(text)) return "Hindi";
  const t = text.toLowerCase();
  const count = (r: RegExp) => (t.match(r) ?? []).length;
  const english = count(/\b(the|and|was|is|are|to|for|of|with|after|she|he|doctor|said|checked)\b/g);
  const other: [string, number][] = [
    ["Hindi", count(/\b(hai|hain|nahi|kiya|diya|liya|bataya|dawai|subah|shaam|raat|baad|aur|ke|ko|ka|ki)\b/g)],
    ["Konkani", count(/\b(doctoran|keli|kelo|tapasni|dukhta|tednaach|vokot|zata|asa|dilem|sangle)\b/g)],
    ["Kannada", count(/\b(maatre|beku|illa|heliddare|nodidaru|belige|raatri|mattu|koodi)\b/g)],
    ["Telugu", count(/\b(cheppadu|cheppaaru|mandulu|udayam|raatri|ledu|vachadu|kaani)\b/g)],
    ["Tulu", count(/\b(yenklu|mardu|ijji|pander|kandale|bayya)\b/g)],
  ];
  const top = other.sort((a, b) => b[1] - a[1])[0];
  return top[1] >= 2 && top[1] > english ? top[0] : "English";
}

const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

function slotsFrom(s: string): MedSlot[] {
  const pattern = s.match(/\b([01])\s*-\s*([01])\s*-\s*([01])\b/); // the usual 1-0-1 on Indian prescriptions
  if (pattern) return (["MORNING", "AFTERNOON", "EVENING"] as const).filter((_, i) => pattern[i + 1] === "1");
  const out: MedSlot[] = [];
  if (/morning|breakfast|subah|sakali|belig|udayam|सुबह|ಬೆಳಿಗ್ಗೆ|ఉదయం|\bbd\b|twice/i.test(s)) out.push("MORNING");
  if (/afternoon|lunch|dopahar|दोपहर|ಮಧ್ಯಾಹ್ನ|మధ్యాహ్నం/i.test(s)) out.push("AFTERNOON");
  if (/evening|night|dinner|bedtime|shaam|raat|रात|ರಾತ್ರಿ|రాత్రి|\bbd\b|twice/i.test(s)) out.push("EVENING");
  return out;
}

function changeFrom(s: string): ExtractedMed["change"] {
  if (/\bstop(ped)?\b|discontinu|band kar|no longer/i.test(s)) return "STOPPED";
  if (/increas|reduc|rais|lower|decreas|chang|badha|kam kar|from \d/i.test(s)) return "CHANGED";
  if (/\bnew\b|start|add(ed)?\b|prescribed|begin/i.test(s)) return "NEW";
  return "CONTINUED";
}

export function extractVitals(text: string): ExtractedVitals {
  const v: ExtractedVitals = {};
  const inRange = (n: number, lo: number, hi: number) => n >= lo && n <= hi;
  const bp = text.match(/\b(\d{2,3})\s*(?:\/|over|by)\s*(\d{2,3})\b/i);
  if (bp && inRange(+bp[1], 70, 250) && inRange(+bp[2], 35, 150) && +bp[1] > +bp[2]) [v.systolic, v.diastolic] = [+bp[1], +bp[2]];
  const sugar = text.match(/(?:sugar|glucose|\bfbs\b|\brbs\b|\bppbs\b|\bgrbs\b|शुगर|ಸಕ್ಕರೆ|షుగర్)[^\d.]{0,25}(\d{2,3})\b/i);
  if (sugar && inRange(+sugar[1], 30, 600)) v.bloodSugar = +sugar[1];
  const pulse = text.match(/(?:pulse|heart rate|\bhr\b)[^\d.]{0,15}(\d{2,3})\b/i);
  if (pulse && inRange(+pulse[1], 30, 220)) v.pulse = +pulse[1];
  return v;
}

export function extractMeds(text: string): ExtractedMed[] {
  const found = new Map<string, ExtractedMed>();
  const unit = "(mg|mcg|ml|g|iu|units?)";
  for (const s of text.split(/(?<=[a-z0-9)])[.;\n]+\s+|\n+/i)) {
    const add = (name: string, dosage: string, note?: string) => {
      const key = name.toLowerCase();
      if (NOT_A_DRUG.has(key) || found.has(key)) return;
      found.set(key, { name: cap(name.toLowerCase()), dosage, slots: slotsFrom(s), change: note ? "CHANGED" : changeFrom(s), note });
    };
    // "Telmisartan increased from 40 mg to 80 mg"
    for (const m of s.matchAll(new RegExp(`\\b([a-z][a-z-]{3,})\\b(?:\\s+[a-z]+){0,3}?\\s+(?:from\\s+)?(\\d+(?:\\.\\d+)?)\\s*${unit}?\\s+to\\s+(\\d+(?:\\.\\d+)?)\\s*${unit}\\b`, "gi")))
      if (!NOT_A_DRUG.has(m[1].toLowerCase())) add(m[1], `${m[4]} ${m[5].toLowerCase()}`, `Changed from ${m[2]} ${(m[3] ?? m[5]).toLowerCase()} to ${m[4]} ${m[5].toLowerCase()}`);
    // "Metformin 500 mg"
    for (const m of s.matchAll(new RegExp(`\\b([a-z][a-z-]{3,})\\s+(?:tablet\\s+|tab\\.?\\s+)?(\\d+(?:\\.\\d+)?)\\s*${unit}\\b`, "gi"))) add(m[1], `${m[2]} ${m[3].toLowerCase()}`);
    // "stop Aspirin"
    const stop = s.match(/\bstop(?:ped)?\s+(?:the\s+|taking\s+)?([A-Z][a-z]{3,})\b/);
    if (stop) add(stop[1], "Stopped");
  }
  return [...found.values()];
}

export function extractFollowUp(text: string, now = new Date()): string | null {
  const add = (days: number) => new Date(istClock(now).getTime() + days * 86400_000).toISOString().slice(0, 10);
  const words: Record<string, number> = { a: 1, one: 1, two: 2, three: 3, four: 4, six: 6 };
  const m = text.match(/(?:after|in|review|again|come back|follow.?up)\D{0,25}?\b(\d{1,2}|a|one|two|three|four|six)\s*(day|week|month)s?\b/i);
  if (m) return add((words[m[1].toLowerCase()] ?? Number(m[1])) * { day: 1, week: 7, month: 30 }[m[2].toLowerCase() as "day" | "week" | "month"]);
  const sentence = text.split(/[.\n]/).find((s) => /review|follow.?up|come back|next visit|next appointment/i.test(s));
  return sentence ? parseDate(sentence, now) : null;
}

export function redFlags(text: string, v: ExtractedVitals): string[] {
  const out: string[] = [];
  if (v.systolic && v.diastolic && (v.systolic >= 180 || v.diastolic >= 120)) out.push(`BP ${v.systolic}/${v.diastolic} is dangerously high. Call the doctor today, and 112 if there is chest pain, weakness or confusion.`);
  else if (v.systolic && v.diastolic && (v.systolic >= 140 || v.diastolic >= 90)) out.push(`BP ${v.systolic}/${v.diastolic} is on the high side. Ask the doctor what the target is.`);
  else if (v.systolic && v.systolic < 90) out.push(`BP ${v.systolic}/${v.diastolic} is low. Tell the doctor.`);
  if (v.bloodSugar && v.bloodSugar < 70) out.push(`Blood sugar ${v.bloodSugar} is low. Tell the doctor.`);
  if (v.bloodSugar && v.bloodSugar > 250) out.push(`Blood sugar ${v.bloodSugar} is very high. Tell the doctor.`);
  // A symptom counts only if its own sentence does not deny it ("no chest pain").
  const sentences = text.split(/[.;\n,]/).filter((s) => !/\b(no|not|denies|without|nil|nahi)\b/i.test(s)).join(". ");
  for (const [r, msg] of [
    [/chest pain/i, "Chest pain was mentioned."], [/dizz|giddi|chakkar/i, "Dizziness was mentioned."], [/breathless|short(ness)? of breath/i, "Breathlessness was mentioned."],
    [/swelling|swollen/i, "Swelling was mentioned."], [/\bfell\b|\bfall\b|had a fall/i, "A fall was mentioned."], [/confus|forgetful|disorient/i, "Confusion was mentioned."], [/urgent|immediately admit|admit(ted)?\b/i, "The notes mention something urgent."],
  ] as const) if (r.test(sentences)) out.push(msg);
  return out;
}

export function localDebrief(notes: string, ctx: { name: string; place: string }, now = new Date()): Debrief {
  const language = detectLanguage(notes);
  const vitals = extractVitals(notes);
  const medications = extractMeds(notes);
  const followUp = extractFollowUp(notes, now);
  const facts = [
    vitals.systolic && `Blood pressure was ${vitals.systolic}/${vitals.diastolic}.`,
    vitals.bloodSugar && `Blood sugar was ${vitals.bloodSugar}.`,
    ...medications.map((m) => m.change === "STOPPED" ? `${m.name} has been stopped.` : m.change === "NEW" ? `${m.name} ${m.dosage} is new.` : m.change === "CHANGED" ? `${m.name} is now ${m.dosage}${m.note ? ` (${m.note.charAt(0).toLowerCase()}${m.note.slice(1)})` : ""}.` : `${m.name} ${m.dosage} continues.`),
    followUp && `The next review is on ${new Date(followUp).toLocaleDateString("en-IN", { day: "numeric", month: "long", timeZone: "UTC" })}.`,
  ].filter(Boolean);
  const opening = `${ctx.name} had a visit at ${ctx.place}.`;
  const summary =
    language === "English" ? `${opening} ${notes.trim().replace(/\s+/g, " ").replace(/([^.!?])$/, "$1.")}`
      : `${opening} ${facts.join(" ")} (The notes are in ${language}. Please add the rest in English before sending.)`;
  return { summary_en: summary, language_detected: language, vitals, medications, red_flags: redFlags(notes, vitals), next_follow_up_date: followUp };
}
