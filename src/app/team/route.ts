import { HttpError, rateLimit, visitorKey } from "@/lib/api";
import { BRAND } from "@/lib/catalog";
import { TEAM_COOKIE, TEAM_DAYS, inside, rightPassword, teamOn, teamPass } from "@/lib/team";

const safe = (s: string) => s.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
/** A page of its own, so nothing from the app is shown before the password. */
const page = (to: string, error = "", status = 200) => new Response(`<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex"><title>${safe(BRAND)} team</title>
<style>body{margin:0;background:#f5f8f4;color:#17211d;font:18px/1.5 system-ui,sans-serif}main{max-width:26rem;margin:0 auto;padding:3rem 1rem}h1{color:#0f6b5c;margin:0 0 .5rem}label{display:block;font-weight:600;margin:1.5rem 0 .4rem}input,button{box-sizing:border-box;width:100%;min-height:52px;font:inherit;border-radius:12px;padding:0 1rem}input{border:1px solid #7b8a84;background:#fff;color:inherit}button{margin-top:1rem;border:0;background:#0f6b5c;color:#fff;font-weight:700;cursor:pointer}:focus-visible{outline:3px solid #17211d;outline-offset:2px}[role=alert]{background:#fdecea;color:#8f1d14;font-weight:600;padding:.75rem;border-radius:10px}</style></head>
<body><main><h1>${safe(BRAND)}</h1><p>This is a test version for the team. The families in it are invented. Please do not add real people, health details or papers.</p>
<form method="post" action="/team"><input type="hidden" name="to" value="${safe(to)}"><label for="password">Team password</label><input id="password" name="password" type="password" autocomplete="current-password" required autofocus>
${error ? `<p role="alert">${safe(error)}</p>` : ""}<button>Open ${safe(BRAND)}</button></form></main></body></html>`, { status, headers: { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "no-store" } });
const go = (to: string, cookie?: string) => new Response(null, { status: 303, headers: { Location: to, ...(cookie && { "Set-Cookie": cookie }) } });

export async function GET(req: Request) {
  return teamOn() ? page(inside(new URL(req.url).searchParams.get("to"))) : go("/");
}
export async function POST(req: Request) {
  if (!teamOn()) return go("/");
  const form = await req.formData().catch(() => new FormData()), to = inside(String(form.get("to") ?? ""));
  try {
    rateLimit(`team:${visitorKey(req)}`, 10, 60_000);
    rateLimit("team", 60, 60_000);
  } catch (e) { if (e instanceof HttpError) return page(to, e.message, e.status); throw e; }
  if (!rightPassword(String(form.get("password") ?? ""))) return page(to, "That is not the team password.", 401);
  return go(to, `${TEAM_COOKIE}=${teamPass()}; Path=/; Max-Age=${TEAM_DAYS * 86400}; HttpOnly; SameSite=Lax${(process.env.APP_URL ?? "").startsWith("https") ? "; Secure" : ""}`);
}
