// The public details of the business. All of them are settings, so nothing here is made up: what is not set is shown as not ready yet.
import { BRAND } from "@/lib/catalog";
export const SITE = {
  email: process.env.NEXT_PUBLIC_CONTACT_EMAIL || "",
  careersEmail: process.env.NEXT_PUBLIC_CAREERS_EMAIL || process.env.NEXT_PUBLIC_CONTACT_EMAIL || "",
  phone: process.env.NEXT_PUBLIC_CONTACT_PHONE || "",
  address: process.env.NEXT_PUBLIC_CONTACT_ADDRESS || "",
  /** The registered name of the business, for the privacy page and terms. */
  company: process.env.NEXT_PUBLIC_COMPANY_NAME || "",
};

/** For families searching the web and for sharing. Never shown in 50+ Easy Mode or on a member's own screens. */
export const HASHTAG = "#Elderlycare";
export const TOPICS = ["A visit or booking", `Joining ${BRAND}`, "A payment or refund", "My account or data", "A complaint", "Something else"] as const;
export const REGIONS_SERVED = ["Goa", "Mangalore or Udupi", "Hyderabad", "Somewhere else"] as const;

/** The kinds of people we work with. Whether there is an opening is for the team to say. */
export const ROLES = [
  { id: "Care companion", does: "Go with members to the doctor, take notes, buy medicines and see them home.", needs: "Training in nursing, physiotherapy or allied health." },
  { id: "Licensed nurse or physiotherapist", does: "Home nursing, wound care and physiotherapy.", needs: "A current registration." },
  { id: "Club host", does: "Run morning walks, coffee clubs and digital safety visits.", needs: "First Aid and CPR. No nursing background needed." },
  { id: "Ops desk and care manager", does: "Answer families, arrange visits and follow up on alerts.", needs: "Calm on the phone, and good written English." },
  { id: "Something else", does: "Tell us what you do well.", needs: "" },
] as const;
