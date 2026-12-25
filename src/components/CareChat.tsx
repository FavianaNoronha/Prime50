import type { CareMessage } from "@prisma/client";
import { fmtDay, fmtTime } from "@/lib/format";
import { JsonForm } from "./JsonForm";
import { LiveRefresh } from "./LiveRefresh";

export function CareChat({ parentId, items, team, canWrite }: { parentId: string; items: CareMessage[]; team: boolean; canWrite: boolean }) {
  return (
    <>
      <LiveRefresh seconds={8} />
      <ol className="space-y-3" role="log" aria-label="Messages">{items.length ? items.map((m) => {
        const own = m.fromTeam === team;
        return <li key={m.id} className={`max-w-[85%] rounded-[14px] p-3 ${own ? "ml-auto bg-[#e3f1ea]" : "bg-sage"}`}><p className="text-sm font-semibold">{m.fromName}</p><p className="whitespace-pre-line break-words">{m.text}</p><p className="mt-1 text-xs text-muted">{fmtDay(m.createdAt)}, {fmtTime(m.createdAt)}{own && m.readAt && ". Read"}</p></li>;
      }) : <li className="text-muted">No messages yet.</li>}</ol>
      {canWrite && <JsonForm url="/api/care-messages" extra={{ parentId }} submit="Send" className="mt-5 space-y-3"><label className="label" htmlFor="care-text">Your message</label><textarea id="care-text" name="text" className="field" rows={3} required maxLength={2000} /></JsonForm>}
    </>
  );
}
