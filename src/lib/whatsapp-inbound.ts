// Reads Meta's webhook body. No database access, so it can be unit tested.
export interface InMessage { id: string; from: string; kind: string; text: string; mediaId: string | null; filename: string | null }
export interface InStatus { id: string; status: "SENT" | "DELIVERED" | "READ" | "FAILED"; error: string | null }

/* eslint-disable @typescript-eslint/no-explicit-any -- the shape is checked field by field below */
export function parseInbound(json: any): { messages: InMessage[]; statuses: InStatus[] } {
  const messages: InMessage[] = [], statuses: InStatus[] = [];
  const arr = (x: unknown): any[] => (Array.isArray(x) ? x : []);
  for (const v of arr(json?.entry).flatMap((e) => arr(e?.changes)).filter((c) => c?.field === "messages").map((c) => c.value)) {
    for (const m of arr(v?.messages)) {
      if (typeof m?.id !== "string" || typeof m?.from !== "string") continue;
      const media = m.type === "image" ? m.image : m.type === "document" ? m.document : null;
      messages.push({ id: m.id, from: m.from.replace(/\D/g, ""), kind: String(m.type), text: String(m.text?.body ?? media?.caption ?? "").slice(0, 4000), mediaId: media?.id ?? null, filename: media?.filename ?? null });
    }
    for (const s of arr(v?.statuses)) {
      const status = ({ sent: "SENT", delivered: "DELIVERED", read: "READ", failed: "FAILED" } as const)[String(s?.status) as "sent"];
      if (typeof s?.id === "string" && status) statuses.push({ id: s.id, status, error: s.errors?.[0]?.title ?? null });
    }
  }
  return { messages, statuses };
}

export const LINK_WORD = "PRIME50";
export const findCode = (text: string) => text.match(new RegExp(`\\b${LINK_WORD}[ -]([A-Z2-9]{8})\\b`, "i"))?.[1]?.toUpperCase() ?? null;
