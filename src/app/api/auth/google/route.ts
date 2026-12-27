import { NextResponse } from "next/server";
import { HttpError, rateLimit, requireUser, route, visitorKey } from "@/lib/api";
import { googleReady, startGoogle } from "@/lib/google";
import { safeNext } from "@/lib/google-arrive";

const go = (to: string) => new NextResponse(null, { status: 303, headers: { Location: to } });

export const GET = route(async (req) => {
  if (!googleReady()) throw new HttpError(404, "Signing in with Google is not open yet.");
  rateLimit(`google:${visitorKey(req)}`, 30, 60_000);
  const q = new URL(req.url).searchParams;
  return go(await startGoogle({ next: safeNext(q.get("next")), helper: q.get("as") === "helper" || undefined, link: q.get("add") ? (await requireUser()).id : undefined }));
});
