import { after } from "next/server";
import { HttpError, route } from "@/lib/api";
import { db } from "@/lib/db";
import { signedByMeta } from "@/lib/whatsapp";
import { parseInbound, type InStatus } from "@/lib/whatsapp-inbound";
import { receive } from "@/lib/whatsapp-inbox";

/** Meta checks once that this address is ours. */
export const GET = route(async (req) => {
  const q = new URL(req.url).searchParams, token = process.env.WHATSAPP_VERIFY_TOKEN;
  if (!token || q.get("hub.mode") !== "subscribe" || q.get("hub.verify_token") !== token) throw new HttpError(403, "Not allowed.");
  return new Response(q.get("hub.challenge") ?? "", { headers: { "Content-Type": "text/plain" } });
});

// A message never goes back from read to delivered, whatever order the news arrives in.
const BEFORE: Record<InStatus["status"], string[]> = { SENT: ["QUEUED"], DELIVERED: ["QUEUED", "SENT"], READ: ["QUEUED", "SENT", "DELIVERED"], FAILED: ["QUEUED", "SENT"] };

export const POST = route(async (req) => {
  const raw = await req.text();
  if (!signedByMeta(raw, req.headers.get("x-hub-signature-256"))) throw new HttpError(401, "Bad signature.");
  let json: unknown;
  try { json = JSON.parse(raw); } catch { throw new HttpError(400, "Not JSON."); }
  const { messages, statuses } = parseInbound(json);
  for (const s of statuses) await db.notificationLog.updateMany({ where: { providerId: s.id, status: { in: BEFORE[s.status] } }, data: { status: s.status, ...(s.error && { error: s.error }) } });
  // Meta wants a quick answer, so the reading happens afterwards, one message at a time and in order.
  if (messages.length) after(async () => { for (const m of messages) await receive(m); });
  return { ok: true };
});
