"use client";
import { useState } from "react";
import { MapPin } from "lucide-react";
import { ActionButton } from "./ActionButton";
import { Dialog } from "./Dialog";
import { JsonForm } from "./JsonForm";

/** The member agrees to be seen on the map during visits. Off unless they type their name. */
export function LocationConsent({ parentId, name, by, at }: { parentId: string; name: string; by: string | null; at: string | null }) {
  const [open, setOpen] = useState(false);
  const url = `/api/parents/${parentId}/live-location`;
  if (at) return <div className="text-sm"><p className="flex gap-2"><MapPin size={19} className="shrink-0 text-teal" aria-hidden /> {by} agreed on {at} to be shown on the map during visits.</p><ActionButton url={url} data={{ on: false, by }} className="link mt-1 cursor-pointer text-sm">Turn this off</ActionButton></div>;
  return (
    <>
      <div className="card p-4"><p className="flex gap-2 font-semibold"><MapPin size={20} className="shrink-0 text-teal" aria-hidden /> See visits on a map</p><p className="mt-1 text-sm">You can already see a companion on their way. To see where {name} is during the visit, they need to agree.</p><button type="button" className="btn btn-quiet mt-3" onClick={() => setOpen(true)}>Read and agree</button></div>
      <Dialog open={open} onClose={() => setOpen(false)} title="Location during visits">
        <div className="space-y-3">
          <p>While a companion is with me, my family can see on a map where we are.</p>
          <p>Only the latest place is kept, never a history of where I went, and it is deleted when the visit ends. Nobody can see me on the map at any other time. I can turn this off whenever I like.</p>
          <JsonForm url={url} method="PATCH" extra={{ on: true }} submit="I agree"><label className="label" htmlFor="loc-by">Member types their full name</label><input id="loc-by" name="by" className="field" placeholder={name} required minLength={2} /></JsonForm>
        </div>
      </Dialog>
    </>
  );
}
