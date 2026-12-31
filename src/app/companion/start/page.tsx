import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { CircleCheck, CircleDashed, Clock3 } from "lucide-react";
import { ActionButton } from "@/components/ActionButton";
import { HoursForm, LessonCard, PaperUpload } from "@/components/HelperForms";
import { LiveRefresh } from "@/components/LiveRefresh";
import { PageHead } from "@/components/bits";
import { companionContext } from "@/lib/companion";
import { startState, stillApplying } from "@/lib/helper";
import { firstName, fmtDate } from "@/lib/format";
import { LESSONS } from "@/lib/lessons";
import { PAPERS, PAPER_KINDS } from "@/lib/work-rules";
import { slotSet } from "@/lib/pay";

export const metadata: Metadata = { title: "Your application" };

export default async function Page() {
  const { user, profile: c } = await companionContext();
  if (!stillApplying(c)) redirect("/companion");
  const { newest, passed, missing } = await startState(c);
  return (
    <div className="mx-auto max-w-2xl space-y-8 px-4 py-8">
      {c.submittedAt && <LiveRefresh />}
      <PageHead title={`Welcome, ${firstName(user.name)}`} sub="Three steps, then our desk checks everything and meets you. We never ask for money to give you work." />
      {c.submittedAt && <p role="status" className="rounded-[14px] bg-sage p-4 text-lg">{missing.length ? "One of your papers needs to be sent again. See below." : `Sent on ${fmtDate(c.submittedAt)}. Our desk is checking your papers and will write to you.`}</p>}
      <section><h2 className="display mb-3 text-3xl">1. Your papers</h2><ul className="space-y-3">{PAPER_KINDS.map((k) => { const p = newest[k]; return (
        <li key={k} className="card flex flex-wrap items-center justify-between gap-3 p-4"><div className="min-w-0 flex-1 basis-64"><p className="flex items-center gap-2 font-semibold">{!p || p.status === "REFUSED" ? <CircleDashed size={20} className="shrink-0 text-clay" aria-hidden /> : p.status === "APPROVED" ? <CircleCheck size={20} className="shrink-0 text-teal" aria-hidden /> : <Clock3 size={20} className="shrink-0 text-brass" aria-hidden />}{PAPERS[k].name}</p>
          <p className="text-sm text-muted">{p?.status === "REFUSED" ? <strong className="text-sos">Please send it again: {p.note}</strong> : p?.status === "APPROVED" ? "Checked." : p ? "Received. Waiting for our desk." : PAPERS[k].help}</p></div><PaperUpload kind={k} again={!!p && p.status !== "REFUSED"} /></li>); })}</ul></section>
      <section><h2 className="display mb-1 text-3xl">2. Six short lessons</h2><p className="mb-3 text-muted">About two minutes each. You can try as often as you like.</p><div className="space-y-3">{LESSONS.map((l) => <LessonCard key={l.id} lesson={l} passed={passed.has(l.id)} />)}</div></section>
      <section><h2 className="display mb-3 text-3xl">3. When you can work</h2><div className="card p-4"><HoursForm days={c.workDays} from={c.workFrom} to={c.workTo} set={await slotSet(c)} /></div></section>
      {!c.submittedAt && <section className="card p-5"><p className="mb-3">{missing.length ? `Still needed: ${missing.join(", ")}.` : "Everything is here. You can send it to our desk."}</p><ActionButton url="/api/helper/submit" method="POST" className="btn btn-primary">Send my application</ActionButton></section>}
    </div>
  );
}
