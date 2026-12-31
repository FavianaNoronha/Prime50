import { tellFault } from "./faults";
import "server-only";
import { NextResponse } from "next/server";
import { ZodError, type ZodType } from "zod";
import type { Role } from "@prisma/client";
import { getUser, keepSession } from "./auth";

export class HttpError extends Error {
  constructor(public status: number, message: string) {
    super(message);
  }
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any -- Next types params differently for every route
type Ctx = { params: Promise<any> };

/** Wraps a route: plain objects become JSON, known errors become clear messages, the rest a logged 500. */
export function route(fn: (req: Request, params: Record<string, string>) => Promise<unknown>) {
  return async (req: Request, ctx: Ctx) => {
    try {
      const out = await fn(req, (await ctx.params) ?? {});
      return out instanceof Response ? out : NextResponse.json(out ?? { ok: true });
    } catch (e) {
      if (e instanceof HttpError) return NextResponse.json({ error: e.message }, { status: e.status });
      if (e instanceof ZodError) {
        const i = e.issues[0];
        return NextResponse.json({ error: i ? `${i.path.join(".") || "Request"}: ${i.message}` : "Invalid request" }, { status: 400 });
      }
      console.error(e);
      await tellFault(req.method, new URL(req.url).pathname);
      return NextResponse.json({ error: "Something went wrong on our side. Please try again." }, { status: 500 });
    }
  };
}

export async function requireUser(...roles: Role[]) {
  const user = await getUser();
  if (!user) throw new HttpError(401, "Please sign in first.");
  if (roles.length && !roles.includes(user.role)) throw new HttpError(403, "Your account cannot do this.");
  await keepSession(user);
  return user;
}

export async function body<T>(req: Request, schema: ZodType<T>): Promise<T> {
  let raw: unknown;
  try {
    raw = await req.json();
  } catch {
    throw new HttpError(400, "The request was not valid JSON.");
  }
  return schema.parse(raw);
}

/** Accepts plain JSON, or a form with the JSON in a "data" field and files beside it. */
export async function bodyWithFiles<T>(req: Request, schema: ZodType<T>) {
  if (!req.headers.get("content-type")?.includes("multipart/form-data")) return { data: await body(req, schema), file: () => null };
  const form = await req.formData();
  let raw: unknown;
  try {
    raw = JSON.parse(String(form.get("data") ?? "{}"));
  } catch {
    throw new HttpError(400, "The request was not valid JSON.");
  }
  return { data: schema.parse(raw), file: (name: string) => { const f = form.get(name); return f instanceof File && f.size ? f : null; } };
}

/** Tells visitors without an account apart, for limits only. The host puts the address in this header. */
export const visitorKey = (req: Request) => req.headers.get("x-forwarded-for")?.split(",")[0].trim().slice(0, 60) || "local";

// Per-process limiter. Enough for one server; move to Redis when running several.
const hits = new Map<string, number[]>();
export function rateLimit(bucket: string, max: number, windowMs: number) {
  const now = Date.now();
  const recent = (hits.get(bucket) ?? []).filter((t) => now - t < windowMs);
  if (recent.length >= max) throw new HttpError(429, "Too many tries. Please wait a minute.");
  recent.push(now);
  hits.set(bucket, recent);
  if (hits.size > 5000) hits.clear();
}
