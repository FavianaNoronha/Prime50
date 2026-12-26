import "server-only";
import { createHmac, timingSafeEqual } from "node:crypto";
import { db } from "./db";

// Meta's WhatsApp Business Cloud API. With no keys set nothing is contacted and messages stay in the app.
// The live paths follow Meta's documentation but have not been run against a real account yet.
// Meta lets a business write first only with an approved template. Free text works for 24 hours after the person writes to us.
const GRAPH = () => `https://graph.facebook.com/${process.env.WHATSAPP_API_VERSION || "v27.0"}`;
const auth = () => ({ Authorization: `Bearer ${process.env.WHATSAPP_TOKEN}` });
export const whatsappLive = () => !!(process.env.WHATSAPP_TOKEN && process.env.WHATSAPP_PHONE_NUMBER_ID);

export const digits = (phone: string) => phone.replace(/\D/g, "");
/** Template values may not hold line breaks or long gaps. */
export const templateText = (body: string) => body.replace(/\s+/g, " ").trim().slice(0, 900);

export function messagePayload(to: string, body: string, windowOpen: boolean) {
  const base = { messaging_product: "whatsapp", recipient_type: "individual", to };
  if (windowOpen) return { ...base, type: "text", text: { preview_url: false, body: body.slice(0, 4000) } };
  return {
    ...base, type: "template",
    template: {
      name: process.env.WHATSAPP_TEMPLATE || "prime50_update", language: { code: process.env.WHATSAPP_TEMPLATE_LANG || "en" },
      components: [{ type: "body", parameters: [{ type: "text", text: templateText(body) }] }],
    },
  };
}

/** Sends one logged message, and writes down what WhatsApp said. Never throws: a message must not undo a booking. */
export async function deliver(logId: string, to: string, body: string, lastInboundAt: Date | null, patience = 10_000) {
  try {
    const open = !!lastInboundAt && Date.now() - lastInboundAt.getTime() < 24 * 3600_000 - 60_000;
    const res = await fetch(`${GRAPH()}/${process.env.WHATSAPP_PHONE_NUMBER_ID}/messages`, {
      method: "POST", headers: { ...auth(), "Content-Type": "application/json" }, body: JSON.stringify(messagePayload(to, body, open)), signal: AbortSignal.timeout(patience),
    });
    const json = (await res.json().catch(() => ({}))) as { messages?: { id: string }[]; error?: { message?: string } };
    const id = json.messages?.[0]?.id;
    await db.notificationLog.update({ where: { id: logId }, data: res.ok && id ? { status: "SENT", providerId: id } : { status: "FAILED", error: (json.error?.message ?? `HTTP ${res.status}`).slice(0, 300) } });
    return res.ok && !!id;
  } catch (e) {
    await db.notificationLog.update({ where: { id: logId }, data: { status: "FAILED", error: (e as Error).message.slice(0, 300) } }).catch(() => {});
    return false;
  }
}

/** An answer to someone who has just written to us, so it needs no template. */
export async function reply(to: string, body: string) {
  if (!whatsappLive()) return;
  await fetch(`${GRAPH()}/${process.env.WHATSAPP_PHONE_NUMBER_ID}/messages`, { method: "POST", headers: { ...auth(), "Content-Type": "application/json" }, body: JSON.stringify(messagePayload(to, body, true)), signal: AbortSignal.timeout(10_000) })
    .then((r) => { if (!r.ok) console.error("WhatsApp reply failed:", r.status); }, (e: Error) => console.error("WhatsApp reply failed:", e.message));
}

/** Only Meta knows the app secret, so a matching signature proves the call is theirs. */
export function signedByMeta(raw: string, header: string | null) {
  const secret = process.env.WHATSAPP_APP_SECRET;
  if (!secret || !header?.startsWith("sha256=")) return false;
  const want = createHmac("sha256", secret).update(raw).digest(), got = Buffer.from(header.slice(7), "hex");
  return want.length === got.length && timingSafeEqual(want, got);
}

/** Fetches a file someone sent. The first call gives a short-lived address, the second the file. */
export async function fetchMedia(id: string, name: string) {
  const meta = await fetch(`${GRAPH()}/${encodeURIComponent(id)}`, { headers: auth(), signal: AbortSignal.timeout(10_000) });
  if (!meta.ok) throw new Error(`WhatsApp media ${meta.status}`);
  const { url, file_size } = (await meta.json()) as { url: string; file_size?: number };
  const host = new URL(url).hostname;
  // Our token goes with this request, so it may only go to Meta.
  if (!/(^|\.)(facebook\.com|fbcdn\.net|fbsbx\.com|whatsapp\.net)$/.test(host)) throw new Error("Unexpected media address");
  if ((file_size ?? 0) > 8 * 1024 * 1024) throw new Error("TOO_BIG");
  const res = await fetch(url, { headers: auth(), signal: AbortSignal.timeout(20_000) });
  if (!res.ok) throw new Error(`WhatsApp file ${res.status}`);
  return new File([await res.arrayBuffer()], name);
}
