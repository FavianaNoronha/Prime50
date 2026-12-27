import type { Metadata } from "next";
import { EnquiryForm } from "@/components/EnquiryForm";
import { PageHead } from "@/components/bits";
import { ROLES, SITE } from "@/lib/site";
import { WaysIn } from "@/components/WaysIn";
import { googleReady } from "@/lib/google";
import { phoneReady } from "@/lib/phone-code";

export const metadata: Metadata = { title: "Careers" };

export default function Page() {
  return (
    <div className="mx-auto max-w-5xl px-4 py-10">
      <PageHead title="Work with us" sub="We look for patient, reliable people in Goa, Mangalore, Udupi and Hyderabad who speak the languages our members speak." />
      <div className="grid items-start gap-6 md:grid-cols-[1fr_1.3fr]">
        <div className="space-y-6">
          <section><h2 className="display mb-3 text-3xl">Who we work with</h2><ul className="card divide-y divide-line px-5">{ROLES.filter((r) => r.needs).map((r) => <li key={r.id} className="py-4"><h3 className="font-semibold">{r.id}</h3><p>{r.does}</p><p className="text-sm text-muted">You need: {r.needs}</p></li>)}</ul></section>
          <section><h2 className="display mb-3 text-3xl">What happens next</h2><ol className="list-decimal space-y-2 pl-5"><li>We read your application and write back.</li><li>We meet you and check your training.</li><li>Photo ID and police checks are done before your first visit. Nobody is sent to a home without both.</li><li>You choose the jobs you take, and see what each one pays before you say yes.</li></ol></section>
          <p className="rounded-[14px] bg-clay-soft p-4"><strong>We never ask for money to give you a job.</strong> If someone does in our name, please <a className="link" href="/contact">tell us</a>.</p>
        </div>
        <div className="space-y-6">
        {(phoneReady() || googleReady()) && <section><h2 className="display mb-1 text-3xl">Apply as a companion</h2><p className="mb-4">Confirm your mobile number, send your papers and take five short lessons, all on your phone. You can stop and come back.</p><WaysIn as="helper" /></section>}
        <section className="card p-5"><h2 className="display mb-1 text-3xl">Write to us instead</h2><p className="mb-4 text-sm text-muted">Not every role is open all the time. We tell you either way.{SITE.careersEmail && <> You can also write to <a className="link break-words" href={`mailto:${SITE.careersEmail}`}>{SITE.careersEmail}</a>.</>}</p><EnquiryForm kind="CAREER" /></section>
        </div>
      </div>
    </div>
  );
}
