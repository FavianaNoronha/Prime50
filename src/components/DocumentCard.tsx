"use client";
import type { EmergencyVaultDoc } from "@prisma/client";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { FileText } from "lucide-react";
import { call } from "@/lib/client";
import { DOC_KEYS, docName, expiry } from "@/lib/doc-rules";
import { fmtDate } from "@/lib/format";
import { ActionButton } from "./ActionButton";
import { Dialog } from "./Dialog";
import { ErrorNote } from "./bits";

/** One form for adding and changing. The browser sends blanks too, so a date or note can be cleared. */
export function DocForm({ url, method, doc, submit, onDone }: { url: string; method: "POST" | "PATCH"; doc?: EmergencyVaultDoc; submit: string; onDone: () => void }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const id = doc?.id ?? "new";
  return (
    <form className="space-y-4" onSubmit={async (e) => {
      e.preventDefault();
      const f = new FormData(e.currentTarget);
      f.set("inEmergency", f.has("inEmergency") ? "true" : "false");
      setBusy(true); setError("");
      try { await call(url, method, f); router.refresh(); onDone(); } catch (err) { setError((err as Error).message); }
      setBusy(false);
    }}>
      <div className="grid gap-3 sm:grid-cols-2">
        <div><label className="label" htmlFor={`t-${id}`}>What is it?</label><select id={`t-${id}`} name="docType" className="field" defaultValue={doc?.docType ?? "PRESCRIPTION"}>{DOC_KEYS.map((k) => <option key={k} value={k}>{docName(k)}</option>)}</select></div>
        <div><label className="label" htmlFor={`n-${id}`}>Name</label><input id={`n-${id}`} name="title" className="field" required minLength={2} maxLength={120} defaultValue={doc?.title} placeholder="KMC blood report, March" /></div>
        <div className="sm:col-span-2"><label className="label" htmlFor={`f-${id}`}>{doc?.fileUrl ? "Replace the file (optional)" : "Photo or PDF (up to 8 MB)"}</label><input id={`f-${id}`} name="file" type="file" accept="image/jpeg,image/png,image/webp,application/pdf" className="field" /></div>
        <div><label className="label" htmlFor={`p-${id}`}>Policy or reference number</label><input id={`p-${id}`} name="providerOrPolicyNo" className="field" maxLength={120} defaultValue={doc?.providerOrPolicyNo ?? ""} /></div>
        <div><label className="label" htmlFor={`x-${id}`}>Runs out on (we remind you)</label><input id={`x-${id}`} name="expiresOn" type="date" className="field" defaultValue={doc?.expiresOn ?? ""} /></div>
        <div className="sm:col-span-2"><label className="label" htmlFor={`o-${id}`}>Notes</label><textarea id={`o-${id}`} name="notes" rows={2} className="field" maxLength={1000} defaultValue={doc?.notes ?? ""} /></div>
      </div>
      <label className="flex items-start gap-3"><input type="checkbox" name="inEmergency" className="mt-1 size-5 shrink-0 accent-teal" defaultChecked={doc?.inEmergency ?? false} /><span>Needed in an emergency<span className="block text-sm text-muted">Our emergency desk can open it, and so can the companion if a visit becomes an emergency.</span></span></label>
      <ErrorNote>{error}</ErrorNote>
      <button className="btn btn-primary" disabled={busy}>{busy ? "Saving" : submit}</button>
    </form>
  );
}

export function AddDocument({ parentId, name }: { parentId: string; name: string }) {
  const [open, setOpen] = useState(false);
  return <><button type="button" className="btn btn-primary" onClick={() => setOpen(true)}>Add a document</button><Dialog open={open} onClose={() => setOpen(false)} title={`Add for ${name}`}><p className="mb-4 rounded-lg bg-sage p-3 text-sm">Please cover the first 8 digits of an Aadhaar card, and never store a bank PIN.</p><DocForm url={`/api/parents/${parentId}/vault`} method="POST" submit="Save document" onDone={() => setOpen(false)} /></Dialog></>;
}

export function DocumentCard({ doc }: { doc: EmergencyVaultDoc }) {
  const [open, setOpen] = useState(false);
  const x = expiry(doc.expiresOn);
  return (
    <li className="flex gap-3 p-4">
      <FileText size={24} className="mt-0.5 shrink-0 text-teal" aria-hidden />
      <div className="min-w-0 flex-1">
        <p className="flex flex-wrap items-center gap-2"><strong className="break-words">{doc.title}</strong><span className="tag">{docName(doc.docType)}</span>{doc.inEmergency && <span className="tag tag-teal">For emergencies</span>}{doc.needsCheck && <span className="tag tag-clay">Please check</span>}{x.state === "expired" && <span className="tag tag-red">Ran out {fmtDate(doc.expiresOn!)}</span>}{x.state === "soon" && <span className="tag tag-clay">Runs out {fmtDate(doc.expiresOn!)}</span>}</p>
        {doc.providerOrPolicyNo && <p className="font-mono text-sm">{doc.providerOrPolicyNo}</p>}
        {doc.notes && <p className="mt-1 whitespace-pre-line text-sm">{doc.notes}</p>}
        <p className="mt-1 text-sm text-muted">Added {fmtDate(doc.createdAt)}{doc.addedByName && ` by ${doc.addedByName}`}{doc.addedVia === "WHATSAPP" && ", on WhatsApp"}.{x.state === "ok" && ` Valid until ${fmtDate(doc.expiresOn!)}.`}</p>
        <div className="mt-2 flex flex-wrap items-start gap-x-5 gap-y-1">
          {doc.fileUrl ? <a href={doc.fileUrl} target="_blank" rel="noreferrer" className="link">Open file</a> : null}
          <button type="button" className="link cursor-pointer" onClick={() => setOpen(true)}>{doc.needsCheck ? "Check details" : doc.fileUrl ? "Change or replace" : "Add file or change"}</button>
          <ActionButton url={`/api/documents/${doc.id}`} method="DELETE" confirm={`Delete "${doc.title}"? The file is removed for good.`} className="link cursor-pointer">Delete</ActionButton>
        </div>
      </div>
      <Dialog open={open} onClose={() => setOpen(false)} title="Change document"><DocForm url={`/api/documents/${doc.id}`} method="PATCH" doc={doc} submit="Save changes" onDone={() => setOpen(false)} /></Dialog>
    </li>
  );
}
