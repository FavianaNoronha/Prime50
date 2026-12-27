"use client";
import { useState } from "react";
import type { City } from "@prisma/client";
import { CITIES, CITY_KEYS } from "@/lib/catalog";
import { PILOT, type Point } from "@/lib/zones";
import { PinPicker } from "./HomePin";
import { JsonForm } from "./JsonForm";

const Choice = ({ id, name, label }: { id: string; name: string; label: string }) => <div><label className="label" htmlFor={`${name}-${id}`}>{label}</label><select id={`${name}-${id}`} name={name} className="field" defaultValue="" required><option value="" disabled>Ask them</option><option value="yes">Yes</option><option value="no">No</option></select></div>;

/** Filled in while on the phone with the emergency desk. */
export function ConfirmHospital({ id, city, placed }: { id: string; city: City; placed: boolean }) {
  const [open, setOpen] = useState(false), [at, setAt] = useState<Point | null>(null);
  if (!open) return <button type="button" className="btn btn-quiet" onClick={() => setOpen(true)}>I have rung them</button>;
  return (
    <JsonForm url={`/api/admin/hospitals/${id}`} method="PUT" extra={at ? { ...at } : undefined} submit="Save as checked">
      <div className="grid gap-3 sm:grid-cols-2">
        <div><label className="label" htmlFor={`er-${id}`}>Number that reached the emergency desk</label><input id={`er-${id}`} name="erPhone" type="tel" className="field" required /></div>
        <div><label className="label" htmlFor={`am-${id}`}>Their ambulance number, if they have one</label><input id={`am-${id}`} name="ambulancePhone" type="tel" className="field" /></div>
        <Choice id={id} name="hasIcu" label="ICU open day and night?" /><Choice id={id} name="hasCathLab" label="Cath lab for heart attacks?" />
        <div className="sm:col-span-2"><label className="label" htmlFor={`sp-${id}`}>Who answered</label><input id={`sp-${id}`} name="spokeTo" className="field" required minLength={2} maxLength={80} /></div>
      </div>
      {!placed && <><p className="font-semibold">Where is the emergency entrance?</p><PinPicker city={city} at={at} onPick={setAt} name="hospital" /></>}
    </JsonForm>
  );
}
export function AddHospital() {
  const [open, setOpen] = useState(false), [at, setAt] = useState<Point | null>(null), [city, setCity] = useState<City>(PILOT.city);
  if (!open) return <button type="button" className="btn btn-quiet" onClick={() => setOpen(true)}>Add a hospital</button>;
  return (
    <div className="card p-5"><JsonForm url="/api/admin/hospitals" extra={{ ...at }} submit="Add it"><p>It shows in an SOS only after someone has rung it.</p>
      <div className="grid gap-3 sm:grid-cols-2"><div><label className="label" htmlFor="ah-n">Name</label><input id="ah-n" name="name" className="field" required minLength={3} /></div><div><label className="label" htmlFor="ah-c">Area</label><select id="ah-c" name="city" className="field" value={city} onChange={(e) => setCity(e.target.value as City)}>{CITY_KEYS.map((c) => <option key={c} value={c}>{CITIES[c].label}</option>)}</select></div><div><label className="label" htmlFor="ah-a">Address</label><input id="ah-a" name="address" className="field" required minLength={5} /></div><div><label className="label" htmlFor="ah-u">Their own web page</label><input id="ah-u" name="sourceUrl" type="url" className="field" required /></div></div>
      <PinPicker city={city} at={at} onPick={setAt} name="hospital" /></JsonForm></div>
  );
}
