// The test version online is only for the team. With TEAM_PASSWORD set, nothing opens until it has been typed once on that device.
import { createHash, createHmac, timingSafeEqual } from "node:crypto";

export const TEAM_COOKIE = "p50_team", TEAM_DAYS = 30;
const same = (a: string, b: string) => timingSafeEqual(createHash("sha256").update(a).digest(), createHash("sha256").update(b).digest());
export const teamOn = () => !!process.env.TEAM_PASSWORD?.trim();
/** Tied to the password, so a new password shuts out everyone who only knew the old one. */
export const teamPass = () => createHmac("sha256", process.env.JWT_SECRET ?? "").update(`team:${process.env.TEAM_PASSWORD?.trim()}`).digest("base64url");
export const isTeam = (cookie?: string) => !teamOn() || (!!cookie && same(cookie, teamPass()));
export const rightPassword = (typed: string) => teamOn() && same(typed.trim(), process.env.TEAM_PASSWORD!.trim());
/** What a phone or the host needs before the password. None of it says anything about a member. */
export const openToAll = (p: string) => /^\/(team|api\/health|_next\/static\/.+|manifest\.webmanifest|icon\.svg|icon-(192|512)\.png|offline\.html|sw\.js|robots\.txt)$/.test(p);
/** Only an address inside this site, so the password page cannot send anyone elsewhere. */
export const inside = (to: string | null) => (to && /^\/(?![/\\])[^\\\s]*$/.test(to) ? to : "/");
