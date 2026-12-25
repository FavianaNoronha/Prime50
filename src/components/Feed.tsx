import type { NotificationLog } from "@prisma/client";
import Link from "next/link";
import { MessageCircle } from "lucide-react";
import { whatsappLive } from "@/lib/whatsapp";
import { fmtDay, fmtTime } from "@/lib/format";

/** The WhatsApp updates feed. Labelled as simulated until a real WhatsApp account is connected. */
export function Feed({ items, note = true }: { items: NotificationLog[]; note?: boolean }) {
  return (
    <div>
      {items.length ? (
        <ol className="space-y-3">
          {items.map((n) => (
            <li key={n.id} className="rounded-xl rounded-tl-sm bg-[#e6f3ec] px-4 py-2.5">
              <p>{n.body}</p>
              <p className="mt-1 font-mono text-xs text-muted">{fmtDay(n.createdAt)}, {fmtTime(n.createdAt)}{({ SENT: ", sent", DELIVERED: ", delivered", READ: ", read", FAILED: ", not delivered" } as Record<string, string>)[n.status] ?? ""}</p>
            </li>
          ))}
        </ol>
      ) : <p className="text-muted">Updates appear here as the visit happens.</p>}
      {note && <p className="mt-3 flex gap-2 text-sm text-muted"><MessageCircle size={16} className="mt-0.5 shrink-0" aria-hidden /> {whatsappLive() ? <span>These also go to phones connected on the <Link className="link" href="/dashboard/whatsapp">WhatsApp page</Link>.</span> : "These are the WhatsApp messages the family would receive. Sending to phones is not connected yet."}</p>}
    </div>
  );
}
