import Link from "next/link";
import { CalendarHeart, CircleCheck, FileClock } from "lucide-react";
import { byDay, type CalendarItem } from "@/lib/circle-rules";
import { fmtDay } from "@/lib/format";

const ICON = { VISIT: CalendarHeart, TASK: CircleCheck, PAPER: FileClock };

export function CalendarList({ items }: { items: CalendarItem[] }) {
  if (!items.length) return <p className="text-muted">Nothing in the next six weeks.</p>;
  return (
    <ol className="divide-y divide-line">{byDay(items).map(([day, list]) => (
      <li key={day} className="grid gap-x-4 gap-y-1 py-3 sm:grid-cols-[8.5rem_1fr]">
        <p className="font-semibold">{fmtDay(`${day}T12:00:00+05:30`)}</p>
        <ul className="space-y-2">{list.map((i, n) => { const Icon = ICON[i.kind]; return <li key={n} className="flex gap-2"><Icon size={19} className="mt-1 shrink-0 text-teal" aria-hidden /><span>{i.href ? <Link href={i.href} className="link">{i.title}</Link> : i.title}{i.detail && <span className="block text-sm text-muted">{i.detail}</span>}</span></li>; })}</ul>
      </li>
    ))}</ol>
  );
}
