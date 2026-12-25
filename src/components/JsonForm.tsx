"use client";
import { useRouter } from "next/navigation";
import { useRef, useState, type ReactNode } from "react";
import { call } from "@/lib/client";
import { ErrorNote } from "./bits";

/** Submits its fields to an API. Fields listed in `numbers` go as numbers, `lists` as arrays, and blanks are left out. */
export function JsonForm({ url, method = "POST", extra, numbers = [], lists = [], multipart, children, submit, done, then, className = "space-y-3" }: {
  url: string; method?: string; extra?: Record<string, unknown>; numbers?: string[]; lists?: string[]; multipart?: boolean; children: ReactNode; submit: string; done?: string; then?: string; className?: string;
}) {
  const router = useRouter();
  const ref = useRef<HTMLFormElement>(null);
  const [state, setState] = useState<"idle" | "busy" | "done">("idle");
  const [error, setError] = useState("");
  return (
    <form
      ref={ref} className={className}
      onSubmit={async (e) => {
        e.preventDefault();
        setState("busy");
        setError("");
        const f = new FormData(e.currentTarget);
        const data: Record<string, unknown> = { ...extra };
        for (const [k, v] of f.entries()) if (typeof v === "string" && v.trim() !== "" && !lists.includes(k)) data[k] = numbers.includes(k) ? Number(v) : v;
        for (const k of lists) data[k] = f.getAll(k);
        try {
          await call(url, method, multipart ? f : data);
          ref.current?.reset();
          setState("done");
          if (then) router.push(then);
          router.refresh();
        } catch (err) {
          setError((err as Error).message);
          setState("idle");
        }
      }}
    >
      {children}
      <ErrorNote>{error}</ErrorNote>
      {state === "done" && done && <p role="status" className="font-semibold text-teal">{done}</p>}
      <button className="btn btn-primary" disabled={state === "busy"}>{state === "busy" ? "Saving" : submit}</button>
    </form>
  );
}
