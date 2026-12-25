// Weekly memory prompts and languages. Safe for the browser.
import { istDate } from "./format";

export const PROMPTS = [
  "Tell us about the monsoons when you were small.",
  "What did your mother cook on festival mornings?",
  "Which film song takes you back, and to where?",
  "Tell us about your first job and your first salary.",
  "Who was your best friend at school?",
  "How did you two meet?",
  "What was the first long train journey you remember?",
  "Tell us about the house you grew up in.",
  "What did a rupee buy when you were ten?",
  "Which teacher do you still think about?",
  "What did you do on the day your first child was born?",
  "Tell us a joke your father used to tell.",
];
/** The same question for everyone, all week, changing on Monday. */
export const promptFor = (now = new Date()) => {
  const days = Math.floor(new Date(`${istDate(now)}T00:00:00Z`).getTime() / 86400_000);
  return PROMPTS[Math.floor((days + 3) / 7) % PROMPTS.length];
};

/** `speech` is empty where no browser can write the language down. The voice itself is always kept. */
export const YAADEIN_LANGS = [
  { name: "English", label: "English", speech: "en-IN" }, { name: "Hindi", label: "हिन्दी", speech: "hi-IN" }, { name: "Kannada", label: "ಕನ್ನಡ", speech: "kn-IN" },
  { name: "Telugu", label: "తెలుగు", speech: "te-IN" }, { name: "Konkani", label: "कोंकणी", speech: "" }, { name: "Tulu", label: "ತುಳು", speech: "" },
] as const;
export const LANG_NAMES = YAADEIN_LANGS.map((l) => l.name) as [string, ...string[]];
