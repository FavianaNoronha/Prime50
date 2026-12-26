"use client";
import { BRAND } from "@/lib/catalog";
import { useState } from "react";
import { FileCheck2, FileWarning } from "lucide-react";
import { Dialog } from "./Dialog";
import { JsonForm } from "./JsonForm";

export function Consent({ parentId, name, signed, by, at }: { parentId: string; name: string; signed: boolean; by: string | null; at: string | null }) {
  const [open, setOpen] = useState(false);
  if (signed) return <p className="flex gap-2 text-sm"><FileCheck2 size={19} className="shrink-0 text-teal" aria-hidden /> Emergency consent signed by {by ?? name}{at && ` on ${at}`}</p>;
  return (
    <>
      <div className="rounded-[14px] bg-clay-soft p-4"><p className="flex gap-2 font-semibold"><FileWarning size={20} className="shrink-0 text-clay" aria-hidden /> Emergency consent not signed</p><p className="mt-1 text-sm">Without it, a companion cannot help with admission forms.</p><button type="button" className="btn btn-quiet mt-3" onClick={() => setOpen(true)}>Read and sign</button></div>
      <Dialog open={open} onClose={() => setOpen(false)} title="Emergency consent">
        <div className="space-y-3">
          <p>If I am taken to hospital, a {BRAND} companion may help with admission and insurance forms, share my member card details with the hospital, and contact my family.</p>
          <p>Companions cannot consent to treatment, surgery or a change of medicine. Those decisions stay with me, my family and my doctors. I can withdraw this at any time.</p>
          <JsonForm url={`/api/parents/${parentId}/consent`} method="PATCH" extra={{ signed: true }} submit="I agree">
            <label className="label" htmlFor="signedBy">Member types their full name</label><input id="signedBy" name="signedBy" className="field" placeholder={name} required minLength={2} />
          </JsonForm>
        </div>
      </Dialog>
    </>
  );
}
