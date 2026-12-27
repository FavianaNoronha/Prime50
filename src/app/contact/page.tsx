import type { Metadata } from "next";
import Link from "next/link";
import { Mail, MapPin, Phone } from "lucide-react";
import { EnquiryForm } from "@/components/EnquiryForm";
import { PageHead } from "@/components/bits";
import { getUser } from "@/lib/auth";
import { SITE } from "@/lib/site";

export const metadata: Metadata = { title: "Contact us" };

export default async function Page() {
  const user = await getUser();
  return (
    <div className="mx-auto max-w-5xl px-4 py-10">
      <PageHead title="Contact us" sub="Ask about a visit, a payment, your data or anything else. A person reads every message." />
      <p className="mb-6 rounded-[14px] bg-sos-soft p-4"><strong>Not for emergencies.</strong> If someone is in danger, call <a className="link" href="tel:112">112</a>. For cyber fraud, call <a className="link" href="tel:1930">1930</a>.</p>
      <div className="grid items-start gap-6 md:grid-cols-[1fr_1.6fr]">
        <section className="card space-y-4 p-5" aria-label="Our details">
          <div className="flex gap-3"><Mail className="mt-1 shrink-0 text-teal" size={21} aria-hidden /><div className="min-w-0"><h2 className="font-semibold">Email</h2>{SITE.email ? <a className="link break-words" href={`mailto:${SITE.email}`}>{SITE.email}</a> : <p className="text-muted">Our official address is being set up. Please use the form.</p>}</div></div>
          {SITE.phone && <div className="flex gap-3"><Phone className="mt-1 shrink-0 text-teal" size={21} aria-hidden /><div><h2 className="font-semibold">Phone</h2><a className="link" href={`tel:${SITE.phone.replace(/\s/g, "")}`}>{SITE.phone}</a></div></div>}
          <div className="flex gap-3"><MapPin className="mt-1 shrink-0 text-teal" size={21} aria-hidden /><div><h2 className="font-semibold">{SITE.address ? "Office" : "Where we work"}</h2><p>{SITE.address || "Hyderabad now, Mangalore and North Goa next"}</p></div></div>
          <p className="border-t border-line pt-4 text-sm">Would you like to work with us? See <Link className="link" href="/careers">Careers</Link>. Hospitals and employers can write from the <Link className="link" href="/#partners">home page</Link>.</p>
        </section>
        <section className="card p-5"><h2 className="display mb-4 text-3xl">Send a message</h2><EnquiryForm kind="CONTACT" name={user?.name} email={user?.email ?? undefined} /></section>
      </div>
    </div>
  );
}
