"use client";
import { BRAND } from "@/lib/catalog";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Check, Circle, Copy, Send } from "lucide-react";
import { CAN, CAN_KEYS, type Can, type Rights } from "@/lib/circle-rules";
import { call } from "@/lib/client";
import { fmtDay } from "@/lib/format";
import { ActionButton } from "./ActionButton";
import { JsonForm } from "./JsonForm";
import { ErrorNote } from "./bits";

const Choice = ({ k, ...p }: { k: Can } & React.InputHTMLAttributes<HTMLInputElement>) => (
  <label className="flex min-h-[var(--tap)] cursor-pointer items-center gap-3"><input type="checkbox" className="size-6 shrink-0 accent-teal" {...p} /><span><strong className="block">{CAN[k].label}</strong><span className="block text-sm text-muted">{CAN[k].what}</span></span></label>
);

/** Makes an invitation link. The person sends it themselves, so nobody is messaged without them knowing. */
export function InviteForm({ parentId, member }: { parentId: string; member: string }) {
  const router = useRouter();
  const [link, setLink] = useState<{ url: string; days: number; name: string } | null>(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [copied, setCopied] = useState(false);
  if (link) {
    const text = `${link.name}, join ${member}'s family circle on ${BRAND}: ${link.url}`;
    return (
      <div role="status" className="space-y-3 rounded-lg bg-sage p-4">
        <p className="font-semibold">Send this link to {link.name}. It works once, for {link.days} days, and is not shown again.</p>
        <p className="break-all font-mono text-sm" data-testid="invite-link">{link.url}</p>
        <div className="flex flex-wrap gap-2">
          <a className="btn btn-primary" target="_blank" rel="noreferrer" href={`https://wa.me/?text=${encodeURIComponent(text)}`}><Send size={18} aria-hidden /> Send by WhatsApp</a>
          <button type="button" className="btn btn-quiet" onClick={() => void navigator.clipboard.writeText(text).then(() => setCopied(true), () => setError("Please select the link and copy it."))}><Copy size={18} aria-hidden /> {copied ? "Copied" : "Copy"}</button>
          <button type="button" className="btn btn-quiet" onClick={() => setLink(null)}>Done</button>
        </div>
        <ErrorNote>{error}</ErrorNote>
      </div>
    );
  }
  return (
    <form className="space-y-4" onSubmit={async (e) => {
      e.preventDefault();
      const f = new FormData(e.currentTarget), name = String(f.get("name"));
      setBusy(true); setError(""); setCopied(false);
      try {
        const r = await call<{ url: string; days: number }>("/api/family", "POST", { parentId, name, relation: f.get("relation"), ...Object.fromEntries(CAN_KEYS.map((k) => [k, f.has(k)])) });
        setLink({ ...r, name });
        router.refresh();
      } catch (err) { setError((err as Error).message); }
      setBusy(false);
    }}>
      <div className="grid gap-3 sm:grid-cols-2">
        <div><label className="label" htmlFor="fc-name">Their name</label><input id="fc-name" name="name" className="field" required minLength={2} /></div>
        <div><label className="label" htmlFor="fc-rel">Who are they to {member}?</label><select id="fc-rel" name="relation" className="field">{["Daughter", "Son", "Husband or wife", "Sister", "Brother", "Grandchild", "Other relative", "Friend or neighbour"].map((r) => <option key={r}>{r}</option>)}</select></div>
      </div>
      <fieldset><legend className="label">What may they see?</legend>{CAN_KEYS.map((k) => <Choice key={k} k={k} name={k} defaultChecked={k === "seeVisits"} />)}</fieldset>
      <p className="text-sm text-muted">They can also use the shared to-do list. They can never book, pay or change anything else.</p>
      <ErrorNote>{error}</ErrorNote>
      <button className="btn btn-primary" disabled={busy}>{busy ? "One moment" : "Make an invitation"}</button>
    </form>
  );
}

export function RightsEditor({ id, name, rights }: { id: string; name: string; rights: Rights }) {
  const router = useRouter();
  const [now, setNow] = useState(rights);
  const [error, setError] = useState("");
  return (
    <fieldset><legend className="sr-only">What {name} may see</legend>
      {CAN_KEYS.map((k) => <Choice key={k} k={k} checked={now[k]} onChange={async (e) => {
        const on = e.target.checked;
        setNow((n) => ({ ...n, [k]: on })); setError("");
        try { await call(`/api/family/${id}`, "PATCH", { [k]: on }); router.refresh(); } catch (err) { setNow((n) => ({ ...n, [k]: !on })); setError((err as Error).message); }
      }} />)}
      <ErrorNote>{error}</ErrorNote>
    </fieldset>
  );
}

export interface TaskView { id: string; title: string; dueOn: string | null; who: string | null; doneAt: string | null; doneBy: string | null }
export function TaskList({ parentId, tasks, today }: { parentId: string; tasks: TaskView[]; today: string }) {
  return (
    <>
      {tasks.length ? <ul className="divide-y divide-line">{tasks.map((t) => (
        <li key={t.id} className="flex flex-wrap items-center gap-3 py-2">
          <ActionButton key={`${t.id}${!!t.doneAt}`} url={`/api/tasks/${t.id}`} data={{ done: !t.doneAt }} className="btn btn-quiet !px-3"><span className="sr-only">{t.doneAt ? `Not done after all: ${t.title}` : `Mark done: ${t.title}`}</span>{t.doneAt ? <Check size={20} className="text-teal" aria-hidden /> : <Circle size={20} aria-hidden />}</ActionButton>
          <span className="min-w-0 flex-1 basis-40"><span className={`block break-words font-semibold ${t.doneAt ? "text-muted line-through" : ""}`}>{t.title}</span><span className={`block text-sm ${!t.doneAt && t.dueOn && t.dueOn < today ? "font-semibold text-clay-deep" : "text-muted"}`}>{t.doneAt ? `Done by ${t.doneBy}` : [t.who, t.dueOn && `${t.dueOn < today ? "was due" : "by"} ${fmtDay(`${t.dueOn}T12:00:00+05:30`)}`].filter(Boolean).join(", ") || "Anyone, any time"}</span></span>
          <ActionButton url={`/api/tasks/${t.id}`} method="DELETE" confirm={`Remove "${t.title}" from the list?`} className="link cursor-pointer text-sm"><span aria-label={`Remove ${t.title}`}>Remove</span></ActionButton>
        </li>
      ))}</ul> : <p className="text-muted">Nothing to do. Add the first thing below.</p>}
      <JsonForm url="/api/tasks" extra={{ parentId }} submit="Add to the list" className="mt-4 space-y-3">
        <div><label className="label" htmlFor="tk-title">What needs doing?</label><input id="tk-title" name="title" className="field" required minLength={2} maxLength={160} placeholder="Collect the new spectacles" /></div>
        <div className="grid gap-3 sm:grid-cols-2"><div><label className="label" htmlFor="tk-who">Who will do it? (optional)</label><input id="tk-who" name="who" className="field" maxLength={80} /></div><div><label className="label" htmlFor="tk-due">By when? (optional)</label><input id="tk-due" name="dueOn" type="date" className="field" min={today} /></div></div>
      </JsonForm>
    </>
  );
}
