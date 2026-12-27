import type { CompanionProfile, User } from "@prisma/client";
import { BadgeCheck, CircleDashed } from "lucide-react";
import { BRAND } from "@/lib/catalog";
import { TIERS } from "@/lib/dispatch-rules";
import { firstName, fmtDate } from "@/lib/format";
import { ratingText } from "@/lib/review-rules";
import { Avatar } from "./bits";

/** Who is coming, what we checked, and how well this family knows them. Only facts from our own records. */
export function HelperCard({ c, before, member }: { c: CompanionProfile & { user: User }; before: number; member: string }) {
  const checks: [string, boolean, string][] = [
    ["Photo ID", c.aadhaarVerified, ""], ["Police check", c.policeVerified, c.policeVerifiedAt ? `, ${fmtDate(c.policeVerifiedAt)}` : ""], [TIERS[c.tier].check, c.credentialChecked, ""],
  ];
  return (
    <>
      <div className="flex items-center gap-3"><Avatar name={c.user.name} photo={c.photoUrl} big /><div><p className="text-lg font-semibold">{c.user.name}</p><p className="text-sm">{c.qualification}</p><p className="text-sm">{ratingText(c)}. {c.completedVisits} {c.completedVisits === 1 ? "visit" : "visits"} with {BRAND}</p></div></div>
      <p className="mt-3">{before ? `Has been with ${member} ${before === 1 ? "once" : `${before} times`} before.` : `This is ${firstName(c.user.name)}'s first visit with ${member}.`} Speaks {c.languages}.</p>
      <ul className="mt-3 space-y-1.5 text-sm" aria-label="Checks">{checks.map(([l, ok, x]) => <li key={l} className="flex items-center gap-1.5">{ok ? <BadgeCheck size={18} className="shrink-0 text-teal" aria-hidden /> : <CircleDashed size={18} className="shrink-0 text-clay" aria-hidden />}{l}: {ok ? `checked by our desk${x}` : "not checked"}</li>)}</ul>
    </>
  );
}

/** What happens after a helper does not turn up, step by step, so the family never has to ask. */
export function Replacement({ missed, now, eta, visitAt, nameBy }: { missed: string; now: { name: string; photo: string | null; phone: string | null } | null; eta: string | null; visitAt: string; nameBy: string | null }) {
  const steps: [string, boolean][] = [
    [`${missed} could not come. You pay nothing for this visit.`, true],
    [now ? `${now.name} is coming instead.` : `We are asking others who are free and checked.${nameBy ? ` You will have a name by ${nameBy}.` : ""}`, !!now],
    [now && eta ? `${firstName(now.name)} expects to arrive by ${eta}.` : now ? `The visit is now set for ${visitAt}. ${firstName(now.name)} will confirm the arrival time here.` : "Then you will see their photo, checks and arrival time here.", !!now && !!eta],
  ];
  return (
    <section aria-label="Your replacement" role="status" className="mb-6 rounded-[14px] bg-clay-soft p-4">
      <h2 className="mb-3 text-lg font-semibold">{now ? "Your replacement is arranged" : "We are finding someone else"}</h2>
      <div className="flex flex-wrap items-start gap-4">{now && <Avatar name={now.name} photo={now.photo} big />}
        <ol className="min-w-0 flex-1 space-y-2">{steps.map(([t, done]) => <li key={t} className="flex gap-2">{done ? <BadgeCheck size={20} className="mt-1 shrink-0 text-teal" aria-hidden /> : <CircleDashed size={20} className="mt-1 shrink-0 text-clay" aria-hidden />}<span>{t}</span></li>)}</ol></div>
      {now?.phone && <a href={`tel:${now.phone.replace(/\s/g, "")}`} className="btn btn-primary mt-3">Call {firstName(now.name)}</a>}
    </section>
  );
}
