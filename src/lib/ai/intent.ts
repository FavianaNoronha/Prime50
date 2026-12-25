// Pure text understanding for the offline assistant. No database, so it can be unit tested.
import type { ServiceType } from "@prisma/client";
import { REGIONS } from "../catalog";
import { parseDate, parseTime } from "./when";

export type Intent =
  | "emergency" | "scam" | "mark_taken" | "medicines" | "eligibility" | "companions" | "visits" | "vault" | "booking" | "chai" | "greeting" | "unknown";

const has = (t: string, r: RegExp) => r.test(t);

export function detectIntent(raw: string): Intent {
  const t = raw.toLowerCase();
  if (has(t, /chest pain|can'?t breathe|cannot breathe|breathless|unconscious|not responding|fainted|collapsed|heavy bleeding|\bstroke\b(?!.*(report|recover|last))|heart attack(?!.*(last|year|report))|\bsos\b|(i|he|she|mom|mum|dad|amma|appa).{0,12}(have |has )?fallen|fell down|^help( me)?[.! ]*$|\bemergency\b(?!.*(contact|doc|card|visit|consent|support))|bachao|madad karo|बचाओ|ಸಹಾಯ ಮಾಡಿ/)) return "emergency";
  if (has(t, /scam|fraud|suspicious|fake call|is (this|it) (real|genuine|true)|digital arrest|\bcbi\b|seized|kyc.{0,20}(expir|block|suspend|update)|lottery|\botp\b|(got|received) (a |an )?(strange |weird |odd )?(call|message|sms|whatsapp)/)
    && !has(t, /\b(book|visit|set ?up)\b/)) return "scam";
  if (has(t, /(eligib|qualif)|can .{0,25}\bjoin\b|\b(is|am|turned|turning) \d{2}\b.*(join|member)/)) return "eligibility";
  if (has(t, /\b(took|taken|had|finished|kha li|le li|tagonde|vesukunna)\b/) && has(t, /medicine|tablet|pill|dose|dawai|davai|morning|evening|afternoon|\b(mg)\b/) && !has(t, /\?|^(did|has|have|what|which)\b/)) return "mark_taken";
  // Questions about the past or the record go to the vault, even if they mention a medicine or a doctor.
  if (has(t, /^(what|when|why|which|who|how|did|does|is|was|show|tell|any)\b/) && has(t, /\b(change|changed|say|said|last|report|prescri|allerg|blood group|bp|blood pressure|sugar|follow.?up|insurance|policy|condition|diagnos|dr\.?|doctor'?s?)\b/)
    && !has(t, /\b(book|available|free)\b/)) return "vault";
  if (has(t, /(companion|caregiver|nurse|someone).{0,40}(available|free|speak)|who (is|can|are).{0,30}(available|free|come|speaks?)/) && !has(t, /\bbook\b/)) return "companions";
  if (has(t, /(next|upcoming|my) (visit|booking|appointment)s?|when is (the|my) (visit|appointment)|who is coming|is .* coming/) && !has(t, /\b(book|schedule|need)\b/)) return "visits";
  if (has(t, /\b(book|schedule|arrange|send (some|a )|need (someone|somebody|a|an|help)|want (someone|a|to go)|take (me|him|her|my|mom|mum|dad|mother|father|amma|appa|papa)|accompany|pick ?up|appointment|doctor ke paas|doctor ko dikhana|jaana hai)\b/)) return "booking";
  if (has(t, /\b(having|had|drinking|finished|time for|enjoying) (my |our |a |the )?(morning |cup of )?(chai|tea|coffee|kaapi|filter coffee)\b|chai (pi|ho gay|le) |chai check.?in|\ball good (this morning|today)\b/) && !has(t, /medicine|tablet|pill/)) return "chai";
  if (has(t, /medicine|tablet|pill|dawai|davai|dawa\b|aushadh|maatre|mandulu|refill|दवा|ಔಷಧ|మందు/)) return "medicines";
  if (has(t, /report|prescription|summary|allerg|blood group|\bbp\b|sugar|insurance|policy/)) return "vault";
  if (has(t, /^(hi|hello|hey|namaste|namaskar|good (morning|afternoon|evening)|dev boro)\b/)) return "greeting";
  return "unknown";
}

export function detectService(raw: string): ServiceType | null {
  const t = raw.toLowerCase();
  if (/physio|home nurse|nursing|injection|dressing|wound/.test(t)) return "HOME_NURSING_PHYSIO";
  if (/attendant|live.?in|full.?time care|caretaker/.test(t)) return "HOME_ATTENDANT";
  if (/admit|admission|emergency support|hospitali[sz]/.test(t)) return "EMERGENCY_SUPPORT";
  if (/blood (test|sample|collection)|lab test|diagnostic|\btests?\b|thyroid panel|pharmacy|refill|buy.*medicine|medicine.*(buy|pick)/.test(t)) return "DIAGNOSTICS_PHARMACY";
  if (/\bupi\b|phone setup|spam|digital safety|net banking/.test(t)) return "CYBER_SCAM_SHIELD";
  if (/bank|kyc|jeevan|life certificate|pension|bill|airport|repair|plumber|electrician|post office|passport/.test(t)) return "LIFE_ADMIN_ERRAND";
  if (/temple|church|mosque|wedding|function|walk\b|coffee|outing|relative/.test(t)) return "SOCIAL_MOBILITY";
  if (/doctor|\bdr\b|hospital|clinic|opd|check.?up|appointment|consult|scan|x-?ray|kmc|manipal|kims|aig\b|apollo|muller|ortho|cardio|dentist|eye/.test(t)) return "OPD_ESCORT";
  return null;
}

/** Where a service happens when nobody says otherwise. */
export const DEFAULT_PLACE: Partial<Record<ServiceType, string>> = { DIAGNOSTICS_PHARMACY: "Home", CYBER_SCAM_SHIELD: "Home", HOME_ATTENDANT: "Home", HOME_NURSING_PHYSIO: "Home" };

const ALIASES: [RegExp, string][] = [
  [/manipal hospital,? goa|manipal goa/i, "Manipal Hospital Goa"],
  [/kasturba|manipal hospital,? (udupi|manipal)/i, "Kasturba Hospital, Manipal"],
  [/\bkmc\b/i, "KMC Hospital Attavar"],
  [/(father|fr\.?) mull?er/i, "Father Muller Medical College Hospital"],
  [/\baig\b/i, "AIG Hospitals Gachibowli"],
  [/\bapollo\b/i, "Apollo Hospitals Jubilee Hills"],
  [/\bkims\b/i, "KIMS Secunderabad"],
  [/\bvictor\b/i, "Victor Hospital, Margao"],
  [/\bgmc\b|goa medical/i, "Goa Medical College, Bambolim"],
];

export function detectPlace(raw: string, region?: keyof typeof REGIONS): string | null {
  for (const [r, name] of ALIASES) if (r.test(raw)) return name;
  if (/\bmanipal\b/i.test(raw)) return region === "goa" ? "Manipal Hospital Goa" : "Kasturba Hospital, Manipal";
  if (/\bat home\b|\bhome (visit|collection|sample)\b/i.test(raw)) return "Home";
  const m = raw.match(/\b(?:to|at)\s+(?:the\s+)?([a-z][\w.'& ]{2,60}?)(?=\s+(?:tomorrow|today|on|at|by|next|this|in|for|with|she|he|and|day after)\b|[,.;!?]|$)/i);
  const place = m?.[1].trim();
  if (!place || /^(a |my |see |go|meet |the )|^(doctor|hospital|clinic|home|me|him|her|noon|night|be|get|book|visit|buy|pay|do|help|take|come|mom|mum|dad)\b/i.test(place)) return null;
  return place[0].toUpperCase() + place.slice(1);
}

export function detectNeeds(raw: string): string | undefined {
  const t = raw.toLowerCase();
  const out: string[] = [];
  if (/wheel ?chair/.test(t)) out.push("Needs a wheelchair");
  if (/walker|walking stick/.test(t)) out.push("Uses a walker or stick");
  if (/fasting|empty stomach/.test(t)) out.push("Fasting");
  if (/hearing|hard of hearing/.test(t)) out.push("Hard of hearing: please speak clearly");
  if (/oxygen/.test(t)) out.push("On oxygen");
  const speaks = t.match(/speaks? (konkani|tulu|kannada|telugu|hindi|marathi|urdu|english)/);
  if (speaks) out.push(`Prefers ${speaks[1][0].toUpperCase()}${speaks[1].slice(1)}`);
  const dr = raw.match(/\bdr\.?\s+([A-Z][a-z]+)/i);
  if (dr) out.push(`Seeing Dr. ${dr[1][0].toUpperCase()}${dr[1].slice(1)}`);
  return out.length ? out.join(". ") : undefined;
}

export interface Slots {
  serviceType?: ServiceType;
  date?: string;
  time?: string;
  timeGuessed?: boolean;
  place?: string;
  notes?: string;
  parentId?: string;
}
export function readSlots(text: string, prev: Slots, region?: keyof typeof REGIONS, now = new Date()): Slots {
  const time = parseTime(text);
  const needs = detectNeeds(text);
  return {
    ...prev,
    serviceType: prev.serviceType ?? detectService(text) ?? undefined,
    date: parseDate(text, now) ?? prev.date,
    time: time?.time ?? prev.time,
    timeGuessed: time ? time.guessed : prev.timeGuessed,
    place: detectPlace(text, region) ?? prev.place,
    notes: [prev.notes, needs].filter(Boolean).join(". ") || undefined,
  };
}

export const isYes = (t: string) => /^\s*(yes|yeah|yep|ya|ok(ay)?|confirm(ed)?|sure|go ahead|correct|book it|please do|haan?|han ji|howdu|avunu|sari|voi|हाँ|हां|ಹೌದು|అవును)(?![\p{L}\p{M}])[\s.,!]*(please|book it|confirm|go ahead|send help|ji)?[\s.!]*$/iu.test(t);
export const isNo = (t: string) => /^\s*(no|nope|cancel|don'?t|stop|not now|nahi|nahin|beda|vaddu|naka|नहीं|ಬೇಡ|వద్దు)(?![\p{L}\p{M}])[^?]{0,30}$/iu.test(t);
