import "server-only";
import { createHash, randomBytes } from "node:crypto";
import { cookies } from "next/headers";
import { SignJWT, createRemoteJWKSet, jwtVerify } from "jose";
import { HttpError } from "./api";
import { DEMO_MODE } from "./catalog";

// Sign in with Google, the standard way: a one-time state, a nonce and a code verifier, so a reply cannot be forged or used twice.
const COOKIE = "p50_google", MIN = 10;
const keys = () => !!(process.env.GOOGLE_CLIENT_ID && process.env.GOOGLE_CLIENT_SECRET);
export const googleReal = keys;
export const googleReady = () => keys() || DEMO_MODE;
const secret = () => new TextEncoder().encode(`google:${process.env.JWT_SECRET}`);
const back = () => `${(process.env.APP_URL ?? "http://localhost:3000").replace(/\/$/, "")}/api/auth/google/callback`;
const rand = () => randomBytes(32).toString("base64url");
const certs = createRemoteJWKSet(new URL("https://www.googleapis.com/oauth2/v3/certs"));

export interface Trip { state: string; nonce: string; verifier: string; next?: string; link?: string; helper?: boolean }

/** Starts the trip and returns the address to send the browser to. */
export async function startGoogle(t: Pick<Trip, "next" | "link" | "helper">) {
  const trip: Trip = { ...t, state: rand(), nonce: rand(), verifier: rand() };
  (await cookies()).set(COOKIE, await new SignJWT({ ...trip }).setProtectedHeader({ alg: "HS256" }).setExpirationTime(`${MIN}m`).sign(secret()),
    { path: "/", httpOnly: true, sameSite: "lax", maxAge: MIN * 60, secure: (process.env.APP_URL ?? "").startsWith("https") });
  if (!keys()) return "/login/google";
  return `https://accounts.google.com/o/oauth2/v2/auth?${new URLSearchParams({
    client_id: process.env.GOOGLE_CLIENT_ID!, redirect_uri: back(), response_type: "code", scope: "openid email profile", state: trip.state, nonce: trip.nonce,
    code_challenge: createHash("sha256").update(trip.verifier).digest("base64url"), code_challenge_method: "S256", prompt: "select_account",
  })}`;
}
export async function endTrip(): Promise<Trip | null> {
  const jar = await cookies(), t = jar.get(COOKIE)?.value;
  jar.delete(COOKIE);
  try { return t ? ((await jwtVerify(t, secret(), { algorithms: ["HS256"] })).payload as unknown as Trip) : null; } catch { return null; }
}

/** Swaps Google's one-time code for who the person is. Everything in the reply is checked before it is believed. */
export async function askGoogle(code: string, trip: Trip) {
  const no = new HttpError(502, "Google did not confirm who you are. Please try again.");
  const r = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST", signal: AbortSignal.timeout(15_000), cache: "no-store",
    body: new URLSearchParams({ code, client_id: process.env.GOOGLE_CLIENT_ID!, client_secret: process.env.GOOGLE_CLIENT_SECRET!, redirect_uri: back(), grant_type: "authorization_code", code_verifier: trip.verifier }),
  }).catch(() => null);
  if (!r?.ok) { console.error("Google sign-in:", r?.status ?? "no answer"); throw no; }
  const { id_token } = (await r.json()) as { id_token?: string };
  try {
    const { payload: p } = await jwtVerify(id_token ?? "", certs, { audience: process.env.GOOGLE_CLIENT_ID!, issuer: ["https://accounts.google.com", "accounts.google.com"] });
    if (p.nonce !== trip.nonce || !p.sub || p.email_verified !== true || typeof p.email !== "string") throw no;
    return { googleId: p.sub, email: p.email.toLowerCase(), name: String(p.name ?? "").slice(0, 80) };
  } catch { throw no; }
}
