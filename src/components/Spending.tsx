import type { VisitExpense } from "@prisma/client";
import { fmtDate, money } from "@/lib/format";
import { ActionButton } from "./ActionButton";

/** What a companion paid for. Only the family can mark an entry as paid back. */
export function SpendingList({ items, mine, can }: { items: VisitExpense[]; mine?: boolean; can?: "settle" | "remove" }) {
  return (
    <ul className="divide-y divide-line">{items.map((e) => (
      <li key={e.id} className="flex flex-wrap items-start justify-between gap-3 py-3">
        <div className="min-w-0 flex-1 basis-40"><p className="break-words font-semibold">{e.what}</p><p className="text-sm text-muted">{fmtDate(e.createdAt)}{!mine && `, paid by ${e.addedBy}`}</p>{e.receiptUrl ? <a className="link text-sm" href={e.receiptUrl} target="_blank" rel="noreferrer">See the receipt</a> : <p className="text-sm font-semibold text-clay-deep">No receipt</p>}</div>
        <div className="ml-auto flex flex-col items-end gap-1"><strong className="font-mono text-lg">{money(e.amountInr, "INR")}</strong>
          {e.paidBackAt && <span className="tag tag-teal">Paid back</span>}
          {can === "settle" && <ActionButton key={String(!!e.paidBackAt)} url={`/api/expenses/${e.id}`} data={{ paidBack: !e.paidBackAt }} className={e.paidBackAt ? "link cursor-pointer text-sm" : "btn btn-quiet"}>{e.paidBackAt ? "Undo" : "I have paid this back"}</ActionButton>}
          {can === "remove" && !e.paidBackAt && <ActionButton url={`/api/expenses/${e.id}`} method="DELETE" confirm={`Remove ${e.what}?`} className="link cursor-pointer text-sm">Remove</ActionButton>}
        </div>
      </li>
    ))}</ul>
  );
}
