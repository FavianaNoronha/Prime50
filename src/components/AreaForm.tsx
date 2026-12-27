"use client";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { call } from "@/lib/client";
import { AREAS, AREA_KEYS } from "@/lib/staff-rules";
import { ErrorNote } from "./bits";

export function AreaForm({ id, name, areas }: { id: string; name: string; areas: string[] }) {
  const router = useRouter();
  const [error, setError] = useState("");
  const [saved, setSaved] = useState(false);
  return <form className="space-y-2" onSubmit={async (e) => { e.preventDefault(); setError(""); setSaved(false); try { await call(`/api/admin/staff/${id}`, "PATCH", { areas: new FormData(e.currentTarget).getAll("area") }); setSaved(true); router.refresh(); } catch (x) { setError((x as Error).message); } }}>
    <fieldset><legend className="sr-only">What {name} may open</legend><div className="flex flex-wrap gap-x-5">{AREA_KEYS.map((a) => <label key={a} className="flex min-h-11 cursor-pointer items-center gap-2"><input type="checkbox" name="area" value={a} defaultChecked={areas.includes(a)} className="size-5 accent-teal" />{AREAS[a].name}</label>)}</div></fieldset>
    <ErrorNote>{error}</ErrorNote><button className="btn btn-quiet">Save</button>{saved && <span role="status" className="ml-3 font-semibold text-teal">Saved</span>}</form>;
}
