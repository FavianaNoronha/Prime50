"use client";
import { useRouter } from "next/navigation";

export function ParentSwitcher({ parents, current }: { parents: { id: string; name: string }[]; current: string }) {
  const router = useRouter();
  if (parents.length < 2) return null;
  return (
    <div role="group" aria-label="Member" className="flex flex-wrap gap-2">
      {parents.map((p) => (
        <button
          key={p.id} type="button" aria-pressed={p.id === current}
          className={`btn ${p.id === current ? "btn-primary" : "btn-quiet"}`}
          onClick={() => { document.cookie = `p50_parent=${p.id};path=/;max-age=31536000;samesite=lax`; router.refresh(); }}
        >
          {p.name}
        </button>
      ))}
    </div>
  );
}
