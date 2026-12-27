import { NextResponse } from "next/server";
import { HttpError, rateLimit, route, visitorKey } from "@/lib/api";
import { askGoogle, endTrip, googleReal } from "@/lib/google";
import { arrive } from "@/lib/google-arrive";

const go = (to: string) => new NextResponse(null, { status: 303, headers: { Location: to } });

/** Where Google sends people back. Problems are shown on the sign-in page, not as code. */
export const GET = route(async (req) => {
  if (!googleReal()) throw new HttpError(404, "Not found.");
  const q = new URL(req.url).searchParams, trip = await endTrip();
  try {
    rateLimit(`google:${visitorKey(req)}`, 30, 60_000);
    const code = q.get("code");
    if (q.get("error")) return go("/login");
    if (!trip || !code || q.get("state") !== trip.state) throw new HttpError(400, "That took too long, or was started in another window. Please try again.");
    return go(await arrive(await askGoogle(code, trip), trip));
  } catch (e) {
    if (!(e instanceof HttpError)) throw e;
    return go(`/login?problem=${encodeURIComponent(e.message)}`);
  }
});
