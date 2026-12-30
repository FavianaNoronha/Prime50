// The guide for people who have just arrived. Pure text and rules: no account, no database, nothing saved.
import type { ServiceType } from "@prisma/client";
import { visitTimeProblem } from "../booking-rules";
import { BRAND, CITIES, CITY_KEYS, CYBER_HELPLINE, LANGUAGES, MIN_AGE, NATIONAL_EMERGENCY, PLANS, SERVICES, pointsOf, service, type ServiceDef } from "../catalog";
import { fmtDateTime, fromIst, money } from "../format";
import { DEFAULT_PLACE, detectIntent, detectPlace, detectService, isNo, isYes, readSlots, type Slots } from "./intent";
import { analyzeScam } from "./scam";
import { parseDate, parseTime } from "./when";
import { FEATURE_KEYS, offered, type Switches } from "../features";
import type { Ride } from "../rides";

export type GuideLang = "en-IN" | "hi-IN" | "kn-IN" | "te-IN" | "mr-IN";
export interface GuideState { expecting?: "booking" | "scam" | "age"; slots?: Slots }
export interface Visit { serviceType: ServiceType; date: string; time: string; place: string; notes?: string; ride?: Ride }
export interface GuideReply {
  text: string;
  /** The language of the text, so it is read out in the right voice. */
  lang?: GuideLang;
  /** Tappable suggestions. */
  ideas?: string[];
  visit?: Visit;
  /** Opens the short form for the visit already on screen. */
  open?: boolean;
  links?: { href: string; label: string }[];
  state: GuideState;
}

const ALL_ON = Object.fromEntries(FEATURE_KEYS.map((k) => [k, true])) as Switches;
const visitInr = service("OPD_ESCORT").inr;
/** The spoken introduction. A native speaker should check the four translations before launch. */
export const WELCOME: Record<GuideLang, string> = {
  "en-IN": `${BRAND} is a club for people who are ${MIN_AGE} or older. We are open in Hyderabad, and Mangalore and North Goa are next. We send a trained and police-verified companion who goes with you to the doctor, waits in the queue, takes notes and brings you home. We also help with medicines, bank errands and outings. Your family gets updates during the visit, and a clear report the same day. One doctor visit costs ${visitInr} rupees, and you do not need a monthly plan. To book, or to ask me anything, tap Ask a question.`,
  "hi-IN": `${BRAND} पचास साल और उससे ज़्यादा उम्र के लोगों का क्लब है। हम अभी हैदराबाद में काम करते हैं। इसके बाद मंगलौर और उत्तर गोवा में शुरू करेंगे। हमारा प्रशिक्षित और पुलिस से जाँचा हुआ साथी आपके साथ डॉक्टर के पास जाता है, लाइन में लगता है, डॉक्टर की बातें लिखता है और आपको घर छोड़ता है। हम दवाइयाँ लाने, बैंक के काम और बाहर घूमने में भी मदद करते हैं। आपके परिवार को उसी दिन पूरी जानकारी मिल जाती है। डॉक्टर के पास एक बार जाने का खर्च ${visitInr} रुपये है। हर महीने का प्लान लेना ज़रूरी नहीं है।`,
  "kn-IN": `${BRAND} ಐವತ್ತು ವರ್ಷ ಮತ್ತು ಅದಕ್ಕಿಂತ ಹೆಚ್ಚು ವಯಸ್ಸಿನವರ ಕ್ಲಬ್. ನಾವು ಈಗ ಹೈದರಾಬಾದ್‌ನಲ್ಲಿ ಕೆಲಸ ಮಾಡುತ್ತೇವೆ. ಮುಂದೆ ಮಂಗಳೂರು ಮತ್ತು ಉತ್ತರ ಗೋವಾದಲ್ಲಿ ಶುರು ಮಾಡುತ್ತೇವೆ. ತರಬೇತಿ ಪಡೆದ, ಪೊಲೀಸ್ ಪರಿಶೀಲನೆ ಆದ ಸಹಾಯಕರು ನಿಮ್ಮ ಜೊತೆ ಡಾಕ್ಟರ್ ಬಳಿ ಬರುತ್ತಾರೆ, ಸಾಲಿನಲ್ಲಿ ಕಾಯುತ್ತಾರೆ, ಡಾಕ್ಟರ್ ಹೇಳಿದ್ದನ್ನು ಬರೆದುಕೊಳ್ಳುತ್ತಾರೆ ಮತ್ತು ನಿಮ್ಮನ್ನು ಮನೆಗೆ ತಲುಪಿಸುತ್ತಾರೆ. ಔಷಧಿ ತರಲು, ಬ್ಯಾಂಕ್ ಕೆಲಸಕ್ಕೆ ಮತ್ತು ಹೊರಗೆ ಹೋಗಲೂ ಸಹಾಯ ಮಾಡುತ್ತೇವೆ. ನಿಮ್ಮ ಕುಟುಂಬಕ್ಕೆ ಅದೇ ದಿನ ಪೂರ್ತಿ ಮಾಹಿತಿ ಸಿಗುತ್ತದೆ. ಒಂದು ಬಾರಿ ಡಾಕ್ಟರ್ ಭೇಟಿಗೆ ${visitInr} ರೂಪಾಯಿ. ತಿಂಗಳ ಪ್ಲಾನ್ ಬೇಕಾಗಿಲ್ಲ.`,
  "te-IN": `${BRAND} యాభై ఏళ్లు, అంతకంటే ఎక్కువ వయసు ఉన్నవారి కోసం ఒక క్లబ్. మేము ఇప్పుడు హైదరాబాద్‌లో పని చేస్తున్నాము. తర్వాత మంగళూరు, ఉత్తర గోవాలో మొదలుపెడతాము. శిక్షణ పొందిన, పోలీసు తనిఖీ పూర్తయిన సహాయకులు మీతో డాక్టర్ దగ్గరికి వస్తారు, క్యూలో నిలబడతారు, డాక్టర్ చెప్పింది రాసుకుంటారు, మిమ్మల్ని ఇంటికి చేరుస్తారు. మందులు తేవడం, బ్యాంకు పనులు, బయటికి వెళ్లడం విషయంలో కూడా సహాయం చేస్తాము. మీ కుటుంబానికి అదే రోజు పూర్తి సమాచారం అందుతుంది. ఒకసారి డాక్టర్ దగ్గరికి వెళ్లడానికి ${visitInr} రూపాయలు. నెలవారీ ప్లాన్ అవసరం లేదు.`,
  "mr-IN": `${BRAND} हा पन्नास वर्षे आणि त्याहून अधिक वयाच्या लोकांचा क्लब आहे. आम्ही सध्या हैदराबादमध्ये काम करतो. पुढे मंगळूर आणि उत्तर गोव्यात सुरू करणार आहोत. प्रशिक्षित आणि पोलीस पडताळणी झालेला सोबती तुमच्यासोबत डॉक्टरांकडे येतो, रांगेत थांबतो, डॉक्टरांचे म्हणणे लिहून घेतो आणि तुम्हाला घरी सोडतो. औषधे आणणे, बँकेची कामे आणि बाहेर जाणे यासाठीही आम्ही मदत करतो. तुमच्या कुटुंबाला त्याच दिवशी पूर्ण माहिती मिळते. डॉक्टरांकडे एकदा जाण्याचा खर्च ${visitInr} रुपये आहे. मासिक प्लॅन घेणे गरजेचे नाही.`,
};

export const START_IDEAS = ["What is this website about?", "What does it cost?", "Is it safe?", "Book a doctor visit"];
const priceOf = (t: ServiceType) => { const s = service(t); return s.quote ? `It starts with a free assessment. After that: ${s.quote}` : `It costs ${money(s.inr, "INR")}, or ${money(s.usd, "USD")} if you pay from abroad`; };
const byName = (text: string) => SERVICES.find((s) => text.trim().toLowerCase() === s.name.toLowerCase())?.type ?? null;
const cities = CITY_KEYS.map((c) => CITIES[c].label).join("; ");
const bookIt = "Book a doctor visit";

/** Everything the guide may say about the service. The AI model is given exactly this, and nothing about any member. */
export const facts = (on: Switches = ALL_ON, list = SERVICES.filter((s) => offered(on, s.type))) => [
  `What it is: ${WELCOME["en-IN"]}`,
  `Who can join: anyone ${MIN_AGE} or older. Younger people can join on behalf of a parent. The member card is included with any plan.`,
  `Services: ${list.map((s) => `${s.name} (${s.type}): ${s.blurb} ${priceOf(s.type)}.`).join(" ")}`,
  `Plans: ${PLANS.map((p) => `${p.name}, ${money(p.inr, "INR")} or ${money(p.usd, "USD")} ${p.period}: ${pointsOf(p, on).join(", ")}.`).join(" ")} Plans can be cancelled any month.`,
  "Places served now: Gachibowli, Kondapur, HITEC City and Madhapur in Hyderabad. Mangalore and North Goa open later and have a waiting list. Nowhere else yet.",
  `Companions: A photo ID check and a police check are done before the first visit. They are trained in nursing, physiotherapy or, for club hosts, First Aid. Languages between them: ${LANGUAGES.join(", ")}. They do not diagnose or prescribe.`,
  `Rides: a cab, an auto for a short trip, or the family's own driver. Never a companion's two-wheeler, and a companion never drives the member's car. The fare is separate from the visit price, at actual cost with nothing added.`,
  "Doctors: members keep their own doctors. We take them to the doctor and clinic the family chooses.",
  "Changing plans: free to cancel more than 4 hours before the visit, half price from 4 hours to 1 hour before, most or all of it in the last hour. Nothing is charged in a medical emergency. A visit can be moved once, up to 2 hours before.",
  "Families: they see updates during the visit, a report the same day, medicines and documents, from any country. The parent can use a large-text screen, or nothing at all.",
  `Emergencies: ${BRAND} is not an ambulance. Call ${NATIONAL_EMERGENCY}. For money lost to a scam call ${CYBER_HELPLINE}.`,
  "Work with us: the Careers page. Anything else: the Contact page.",
].join("\n");

type Say = Omit<GuideReply, "state">;
const say3 = (names: string[]) => (names.length > 1 ? `${names.slice(0, -1).join(", ")} and ${names.at(-1)}` : names[0]);
const what = (list: ServiceDef[]) => say3(list.map((s) => s.name.charAt(0).toLowerCase() + s.name.slice(1)));
const Q = /\?|^\s*(what|how|who|where|when|why|which|is|are|do|does|can|could|will|tell|explain)\b/i;
const TOPICS: [RegExp, (text: string, list: ServiceDef[]) => Say][] = [
  [/are you (a |an )?(real|robot|human|person|ai|bot|machine)|am i (talking|speaking) to/, () => ({ text: `I am ${BRAND}'s AI guide, not a person. I can explain how it works and prepare a booking for you. To reach our team, use the Contact page.`, links: [{ href: "/contact", label: "Contact us" }] })],
  [/\b(safe|trust\w*|genuine|legit\w*|verified|police|background check)\b|who (comes|will come|do you send)|(this|prime ?50|you|website|site|company).{0,20}(scam|fraud|fake|real)\b/, () => ({ text: "Every companion has Aadhaar KYC and police verification before their first visit. The app does not let us assign anyone without both. You see their name and photo before they arrive, and your family can follow the visit.", ideas: ["What does it cost?", bookIt] })],
  [/\b(cabs?|taxi|autos?|rickshaw|uber|ola|rapido|bike|scooter|two.?wheeler|transport|own car|driver)\b/, () => ({ text: "Your parent travels by cab, by auto for a short trip, or with your own driver. Never on a companion's two-wheeler, and our companions do not drive your car. The fare is not part of the visit price. You can book it yourself, or the companion books it and you pay back the exact fare from the receipt." })],
  [/\b(own|same|usual|existing|regular|current) (doctors?|physician|cardiologist|hospital)|(change|switch|choose|pick) (the |our |my |his |her |their )?(doctors?|hospital)/, () => ({ text: "Your parent keeps their own doctors. You save them once, and we take your parent to that doctor and that clinic. In an emergency the nearest emergency desk may come first." })],
  [/cancel|refund|reschedul|change the (time|date)|postpone/, () => ({ text: "Cancelling is free until 4 hours before the visit. From 4 hours to 1 hour before, half is charged. In a medical emergency nothing is charged. You can also move a visit once, up to 2 hours before.", ideas: [bookIt] })],
  [/\b(how|can|where|when)\b.{0,20}\bpay\b|payment|\b(accept|take)\b.{0,15}(upi|card|cash)/, () => ({ text: "You book first and pay before the visit, by UPI, card or net banking in rupees, or in dollars from abroad. I never ask for your card number, UPI PIN or OTP in this chat.", ideas: ["What does it cost?", bookIt] })],
  [/\b(cost|price|prices|pricing|how much|charge|charges|fees?|rates?|expensive|kitna|kitne)\b/, (t, list) => {
    const s = byName(t) ?? detectService(t);
    if (s && list.some((x) => x.type === s) && !/\bplans?\b/.test(t)) return { text: `${service(s).name}: ${service(s).blurb} ${priceOf(s)}.`, ideas: [`Book: ${service(s).name}`, "Tell me about the plans"] };
    return { text: `One doctor visit is ${money(visitInr, "INR")}, and other visits start at ${money(Math.min(...list.filter((x) => x.inr).map((x) => x.inr)), "INR")}. You do not need a plan. Monthly plans start at ${money(PLANS[1].inr, "INR")} with ${PLANS[1].credits} visits.`, ideas: ["Tell me about the plans", "What services do you have?", bookIt] };
  }],
  [/\bplans?\b|subscription|monthly|membership (cost|fee)/, () => ({ text: `${PLANS.slice(1).map((p) => `${p.name} is ${money(p.inr, "INR")} ${p.period} with ${p.credits} visits`).join(". ")}. You can cancel any month, or pay for one visit at a time.`, ideas: [bookIt, "What services do you have?"] })],
  [/\bservices?\b|what (can|do) (you|they|a companion) (do|offer|help)|help (me )?with\??$|what all/, (_t, list) => ({ text: `We have ${list.length} services: ${what(list)}. Tap one to hear more.`, ideas: list.map((s) => s.name) })],
  [/career|\bjobs?\b|work (with|for) you|hiring|vacanc|become a companion/, () => ({ text: "We work with care companions, nurses, physiotherapists and club hosts. You can see what we look for and apply on the Careers page.", links: [{ href: "/careers", label: "Careers" }] })],
  [/contact|phone number|customer care|email (id|address)|talk to (a |some)?(human|person|one|your team)|call (you|me back)|complain/, () => ({ text: "Send our team a message on the Contact page and a person will read it.", links: [{ href: "/contact", label: "Contact us" }] })],
  [/privacy|my data|delete my|who (can )?sees? (my|the)/, () => ({ text: "Only the family and our team see a member's details. A companion sees them only after accepting the visit. You can delete everything at any time. What you type to me here is not saved.", links: [{ href: "/privacy", label: "Privacy" }] })],
  [/languages?|\bspeak (hindi|konkani|tulu|kannada|telugu|marathi|urdu|english)/, () => ({ text: `Our companions speak ${LANGUAGES.slice(0, -1).join(", ")} and ${LANGUAGES.at(-1)} between them. We match by the language the member speaks at home.`, ideas: [bookIt] })],
  [/\bwhere\b|which (city|cities|area|places)|\b(kochi|cochin|bangalore|bengaluru|mumbai|delhi|chennai|pune|kolkata)\b|do you (work|serve|come|operate) (in|to)|available in/, () => ({ text: "We are open in Gachibowli, Kondapur, HITEC City and Madhapur in Hyderabad. Mangalore and North Goa are next, and you can join the waiting list there. We are not in other cities yet. Your parent needs to live in our area, but you can live anywhere.", ideas: ["What does it cost?", bookIt] })],
  [/abroad|\bnri\b|overseas|dubai|\busa?\b|\buk\b|updates?\b|will i know|follow the visit|track/, () => ({ text: "Yes, you can arrange everything from another city or country, and pay in dollars from abroad. You see updates while the visit happens and get a clear report the same day.", ideas: ["Is it safe?", bookIt] })],
  [/who can join|how old|\bage\b|eligib|\b50\+|qualif/, () => ({ text: `Anyone who is ${MIN_AGE} or older can be a member. If you are younger, you can join for your parent. How old is the person?` })],
  [/should i (take|stop)|which (medicine|tablet)|side effect|diagnos|symptom/, () => ({ text: "I cannot give medical advice. Please ask a doctor. If you would like, a companion can go with you and write down what the doctor says.", ideas: [bookIt] })],
  [/\b(apps?|android|iphone|install|whatsapp)\b/, () => ({ text: "You can use everything on this website, on a phone or a computer. On most phones you can add it to your home screen from the browser menu.", ideas: ["What is this website about?"] })],
  [/what('?s| is| does| are) (this|prime ?50|it|that|you|the (web)?site)|(about|explain|understand).{0,25}(this|prime ?50|website|site|you|it)|how (does|do) (it|this|you|prime ?50) work|who are you|new here|first time|kya hai|tell me more|^(explain|about)\b/, () => ({ text: WELCOME["en-IN"].replace(" To book, or to ask me anything, tap Ask a question.", ""), ideas: ["What does it cost?", "Is it safe?", bookIt] })],
];

const SCRIPT: [RegExp, GuideLang][] = [[/[\u0C80-\u0CFF]/, "kn-IN"], [/[\u0C00-\u0C7F]/, "te-IN"], [/[\u0900-\u097F]/, "hi-IN"]];

/** Checks a finished draft against the same clock rules the booking itself uses. */
export function draftVisit(v: Visit, now = new Date()): { visit?: Visit; problem?: string } {
  const at = fromIst(v.date, v.time);
  if (Number.isNaN(at.getTime())) return { problem: "That date or time is not valid." };
  const problem = visitTimeProblem(v.serviceType, at, now);
  return problem ? { problem } : { visit: v };
}

export function localGuide(text: string, state: GuideState = {}, lang: GuideLang = "en-IN", now = new Date(), on: Switches = ALL_ON): GuideReply {
  const list = SERVICES.filter((s) => offered(on, s.type));
  const t = text.toLowerCase(), slots = state.slots ?? {}, booking = state.expecting === "booking";
  const say = (r: Say, next: GuideState = {}): GuideReply => ({ ...r, state: next });
  const intent = detectIntent(text);

  if (intent === "emergency") return say({ text: `If someone is in danger, call ${NATIONAL_EMERGENCY} now. I am only a guide on this website, so I cannot send help or alert anyone.`, links: [{ href: `tel:${NATIONAL_EMERGENCY}`, label: `Call ${NATIONAL_EMERGENCY}` }] }, state);
  if (state.expecting === "scam" || (intent === "scam" && !TOPICS[1][0].test(t))) {
    if (state.expecting !== "scam" && text.length < 45) return say({ text: "Tell me what they said, or paste the message here. Leave out any OTP, PIN or card number." }, { ...state, expecting: "scam" });
    const v = analyzeScam(text);
    return say({ text: `${v.headline}. ${v.reasons.slice(0, 2).join(" ")} ${v.level === "LOW" ? "Even so, never share an OTP or PIN." : `Do not reply, pay or share an OTP. If money has already gone, call ${CYBER_HELPLINE} straight away.`}`.replace(/\s+/g, " "), ...(v.level !== "LOW" && { links: [{ href: `tel:${CYBER_HELPLINE}`, label: `Call ${CYBER_HELPLINE}` }] }), ideas: ["What else can you do?"] });
  }
  const complete = slots.serviceType && slots.date && slots.time && slots.place;
  if (complete && isYes(text)) return say({ text: "Good. Fill in the short form below and the visit is booked.", open: true }, state);
  if ((booking || complete) && isNo(text)) return say({ text: "All right, nothing is booked. What else would you like to know?", ideas: START_IDEAS });

  const topic = TOPICS.find(([r]) => r.test(t));
  const named = byName(text.replace(/^book:\s*/i, ""));
  const jobs = /career|\bjobs?\b|hiring|vacanc|work (with|for) you/.test(t);
  // "Make it 11 AM" changes the visit already on screen.
  const edits = !!complete && !Q.test(text) && !!(parseTime(text) || parseDate(text, now) || detectPlace(text));
  const wants = !jobs && (edits || /^book:/i.test(text) || (intent === "booking" && !(topic && topic !== TOPICS.at(-1) && Q.test(text) && !/\bbook\b/.test(t))));
  // A question in the middle of booking gets its answer, and the half-made booking stays.
  const aside = booking && topic && Q.test(text) && !wants;

  if (wants || (booking && !aside)) {
    const fresh = /^book:/i.test(text) || /\b(instead|actually|rather)\b/.test(t);
    const s = readSlots(text.replace(/^book:.*/i, ""), fresh || (wants && complete && !edits) ? { ...slots, serviceType: undefined } : slots, undefined, now);
    s.serviceType = named ?? s.serviceType ?? slots.serviceType;
    // Medicines are an errand for as long as there are no home tests.
    if (s.serviceType === "DIAGNOSTICS_PHARMACY" && !offered(on, s.serviceType) && /medicine|pharmacy|refill|tablet/.test(t)) s.serviceType = "LIFE_ADMIN_ERRAND";
    if (s.serviceType && !offered(on, s.serviceType)) return say({ text: `We do not offer that yet. Today we can help with ${what(list)}. Which would you like?`, ideas: list.map((x) => x.name) }, { expecting: "booking", slots: { ...s, serviceType: undefined, place: undefined } });
    const ask = (q: string, ideas?: string[]) => say({ text: q, ideas }, { expecting: "booking", slots: s });
    if (!s.serviceType) return ask("Happy to help. Which service would you like?", list.map((x) => x.name));
    if (service(s.serviceType).type !== slots.serviceType && !detectPlace(text)) s.place = undefined;
    s.place ??= DEFAULT_PLACE[s.serviceType];
    const label = service(s.serviceType).name;
    if (!s.date) return ask(`${label}. ${priceOf(s.serviceType)}. Which day${s.time ? "" : " and time"} suits you?`, ["Tomorrow at 10 AM", "Day after tomorrow at 10 AM"]);
    if (!s.time) {
      const bare = text.match(/^\s*(\d{1,2})\s*$/)?.[1], at = bare ? parseTime(`at ${bare}`) : null;
      if (!at) return ask("What time should we be there?", ["10 AM", "2 PM", "4 PM"]);
      s.time = at.time;
    }
    if (!s.place) {
      const asked = booking && slots.serviceType && slots.date && slots.time;
      if (!asked || text.trim().length < 3) return ask(s.serviceType === "OPD_ESCORT" || s.serviceType === "EMERGENCY_SUPPORT" ? "Which hospital or clinic?" : "Where should we go?");
      s.place = text.trim().slice(0, 160);
    }
    const visit = { serviceType: s.serviceType, date: s.date, time: s.time, place: s.place, notes: s.notes };
    const d = draftVisit(visit, now);
    if (d.problem) return say({ text: `${d.problem} Which day and time would suit?` }, { expecting: "booking", slots: { ...s, date: undefined, time: undefined } });
    return say({ text: `Here it is: ${label}, ${fmtDateTime(fromIst(s.date, s.time))}, ${s.place}.${s.timeGuessed ? " I guessed the time, so please check it." : ""} Is that right?`, visit }, { slots: s });
  }

  const age = Number(t.match(/\b(\d{2,3})\b(?!\s*(am|pm|rupees|rs|%))/)?.[1]);
  if (age && age <= 115 && (state.expecting === "age" || intent === "eligibility" || /^\s*\d{2,3}\s*$/.test(t)))
    return say(age >= MIN_AGE ? { text: `Yes, ${age} qualifies. Would you like to book a visit, or hear about the plans?`, ideas: [bookIt, "Tell me about the plans"] } : { text: `Not yet. Membership opens at ${MIN_AGE}. You can still join for a parent who is ${MIN_AGE} or older.`, ideas: [bookIt, "What does it cost?"] });
  if (named && offered(on, named)) return say({ text: `${service(named).name}: ${service(named).blurb} ${priceOf(named)}.`, ideas: [`Book: ${service(named).name}`, "What services do you have?"] });
  if (topic) {
    const r = topic[1](t, list);
    return aside ? say({ ...r, text: `${r.text} Shall we carry on with your booking? Tell me the next detail, or say cancel.`, ideas: undefined }, state) : say(r, /How old is the person\?$/.test(r.text) ? { expecting: "age" } : complete ? { slots } : {});
  }
  const script = SCRIPT.find(([r]) => r.test(text))?.[1];
  if (script) { const l = script === "hi-IN" && lang === "mr-IN" ? lang : script; return say({ text: WELCOME[l], lang: l, ideas: START_IDEAS }); }
  if (intent === "greeting") return say({ text: `Hello, and welcome to ${BRAND}. I can explain what we do, tell you the prices or prepare a booking. What would you like?`, ideas: START_IDEAS });
  return say({ text: "I am not sure I understood that. You can ask what we do, what it costs or where we work, or tell me what you would like to book.", ideas: START_IDEAS }, complete ? { slots } : {});
}
