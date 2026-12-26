"use client";
import { BRAND } from "@/lib/catalog";
import { useRouter } from "next/navigation";
import { useRef, useState } from "react";
import { Paperclip, Send } from "lucide-react";
import { call } from "@/lib/client";
import { ErrorNote } from "./bits";

/** Connects a phone by asking it to send us a short code, which proves whose phone it is. */
export function ConnectPhone({ parentId, label }: { parentId?: string; label: string }) {
  const [r, setR] = useState<{ text: string; url: string | null } | null>(null);
  const [error, setError] = useState("");
  if (r) return (
    <div className="space-y-2 rounded-[14px] border border-line p-4"><p>From that phone, send this message to {BRAND} on WhatsApp within 30 minutes:</p><p className="font-mono text-xl font-semibold">{r.text}</p>{r.url ? <a className="btn btn-primary" href={r.url} target="_blank" rel="noreferrer">Open WhatsApp</a> : <p className="text-sm text-muted">{BRAND}&rsquo;s WhatsApp number is not set up yet, so this will work once it is.</p>}</div>
  );
  return <><button type="button" className="btn btn-quiet" onClick={async () => { setError(""); try { setR(await call("/api/whatsapp/link", "POST", { parentId })); } catch (e) { setError((e as Error).message); } }}>{label}</button><ErrorNote>{error}</ErrorNote></>;
}

const TRY = ["Your Aadhaar parcel is seized. Join Skype video call with CBI officer immediately or you will be arrested.", "Hello"];

/** The practice chat: the same answers WhatsApp would give, for this account's own family. */
export function PracticeChat() {
  const router = useRouter();
  const [chat, setChat] = useState<{ me: boolean; text: string }[]>([]);
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const file = useRef<HTMLInputElement>(null);
  const [picked, setPicked] = useState("");
  const send = async (words: string) => {
    const f = file.current?.files?.[0];
    if (!words.trim() && !f) return;
    const form = new FormData();
    form.set("text", words);
    if (f) form.set("file", f);
    setChat((c) => [...c, { me: true, text: [f && `📎 ${f.name}`, words].filter(Boolean).join("\n") }]);
    setText(""); setPicked(""); setBusy(true);
    if (file.current) file.current.value = "";
    try { const r = await call<{ reply: string }>("/api/whatsapp/simulate", "POST", form); setChat((c) => [...c, { me: false, text: r.reply }]); router.refresh(); }
    catch (e) { setChat((c) => [...c, { me: false, text: (e as Error).message }]); }
    setBusy(false);
  };
  return (
    <div>
      <div role="log" aria-label="Practice chat" className="min-h-40 space-y-3 rounded-[14px] bg-[#e9ede6] p-4">
        {!chat.length && <p className="text-sm text-muted">Nothing sent yet. Attach a prescription or lab report, or paste a message that worries you.</p>}
        {chat.map((m, i) => <p key={i} className={`max-w-[85%] whitespace-pre-line break-words rounded-xl px-4 py-2.5 ${m.me ? "ml-auto rounded-tr-sm bg-[#d5efdc]" : "rounded-tl-sm bg-white"}`}>{m.text.split(/(https?:\/\/\S+)/).map((t, j) => (j % 2 ? <a key={j} className="link" href={t} target="_blank" rel="noreferrer">{t.length > 48 ? "Open the link" : t}</a> : t))}</p>)}
        {busy && <p className="text-sm text-muted">Reading</p>}
      </div>
      <form className="mt-3 flex items-end gap-2" onSubmit={(e) => { e.preventDefault(); void send(text); }}>
        <label className="btn btn-quiet !px-3 cursor-pointer" title="Attach a photo or PDF"><Paperclip size={20} aria-hidden /><span className="sr-only">Attach a photo or PDF</span><input ref={file} type="file" className="sr-only" accept="image/jpeg,image/png,image/webp,application/pdf" onChange={(e) => setPicked(e.target.files?.[0]?.name ?? "")} /></label>
        <input aria-label="Message" className="field min-w-0 flex-1" value={text} onChange={(e) => setText(e.target.value)} placeholder={picked || "Message"} />
        <button className="btn btn-primary !px-3" disabled={busy} aria-label="Send"><Send size={20} aria-hidden /></button>
      </form>
      {picked && <p className="mt-1 text-sm">Attached: {picked}</p>}
      {!chat.length && <p className="mt-3 text-sm">Try: {TRY.map((t) => <button key={t} type="button" className="link mr-4 cursor-pointer" onClick={() => void send(t)}>{t.length > 40 ? "a fake police message" : `“${t}”`}</button>)}</p>}
    </div>
  );
}
