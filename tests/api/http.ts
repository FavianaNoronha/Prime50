import assert from "node:assert/strict";
import path from "node:path";
import { PrismaClient } from "@prisma/client";

export const API_PORT = 3100;
const BASE = `http://localhost:${API_PORT}`;
/** Reads the test server's own database, to check what was really stored. */
export const db = new PrismaClient({ datasourceUrl: process.env.TEST_DATABASE_URL ?? `file:${path.resolve("tests/.tmp/api/test.db")}` });

// eslint-disable-next-line @typescript-eslint/no-explicit-any -- replies are checked by the assertions
export type Json = any;
export interface Go {
  (path: string, method?: string, data?: unknown): Promise<{ status: number; json: Json; text: string; location: string | null }>;
  ok: (path: string, method?: string, data?: unknown) => Promise<Json>;
}

/** One person's browser: keeps its own cookies. */
export function agent(): Go {
  const jar: Record<string, string> = {};
  const go = (async (url, method = "GET", data) => {
    const form = data instanceof FormData;
    const res = await fetch(BASE + url, {
      method, redirect: "manual", body: data ? (form ? data : JSON.stringify(data)) : undefined,
      headers: { cookie: Object.entries(jar).map(([k, v]) => `${k}=${v}`).join("; "), ...(data && !form ? { "Content-Type": "application/json" } : {}) },
    });
    for (const c of res.headers.getSetCookie()) { const [k, ...v] = c.split(";")[0].split("="); jar[k] = v.join("="); }
    const text = await res.text();
    let json: Json = null;
    try { json = JSON.parse(text); } catch { /* a page, not JSON */ }
    return { status: res.status, json, text, location: res.headers.get("location") };
  }) as Go;
  go.ok = async (...a) => {
    const r = await go(...a);
    assert.ok(r.status < 300, `${a[1] ?? "GET"} ${a[0]} gave ${r.status} ${r.json?.error ?? r.location ?? ""}`);
    return r.json ?? r.text;
  };
  return go;
}
export const as = async (who: string) => { const a = agent(); await a.ok("/api/auth/demo-switch", "POST", { email: `${who}@demo.prime50.in` }); return a; };
export const pages = (go: Go, list: string[]) => Promise.all(list.map(async (p) => { const t = await go.ok(p); assert.ok(!/Something went wrong|Application error/.test(t), `${p} shows an error`); }));
export const day = (n: number) => new Date(Date.now() + n * 864e5 + 5.5 * 36e5).toISOString().slice(0, 10);
