// Rule-based scam triage. It runs with or without an AI key, because a scam check
// must work offline, answer instantly and never be talked out of its verdict by the message itself.
import type { RiskLevel } from "@prisma/client";

interface Rule {
  test: RegExp;
  weight: number;
  why: string;
}
const RULES: Rule[] = [
  { test: /digital(ly)?\s*arrest|under arrest|arrest(ed)? warrant|you will be arrested|be arrested|गिरफ्तार|ಬಂಧನ|అరెస్ట్/i, weight: 6, why: "It threatens arrest. No Indian police force, CBI or court arrests anyone by phone or video call." },
  { test: /\b(cbi|ncb|narcotics|enforcement directorate|\bed\b officer|customs|trai|crime branch|cyber cell|supreme court|police)\b/i, weight: 3, why: "It claims to be police or a government office. Real officers send a written notice or come in person." },
  { test: /(parcel|courier|fedex|package|shipment).{0,60}(seized|drug|illegal|held|customs|blocked)|(seized|illegal).{0,60}(parcel|courier|package)/i, weight: 4, why: "The seized parcel story is a well-known opening for this scam." },
  { test: /aadh?aar.{0,60}(seized|misus|block|link|suspend|illegal|parcel)/i, weight: 3, why: "Aadhaar cannot be seized, and it is not connected to parcels." },
  { test: /skype|(join|stay on|start).{0,20}video call/i, weight: 3, why: "It moves you to a video call, where scammers keep people frightened for hours." },
  { test: /(don'?t|do not|never) (tell|inform|disconnect|cut)|keep (this|it) (secret|confidential)/i, weight: 4, why: "It asks you to keep it secret. Honest callers do not." },
  { test: /kyc.{0,50}(expir|updat|suspend|block|pending|complete)|(account|sim|card|upi|number).{0,40}(will be |has been |is )?(block|suspend|deactivat|disconnect|frozen)/i, weight: 4, why: "It says your account or SIM will be blocked. Banks do not fix KYC through a link or a call." },
  { test: /\botp\b|\bcvv\b|\bpin\b|password/i, weight: 4, why: "It mentions an OTP, PIN or password. No bank or company ever needs yours." },
  { test: /any\s?desk|team\s?viewer|quick\s?support|screen\s?shar|\.apk\b|install (this|the) app/i, weight: 5, why: "It wants an app that lets a stranger control your phone." },
  { test: /electricity.{0,60}(disconnect|cut|tonight)|(disconnect|cut).{0,40}(electricity|power)/i, weight: 5, why: "Electricity boards do not cut power the same night by text message." },
  { test: /lottery|kbc|lucky draw|prize|you (have )?won|crore winner/i, weight: 4, why: "You cannot win a draw you did not enter." },
  { test: /(double|guaranteed|daily) (your )?(money|returns?|profit|income)|work from home.{0,40}(earn|₹|rs)|trading (group|tips)/i, weight: 4, why: "It promises easy money." },
  { test: /(son|daughter|grandson|nephew|child).{0,50}(accident|arrest|hospital|police|trouble)/i, weight: 3, why: "It uses fear about a family member. Hang up and call that person yourself." },
  { test: /(send|transfer|pay|deposit|refund).{0,40}(₹|rs\.?|rupees|money|amount|\d{4,}|fee|fine|charge)/i, weight: 2, why: "It asks for money." },
  { test: /bit\.ly|tinyurl|t\.me\/|wa\.me\/|https?:\/\/(?!(?:[\w-]+\.)*(?:gov\.in|nic\.in|sbi\.co\.in|onlinesbi\.sbi|hdfcbank\.com|icicibank\.com)(?:[/\s]|$))\S+/i, weight: 2, why: "It contains a link. Open your bank's own app instead of tapping links in messages." },
  { test: /immediate(ly)?|urgent|within \d+ (hour|minute)|right now|last warning|final notice/i, weight: 1, why: "It rushes you, so you have no time to ask someone." },
];

export interface ScamVerdict {
  level: RiskLevel;
  headline: string;
  reasons: string[];
  advice: string;
}

export function analyzeScam(text: string, callerNumber?: string): ScamVerdict {
  const hits = RULES.filter((r) => r.test.test(text));
  let score = hits.reduce((n, r) => n + r.weight, 0);
  const reasons = [...hits].sort((a, b) => b.weight - a.weight).map((r) => r.why);
  const number = (callerNumber ?? text.match(/\+?\d[\d\s-]{8,}/)?.[0] ?? "").replace(/[^\d+]/g, "");
  if (/^\+(?!91)\d/.test(number)) {
    score += 2;
    reasons.push("The number is from outside India.");
  }
  const level: RiskLevel = score >= 6 ? "HIGH" : score >= 2 ? "MEDIUM" : "LOW";
  return {
    level,
    reasons: reasons.slice(0, 4),
    headline: level === "HIGH" ? "This looks like a scam" : level === "MEDIUM" ? "Be careful with this one" : "We found no common scam signs",
    advice:
      level === "HIGH" ? "Hang up. Do not pay, do not share any code, and do not call back. If money has already gone, call 1930 straight away."
        : level === "MEDIUM" ? "Do not reply or pay yet. Our team will look at it and call you back."
        : "That does not prove it is genuine. Never share an OTP or PIN, and ask us or your family if anything feels wrong.",
  };
}
export const verdictText = (v: ScamVerdict) => [v.headline + ".", ...v.reasons, v.advice].join(" ");
