"use client";
import { useState } from "react";
import { CITIES, CITY_KEYS } from "@/lib/catalog";
import { JsonForm } from "./JsonForm";

export interface EventValues { id?: string; city: string; title: string; category: string; description: string | null; location: string; maxCapacity: number | null; hostId: string | null; date: string; time: string }

export function EventForm({ v, hosts, submit }: { v?: EventValues; hosts: { id: string; label: string }[]; submit: string }) {
  const id = v?.id ?? "new";
  const [key, setKey] = useState(0);
  const f = (n: string, l: string, extra: React.InputHTMLAttributes<HTMLInputElement> = {}) => <div><label className="label" htmlFor={`${n}-${id}`}>{l}</label><input id={`${n}-${id}`} name={n} className="field" {...extra} /></div>;
  return (
    <div onReset={() => setKey((k) => k + 1)}>
      <JsonForm key={v ? key : "add"} url={v ? `/api/admin/events/${v.id}` : "/api/admin/events"} method={v ? "PUT" : "POST"} numbers={["maxCapacity"]} submit={submit} done="Saved">
        <div className="grid gap-3 sm:grid-cols-2">
          {f("title", "Name", { required: true, defaultValue: v?.title })}
          {f("category", "Kind", { required: true, defaultValue: v?.category ?? "Walk" })}
          <div><label className="label" htmlFor={`city-${id}`}>City</label><select id={`city-${id}`} name="city" className="field" defaultValue={v?.city}>{CITY_KEYS.map((c) => <option key={c} value={c}>{CITIES[c].label}</option>)}</select></div>
          {f("location", "Where", { required: true, defaultValue: v?.location })}
          {f("date", "Date", { type: "date", required: true, defaultValue: v?.date })}
          {f("time", "Time (IST)", { type: "time", required: true, defaultValue: v?.time ?? "06:30" })}
          {f("maxCapacity", "Places (blank for no limit)", { type: "number", min: 1, max: 500, defaultValue: v?.maxCapacity ?? "" })}
          <div><label className="label" htmlFor={`host-${id}`}>Host</label><select id={`host-${id}`} name="hostId" className="field" defaultValue={v?.hostId ?? ""}><option value="">No host yet</option>{hosts.map((h) => <option key={h.id} value={h.id}>{h.label}</option>)}</select></div>
          <div className="sm:col-span-2"><label className="label" htmlFor={`d-${id}`}>About it</label><textarea id={`d-${id}`} name="description" rows={2} className="field" defaultValue={v?.description ?? ""} /></div>
        </div>
      </JsonForm>
    </div>
  );
}
