"use client";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { call } from "@/lib/client";
import { ErrorNote } from "./bits";

export function CarePick({ parentId, member, current, team }: { parentId: string; member: string; current: string | null; team: { id: string; name: string }[] }) {
  const router = useRouter();
  const [error, setError] = useState("");
  return <span className="max-w-full"><select aria-label={`Care manager for ${member}`} className="field w-auto max-w-full" value={current ?? ""} onChange={async (e) => { setError(""); try { await call("/api/admin/care", "PATCH", { parentId, careManagerId: e.target.value || null }); router.refresh(); } catch (x) { setError((x as Error).message); } }}><option value="">Nobody chosen</option>{team.map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}</select><ErrorNote>{error}</ErrorNote></span>;
}
