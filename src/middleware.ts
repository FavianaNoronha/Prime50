import { NextResponse, type NextRequest } from "next/server";
import { TEAM_COOKIE, isTeam, openToAll, teamOn } from "@/lib/team";

/** Only does something on the team's test version, where TEAM_PASSWORD is set. */
export function middleware(req: NextRequest) {
  if (!teamOn()) return NextResponse.next();
  const { pathname, search } = req.nextUrl;
  let res = NextResponse.next();
  if (!openToAll(pathname) && !isTeam(req.cookies.get(TEAM_COOKIE)?.value))
    res = pathname.startsWith("/api/") ? NextResponse.json({ error: "Please open the site and type the team password first." }, { status: 401 })
      : NextResponse.redirect(new URL(`/team?to=${encodeURIComponent(pathname + search)}`, process.env.APP_URL || req.url)); // the host's own address, because behind a proxy the request may say localhost
  res.headers.set("X-Robots-Tag", "noindex, nofollow");
  return res;
}
export const config = { runtime: "nodejs" };
