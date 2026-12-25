import type { Metadata } from "next";
import Link from "next/link";
import { BRAND } from "@/lib/catalog";
import { SITE } from "@/lib/site";

export const metadata: Metadata = { title: "Terms" };

// Written from the rules in the code (booking-rules.ts). Have a lawyer check it before launch.
export default function Page() {
  const parts: [string, string][] = [
    ["What we are", `${BRAND} arranges companions, errands and home support for people aged 50 and over. It is not a hospital, an ambulance or an emergency service. In an emergency, call 112.`],
    ["Medical care", "Companions accompany, help and take notes. They do not diagnose, prescribe or decide on treatment. Summaries in the app are for information. Please check medicines and advice with the doctor."],
    ["Prices and payment", "You see the price before you book. Plans run for 30 days."],
    ["Cancelling a visit", "Cancelling more than 4 hours ahead is free. From 1 to 4 hours costs half, and later than that costs 75 to 100 percent. A medical emergency is always free. You see the exact cost before you confirm."],
    ["Moving a visit", "You can move a visit once, free, until 2 hours before it starts."],
    ["If a companion does not come", "We look for someone else, the visit is refunded, and credit is added for next time."],
    ["Money spent for you", "If a companion pays for something during a visit, it is listed with the receipt. You settle it with them directly."],
    ["Your account", "Please give correct details, keep your password to yourself, and add a member only with their agreement."],
  ];
  return (
    <div className="mx-auto max-w-3xl space-y-7 px-4 py-10">
      <h1 className="display text-4xl sm:text-5xl">Terms</h1>
      {SITE.company && <p>These terms are between you and {SITE.company}.</p>}
      {parts.map(([t, x]) => <section key={t}><h2 className="display mb-2 text-2xl">{t}</h2><p>{x}</p></section>)}
      <p>Questions? <Link className="link" href="/contact">Contact us</Link>.</p>
    </div>
  );
}
