// Single source of truth for prices, services, cities and hospitals.
// Safe to import from client components: no secrets, no database access.
import type { FeatureKey, Switches } from "./features";
import type { City, CompanionTier, PayerSegment, PlanTier, ServiceType } from "@prisma/client";

export const BRAND = process.env.NEXT_PUBLIC_BRAND_NAME || "Prime50";
export const DEMO_MODE = process.env.NEXT_PUBLIC_DEMO_MODE === "true";

export type Currency = "INR" | "USD";
export const MIN_AGE = 50;

export interface ServiceDef {
  type: ServiceType;
  layer: 1 | 2 | 3;
  name: string;
  blurb: string;
  inr: number;
  usd: number;
  /** Shown instead of a fixed price when the price is quoted after an assessment. */
  quote?: string;
  /** Rupees paid to the companion per completed visit. Working assumption, not from the business plan. */
  payoutInr: number;
  checklist: string[];
  /** Time kept in the companion's day. Only the 3-hour doctor visit comes from the plan. */
  minutes: number;
  /** The lowest companion tier that may do this. */
  tier: CompanionTier;
}

const CARE_CHECKLIST = ["Introduced yourself and showed ID", "Talked through needs with the member and family", "Checked home for fall risks", "Noted current medicines"];

export const SERVICES: ServiceDef[] = [
  {
    type: "OPD_ESCORT", layer: 1, minutes: 180, tier: "CARE_COMPANION", name: "Accompanied doctor visit", inr: 999, usd: 15, payoutInr: 600,
    blurb: "Company from door to door to your own doctor, the hospital queue, notes, and a same-day summary for the family. The cab or auto is paid separately, at the actual fare.",
    checklist: ["Collected member from home", "Carried ID, old reports, the doctor summary and insurance card", "Registered at hospital desk", "Sat in on the consultation and took notes", "Bought prescribed medicines", "Dropped member home safely"],
  },
  {
    type: "DIAGNOSTICS_PHARMACY", layer: 1, minutes: 60, tier: "CARE_COMPANION", name: "Home tests and pharmacy run", inr: 499, usd: 8, payoutInr: 300,
    blurb: "Blood collection at home, medicine refills, and the weekly pill box sorted.",
    checklist: ["Confirmed fasting status if needed", "Sample collected and labelled", "Medicines matched to prescription", "Weekly pill box sorted"],
  },
  {
    type: "EMERGENCY_SUPPORT", layer: 1, minutes: 240, tier: "CARE_COMPANION", name: "Emergency hospitalisation support", inr: 2499, usd: 35, payoutInr: 1500,
    blurb: "A helper at the hospital for admission forms, the cashless insurance desk, and family updates. Included in monthly plans.",
    checklist: ["Reached hospital", "Called the family", "Admission form completed", "Cashless insurance request filed", "Attending doctor's name shared with family"],
  },
  {
    type: "CYBER_SCAM_SHIELD", layer: 2, minutes: 60, tier: "CLUB_HOST", name: "Digital safety visit", inr: 499, usd: 8, payoutInr: 300,
    blurb: "In-person help with UPI limits, banking apps, spam blocking and what to do when a call feels wrong.",
    checklist: ["Set UPI transaction limits", "Turned on spam call blocking", "Saved 1930 cyber helpline", "Practised one fake scam call"],
  },
  {
    type: "LIFE_ADMIN_ERRAND", layer: 2, minutes: 120, tier: "CLUB_HOST", name: "Medicines and errands", inr: 699, usd: 10, payoutInr: 420,
    blurb: "Medicines from the pharmacy, bank KYC, Jeevan Pramaan, tax and utility bills, airport runs, or supervising a home repair.",
    checklist: ["Confirmed documents needed", "Errand completed", "Receipts photographed", "Originals returned to member"],
  },
  {
    type: "SOCIAL_MOBILITY", layer: 2, minutes: 120, tier: "CLUB_HOST", name: "Company for an outing", inr: 499, usd: 8, payoutInr: 300,
    blurb: "Company to a walk, club meetup, temple, church or family function. The cab or auto is paid separately, at the actual fare.",
    checklist: ["Collected member from home", "Stayed with member at venue", "Dropped member home safely"],
  },
  {
    type: "HOME_ATTENDANT", layer: 3, minutes: 60, tier: "CARE_COMPANION", name: "Home attendant", inr: 0, usd: 0, payoutInr: 500,
    quote: "₹12,000 to ₹45,000 a month", checklist: CARE_CHECKLIST,
    blurb: "12-hour or live-in attendant. We start with a free home assessment, then quote.",
  },
  {
    type: "HOME_NURSING_PHYSIO", layer: 3, minutes: 60, tier: "LICENSED_NURSE", name: "Home nursing and physiotherapy", inr: 0, usd: 0, payoutInr: 500,
    quote: "Physio ₹800 to ₹1,500 a session. Nursing ₹22,000 to ₹60,000 a month", checklist: CARE_CHECKLIST,
    blurb: "Qualified nurses and physiotherapists from our clinical partners. Starts with a free assessment.",
  },
];

export const LAYERS: Record<1 | 2 | 3, { name: string; line: string }> = {
  1: { name: "Health visits", line: "Start here. Pay for one visit, no plan needed." },
  2: { name: "Everyday concierge", line: "The small things that eat a weekday." },
  3: { name: "Care at home", line: "Delivered by licensed clinical partners after an assessment." },
};

export const service = (type: ServiceType) => SERVICES.find((s) => s.type === type)!;
export const servicePrice = (type: ServiceType, currency: string) =>
  currency === "USD" ? service(type).usd : service(type).inr;

export const discounted = (amount: number, percent: number) => Math.round((amount * (100 - percent)) / 100);

export interface PlanDef {
  id: "PAY_PER_VISIT" | PlanTier;
  name: string;
  inr: number;
  usd: number;
  period: string;
  /** Visits included per cycle. Working assumption: the business plan sets prices but not visit counts. */
  credits: number;
  popular?: boolean;
  points: string[];
  /** Said before anyone pays, so no bill is a surprise. */
  extra: string[];
}

export const PLANS: PlanDef[] = [
  {
    id: "PAY_PER_VISIT", name: "Pay per visit", inr: 999, usd: 15, period: "a visit", credits: 0,
    points: ["One accompanied doctor visit", "Same-day English summary", "Digital member card"],
    extra: ["Medicines, hospital bills and tests"],
  },
  {
    id: "ESSENTIAL", name: "Essential 50+ Concierge", inr: 3499, usd: 45, period: "a month", credits: 3,
    points: ["3 visits or errands each month", "Medicine tracker with refill alerts", "Scam Shield with human call-back", "Emergency support included"],
    extra: ["Visits after the first 3 are charged one by one", "An extra hour on a visit", "Home nursing, physiotherapy and attendants", "Medicines, hospital bills and tests"],
  },
  {
    id: "COMPLETE", name: "Peace of Mind Complete", inr: 6999, usd: 89, period: "a month", credits: 8, popular: true,
    points: ["8 visits or errands each month", "Everything in Essential", "Same helper wherever possible", "Weekly BP and sugar log"],
    extra: ["Visits after the first 8 are charged one by one", "Home nursing, physiotherapy and attendants", "Medicines, hospital bills and tests"],
  },
  {
    id: "RECOVERY_30", name: "30-day Recovery Pack", inr: 18999, usd: 229, period: "for 30 days", credits: 12,
    points: ["12 visits over 30 days", "Follow-up escorts after discharge", "Physio and nursing arranged", "Daily check-in message"],
    extra: ["Visits after the first 12 are charged one by one", "An extra hour on a visit", "The nurse's and physiotherapist's own fees", "Medicines, hospital bills and tests"],
  },
];
/** A plan never lists something that is switched off. */
const NEEDS: Record<string, FeatureKey> = { "Scam Shield with human call-back": "scam_shield", "Emergency support included": "EMERGENCY_SUPPORT", "Physio and nursing arranged": "HOME_NURSING_PHYSIO" };
export const pointsOf = (p: PlanDef, on: Switches) => p.points.filter((x) => !NEEDS[x] || on[NEEDS[x]]);
export const plan = (id: string) => PLANS.find((p) => p.id === id);
export const planPrice = (id: string, currency: string) => {
  const p = plan(id);
  return p ? (currency === "USD" ? p.usd : p.inr) : 0;
};

/** The launch zones come first. The last three are kept because members already live there. */
export const CITIES: Record<City, { label: string; region: Region; card: string; launch: boolean }> = {
  HYD_GACHIBOWLI: { label: "Gachibowli, Hyderabad", region: "hyderabad", card: "HYD", launch: true },
  HYD_KONDAPUR: { label: "Kondapur, HITEC City and Madhapur, Hyderabad", region: "hyderabad", card: "HYD", launch: true },
  MNG_CENTRAL: { label: "Mangalore (Kadri, Bejai, Kankanady)", region: "mangalore", card: "MNG", launch: true },
  MNG_BC_ROAD: { label: "BC Road and Bantwal", region: "mangalore", card: "MNG", launch: true },
  NORTH_GOA_PANJIM_PORVORIM: { label: "Panjim and Porvorim, Goa", region: "goa", card: "GOA", launch: true },
  NORTH_GOA_MAPUSA: { label: "Mapusa, Calangute and Anjuna, Goa", region: "goa", card: "GOA", launch: true },
  HYD_SECUNDERABAD: { label: "Secunderabad", region: "hyderabad", card: "HYD", launch: false },
  UDUPI: { label: "Udupi", region: "mangalore", card: "UDP", launch: false },
  SOUTH_GOA_MARGAO: { label: "Margao, Goa", region: "goa", card: "GOA", launch: false },
};
export type Region = "goa" | "mangalore" | "hyderabad";
export const CITY_KEYS = Object.keys(CITIES) as [City, ...City[]];
export const REGIONS: Record<Region, { label: string; languages: string[]; hospitals: string[] }> = {
  goa: {
    label: "Goa",
    languages: ["Konkani", "English", "Hindi", "Marathi"],
    hospitals: ["Manipal Hospital Goa", "Goa Medical College, Bambolim", "Victor Hospital, Margao"],
  },
  mangalore: {
    label: "Mangalore, BC Road & Udupi",
    languages: ["Tulu", "Kannada", "Konkani", "English"],
    hospitals: ["KMC Hospital Attavar", "Father Muller Medical College Hospital", "Kasturba Hospital, Manipal"],
  },
  hyderabad: {
    label: "Hyderabad",
    languages: ["Telugu", "Hindi", "English", "Urdu"],
    hospitals: ["AIG Hospitals Gachibowli", "Apollo Hospitals Jubilee Hills", "KIMS Secunderabad"],
  },
};
export const regionOf = (city: City) => CITIES[city].region;
export const citiesIn = (region: Region) => CITY_KEYS.filter((c) => CITIES[c].region === region);
export const LANGUAGES = ["Konkani", "Tulu", "Kannada", "Telugu", "Hindi", "Marathi", "Urdu", "English"];

export const SEGMENTS: Record<PayerSegment, string> = {
  INTER_STATE: "Children in another state",
  NRI: "Children abroad (NRI)",
  SAME_CITY: "Same-city families",
  SELF_PAYING: "Self-paying 50+ members",
  CORPORATE_B2B: "Employer benefit",
  HOSPITAL_REFERRAL: "Hospital discharge",
};

export const SLOT_LABEL = { MORNING: "Morning", AFTERNOON: "Afternoon", EVENING: "Evening" } as const;
export const SLOTS = ["MORNING", "AFTERNOON", "EVENING"] as const;

export const STATUS_LABEL = {
  PENDING: "Confirmed",
  ASSIGNED: "Helper assigned",
  EN_ROUTE: "On the way",
  IN_PROGRESS: "Visit in progress",
  COMPLETED: "Dropped home",
  REPORT_SENT: "Report ready",
  CANCELLED: "Cancelled",
} as const;
export const STATUS_FLOW = ["PENDING", "ASSIGNED", "EN_ROUTE", "IN_PROGRESS", "COMPLETED", "REPORT_SENT"] as const;

export const PAYMENT_LABEL = {
  UNPAID: "Payment not finished",
  PAY_LATER: "Pay before the visit",
  PAY_LATER_INVOICE: "Visit goes ahead, pay after",
  PAID: "Paid",
  PLAN_CREDIT: "Plan visit",
  NOT_REQUIRED: "Nothing to pay",
  REFUND_DUE: "Refund due",
  REFUNDED: "Refunded",
} as const;

export const NATIONAL_EMERGENCY = "112";
export const CYBER_HELPLINE = "1930";
