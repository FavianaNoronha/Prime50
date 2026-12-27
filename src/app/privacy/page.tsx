import type { Metadata } from "next";
import Link from "next/link";
import type { ReactNode } from "react";
import { BRAND } from "@/lib/catalog";
import { SITE } from "@/lib/site";

export const metadata: Metadata = { title: "Privacy" };
const Part = ({ title, children }: { title: string; children: ReactNode }) => <section><h2 className="display mb-2 text-2xl">{title}</h2><div className="space-y-2">{children}</div></section>;

// This says what the code does. Have a lawyer check it against India's DPDP Act before launch, and change both together.
export default function Page() {
  return (
    <div className="mx-auto max-w-3xl space-y-7 px-4 py-10">
      <h1 className="display text-4xl sm:text-5xl">Privacy</h1>
      <p>{BRAND}{SITE.company && <> is run by {SITE.company}. It</>} helps families look after parents. To do that we hold personal and health details. This page says which ones, why, and who sees them.</p>
      <Part title="What we keep"><ul className="list-disc space-y-1 pl-5"><li>Your name, email, phone number and how you pay. Card and UPI details go to the payment company and never reach us.</li><li>For each member: name, age, address, languages, emergency contact, and the health details, medicines, readings and documents that you add.</li><li>Visits: notes, reports, prescription photos, spending and reviews.</li><li>Voice notes and memories, if you record them.</li><li>If you sign in with Google: your name, email and Google account number, and nothing else from your Google account. If you sign in with a mobile number: the number, and a code that works for ten minutes.</li><li>For helpers: a photo, ID and police papers, training results, working hours, leave, and the account we pay into.</li><li>Your questions and complaints, and our answers.</li><li>Messages you send us, including job applications and CVs.</li><li>What you type to the guide on our public pages is not saved. When you speak to it, your browser or phone turns the speech into text, often through Google or Apple.</li></ul></Part>
      <Part title="Location"><p>During a visit the companion&rsquo;s phone shares its position while they are on the way. The member&rsquo;s own visit is shown on the map only if they agree. Only the latest position is kept, and it is wiped when the visit ends. The place where a companion checked in stays with the visit.</p></Part>
      <Part title="Who sees it"><ul className="list-disc space-y-1 pl-5"><li>The family who added it, and relatives they invite. Relatives see only what is switched on for them.</li><li>A companion sees the name, address and health notes only after accepting the visit. Before that they see the area, time and service.</li><li>Our ops desk, to arrange visits and answer alerts. They see only the documents marked for emergencies. Customer, helper and money records are kept apart, each person on our desk opens only what their work needs, and we note who opened a private record.</li><li>A family sees the photo, name, checks and past visits of the helper coming to them, never the ID papers.</li><li>Hospitals or emergency services, when you ask us to or in an emergency.</li></ul><p>We do not sell your details or use them for advertising.</p></Part>
      <Part title="Companies that help us"><p>When they are switched on, these companies handle some details for us: a hosting company for the website and database, WhatsApp (Meta) for messages, Google for signing in, a text message company for sign-in codes, Razorpay or Stripe for payments, an email company for password links, a map company for map pictures, and an AI company to draft visit summaries and answer questions in the helper and the guide. Some of them work outside India.</p></Part>
      <Part title="Voice Wellness"><p>This is off unless the member switches it on. It compares their speaking pace with their own past. It is not a medical test, and it can be switched off at any time.</p></Part>
      <Part title="How it is protected"><p>Documents, photos and voice notes are encrypted where they are stored. So are helpers' papers and bank details. Passwords are kept only as a one-way code. We never ask for a full Aadhaar number, and we hide it if it is typed in a message.</p></Part>
      <Part title="Your choices"><p>You can see and correct your details in the app, switch off any consent, and <Link className="link" href="/delete-account">delete your account</Link>. Records of payments and visits stay for our accounts, without the name, address or any health details. For anything else, or to complain, <Link className="link" href="/contact">write to us</Link>{SITE.email && <> or email <a className="link" href={`mailto:${SITE.email}`}>{SITE.email}</a></>}.</p></Part>
      <Part title="Cookies"><p>We use only the cookies that keep you signed in and remember your screen style. There is no advertising or tracking.</p></Part>
    </div>
  );
}
