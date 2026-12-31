import type { Metadata } from "next";
import { ActionButton } from "@/components/ActionButton";
import { PageHead } from "@/components/bits";
import { BankForm } from "@/components/HelperForms";
import { LevelCard, MonthPick, Statement } from "@/components/Pay";
import { PrintNow } from "@/components/PrintButton";
import { DEMO_MODE } from "@/lib/catalog";
import { companionContext } from "@/lib/companion";
import { db } from "@/lib/db";
import { earnings, total } from "@/lib/earnings";
import { fmtDay, istDate, money } from "@/lib/format";
import { monthSheet, payRules, trackOf } from "@/lib/pay";
import { addMonths, asLevel, guaranteeFor, isMonth, monthDays, monthName, monthOf } from "@/lib/pay-rules";
import { advanceState } from "@/lib/payouts";

export const metadata: Metadata = { title: "Earnings" };
const noon = (day: string) => new Date(`${day}T12:00:00+05:30`);

export default async function Page({ searchParams }: { searchParams: Promise<{ month?: string }> }) {
  const { user, profile } = await companionContext();
  const now = monthOf(istDate()), asked = (await searchParams).month, month = isMonth(asked) && asked <= now ? asked : now;
  const [all, rules] = await Promise.all([earnings(profile.id), payRules()]);
  const [bank, payouts, sheet, track, early, leave] = await Promise.all([
    db.helperBank.findUnique({ where: { companionId: profile.id } }), db.payout.findMany({ where: { companionId: profile.id }, orderBy: { createdAt: "desc" }, take: 12 }),
    monthSheet(profile.id, month, rules, all), trackOf(profile, rules), advanceState(profile.id, rules), db.helperLeave.findMany({ where: { companionId: profile.id, toDay: { gte: `${now}-01` } } }),
  ]);
  const months = [...new Set([now, addMonths(now, -1), month, ...all.map((e) => monthOf(e.day))])].filter((m) => m <= now).sort().reverse().slice(0, 12);
  const sure = profile.workType === "GUARANTEED" && profile.guaranteedFrom && profile.guaranteedFrom <= monthDays(now).at(-1)! ? guaranteeFor(rules, now, profile.guaranteedFrom, leave) : null;
  return (
    <div className="mx-auto max-w-2xl space-y-6 px-4 py-8">
      <PageHead title="Earnings" sub={rules.cycle === "MONTHLY" ? `You are paid for each visit. A month closes on its last day, you can ask questions until the ${rules.questionsBy}${["th", "st", "nd", "rd"][rules.questionsBy] ?? "th"}, and we pay by the ${rules.payBy}${["th", "st", "nd", "rd"][rules.payBy] ?? "th"}.` : "You are paid for each visit. Our desk prepares payouts each week, for work up to Sunday."} />
      <MonthPick month={month} base="/companion/earnings" months={months.map((m) => [m, monthName(m)])} />
      <Statement sheet={sheet} title={`${monthName(month)}, ${user.name}`} />
      <div className="no-print space-y-6">
        <div className="flex flex-wrap gap-3"><PrintNow>Print this month</PrintNow><a className="btn btn-quiet" href="/help">Ask about my pay</a></div>
        {sure && <section className="rounded-[14px] bg-sage p-5"><h2 className="font-semibold">Your guaranteed minimum</h2><p>For {monthName(now)} you get at least <strong>{money(sure.least, "INR")}</strong> for your visits. If they come to less, we add the difference on the 1st. Travel and bonuses are on top.</p>{sure.off > 0 && <p className="mt-1 text-sm">{sure.off} {sure.off === 1 ? "day" : "days"} off counted, {Math.min(sure.off, rules.paidLeaveDays)} paid.</p>}</section>}
        <LevelCard level={asLevel(profile.payLevel)} rules={rules} track={track} />
        <section className="card space-y-3 p-5"><p className="flex justify-between gap-3 text-lg"><span>Not paid out yet, all months</span><strong className="font-mono">{money(total(all.filter((e) => !e.paid)), "INR")}</strong></p>
          {early.why ? <p className="text-sm text-muted">Advance on this month: {early.why}</p> : <div><p className="mb-2">You can draw {money(early.amount, "INR")} now. It is taken off this month&apos;s payout.</p><ActionButton url="/api/helper/advance" confirm={`Ask for ${money(early.amount, "INR")} now?`} className="btn btn-quiet">Ask for an advance</ActionButton></div>}
          {payouts.length > 0 && <ul className="divide-y divide-line border-t border-line">{payouts.map((p) => <li key={p.id} className="flex justify-between gap-3 py-3"><span>{p.kind === "ADVANCE" ? "Advance, asked on" : "Up to"} {fmtDay(noon(p.upTo))}<span className="block text-sm text-muted">{p.status === "SENT" ? `Sent ${fmtDay(p.sentAt!)}. Reference ${p.reference}` : "Being sent"}{p.advance > 0 && `. ${money(p.advance, "INR")} already drawn as an advance`}</span></span><span className="font-mono">{money(p.amount, "INR")}</span></li>)}</ul>}</section>
        <section className="card p-5"><h2 className="mb-2 font-semibold">Also paid</h2><ul className="list-disc space-y-1 pl-5"><li>{money(rules.halfHourInr, "INR")} for each extra half hour the family agrees to.</li><li>{money(rules.lateCancelInr, "INR")} when a family cancels less than {rules.lateCancelHours} hours before. For a short visit, never more than the visit pays.</li><li>The full visit when you are at the door and the visit cannot happen.</li><li>{money(rules.loyaltyInr, "INR")} each time a family has had you for {rules.loyaltyMonths} months in a row.</li></ul></section>
        <section className="card p-5"><h2 className="mb-3 font-semibold">Where we send your money</h2><BankForm hint={bank?.hint ?? null} demo={DEMO_MODE} /></section>
        <p className="text-sm text-muted">Pay rules can change. A visit you have accepted keeps its pay.</p>
      </div>
    </div>
  );
}
