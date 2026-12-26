import { BRAND } from "@/lib/catalog";
import "server-only";
import { randomInt } from "node:crypto";
import type { ParentProfile, User, WhatsappLink } from "@prisma/client";
import { detectIntent } from "./ai/intent";
import { readDocument, type ReadDoc } from "./ai/read-doc";
import { analyzeScam } from "./ai/scam";
import { recordScamCheck } from "./ai/tools";
import { HttpError, rateLimit } from "./api";
import { db } from "./db";
import { DOC_TYPES, hasFullId, maskIds } from "./doc-rules";
import { addDocument } from "./documents";
import { firstName, parseJson } from "./format";
import { proposeMedicines } from "./med-changes";
import { notifyOps } from "./notifications";
import { LINK_MINUTES, signedFileUrl } from "./signed-link";
import { readUpload, removeUpload, saveUpload } from "./storage";
import { fetchMedia, reply } from "./whatsapp";
import { LINK_WORD, findCode, type InMessage } from "./whatsapp-inbound";

const LETTERS = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
const PRIVACY = "Please never send bank PINs, OTPs or a full Aadhaar number here. A masked ID is fine.";
const HELP = `Send me a photo or PDF of a prescription, lab report or insurance card and I will file it. Forward any message that worries you and I will check if it is a scam. ${PRIVACY}`;
const UNKNOWN = `Namaste! This number is not linked to a ${BRAND} family yet, so I cannot file anything from it. Please sign in to ${BRAND}, open WhatsApp in the menu and tap Connect.`;
export const mayWrite = (u: Pick<User, "role">) => u.role === "PAYER" || u.role === "PARENT";

export type Sender = WhatsappLink & { user: User };
interface Waiting { fileUrl: string; read: ReadDoc }

/** Starts linking a phone. The code has to arrive from that phone, which proves whose it is. */
export async function startLink(user: User, parentId: string | null) {
  await db.whatsappLink.deleteMany({ where: { userId: user.id, parentId, phone: null, code: { not: null } } });
  const code = Array.from({ length: 8 }, () => LETTERS[randomInt(LETTERS.length)]).join("");
  await db.whatsappLink.create({ data: { userId: user.id, parentId, code, codeExpiresAt: new Date(Date.now() + 30 * 60_000) } });
  return { code, text: `${LINK_WORD} ${code}` };
}

async function finishLink(from: string, code: string) {
  const link = await db.whatsappLink.findUnique({ where: { code }, include: { parent: true, user: true } });
  if (!link || !link.codeExpiresAt || link.codeExpiresAt < new Date()) return `That code has run out. Please tap Connect in ${BRAND} again for a new one.`;
  await db.$transaction([
    db.whatsappLink.deleteMany({ where: { id: { not: link.id }, OR: [{ phone: from }, { userId: link.userId, parentId: link.parentId, phone: { not: null } }] } }),
    db.whatsappLink.update({ where: { id: link.id }, data: { phone: from, code: null, codeExpiresAt: null, linkedAt: new Date(), lastInboundAt: new Date() } }),
  ]);
  return `Connected! Namaste ${firstName(link.parent?.fullName ?? link.user.name)} ji. ${mayWrite(link.user) ? HELP : "You will get your visit messages here."} Send STOP at any time to disconnect.`;
}

/** Everything that arrives from a phone goes through here. Returns the answer to send back. */
export async function handleInbound(m: InMessage): Promise<{ outcome: string; text: string | null }> {
  const code = findCode(m.text);
  if (code) {
    try { rateLimit(`wa-code:${m.from}`, 8, 3600_000); } catch { return { outcome: "LIMITED", text: null }; }
    return { outcome: "LINK", text: await finishLink(m.from, code) };
  }
  const sender = await db.whatsappLink.findUnique({ where: { phone: m.from }, include: { user: true } });
  if (!sender) {
    // One polite answer an hour, so nobody can use us to pester a number.
    try { rateLimit(`wa-unknown:${m.from}`, 1, 3600_000); } catch { return { outcome: "UNKNOWN", text: null }; }
    return { outcome: "UNKNOWN", text: UNKNOWN };
  }
  await db.whatsappLink.update({ where: { id: sender.id }, data: { lastInboundAt: new Date() } });
  try { rateLimit(`wa:${m.from}`, 30, 10 * 60_000); } catch { return { outcome: "LIMITED", text: "That is a lot at once! Please wait a few minutes and send the rest." }; }
  let file: File | null = null;
  if (m.mediaId) {
    try { file = await fetchMedia(m.mediaId, m.filename ?? "file"); } catch (e) {
      return { outcome: "NO_FILE", text: (e as Error).message === "TOO_BIG" ? "That file is over 8 MB. Could you send a smaller one?" : "I could not open that file. Could you send it once more?" };
    }
  }
  return answer(sender, { text: m.text, file, kind: m.kind });
}

const membersOf = (s: Sender): Promise<ParentProfile[]> =>
  db.parentProfile.findMany({ where: s.parentId ? { id: s.parentId } : s.user.role === "PARENT" ? { userId: s.userId } : { payerId: s.userId }, orderBy: { createdAt: "asc" } });

/** The one member whose first name or relation appears in the text, if there is exactly one. */
export function whoIsMeant<T extends Pick<ParentProfile, "fullName" | "relation">>(text: string, members: T[]): T | null {
  const words = new Set(text.toLowerCase().split(/[^\p{L}]+/u));
  const same: Record<string, string[]> = { mother: ["mother", "mom", "mum", "mummy", "amma", "maa", "aai"], father: ["father", "dad", "papa", "appa", "pappa", "baba"] };
  const hits = members.filter((p) => words.has(firstName(p.fullName).toLowerCase()) || (same[p.relation.toLowerCase()] ?? []).some((w) => words.has(w)));
  return hits.length === 1 ? hits[0] : null;
}

const appUrl = () => process.env.APP_URL ?? "http://localhost:3000";
const sentBy = (s: Sender, members: ParentProfile[]) => ({ id: s.userId, name: s.parentId ? members[0].fullName : s.user.name });

async function file(s: Sender, members: ParentProfile[], p: ParentProfile, w: Waiting) {
  const { read } = w;
  const doubtful = read.legible !== "clear";
  const doc = await addDocument(sentBy(s, members), p.id, { docType: read.docType, title: read.title || DOC_TYPES[read.docType].name, expiresOn: read.expiresOn ?? "" }, null, { via: "WHATSAPP", needsCheck: doubtful, fileUrl: w.fileUrl });
  const meds = await proposeMedicines(p.id, doc.id, read.meds);
  const name = firstName(p.fullName), what = read.legible === "not_read" ? "paper" : /^paper$/i.test(read.title) ? "paper" : read.title;
  const other = read.person && !whoIsMeant(read.person, [p]) ? ` The name on it looks like ${read.person}, so please check it is in the right place.` : "";
  return [
    `Filed for ${name} ji: ${what}${read.finding ? `. ${read.finding.charAt(0).toUpperCase()}${read.finding.slice(1)}` : ""}.${other}`,
    read.legible === "not_read" ? "I could not read this one by myself, so please open Documents and say what it is." : "",
    meds ? `I found ${meds} medicine change${meds > 1 ? "s" : ""}. Nothing changes on the list until you approve: ${appUrl()}/dashboard/documents` : "",
    read.fullId ? PRIVACY : "",
    `See the file (link works for ${LINK_MINUTES} minutes): ${signedFileUrl(w.fileUrl)}`,
  ].filter(Boolean).join("\n");
}

const scamReply = (level: string, reasons: string[], advice: string) =>
  [level === "HIGH" ? "HIGH RISK: this looks like a SCAM. Do not click, reply or pay." : level === "MEDIUM" ? "Be careful with this one. Do not reply or pay yet." : "I found no common scam signs in this, but that does not prove it is genuine.", ...reasons.slice(0, 2), level === "HIGH" ? "If money has already gone, call 1930 straight away." : advice].join("\n");

/** Works out what a known sender wants. Also used by the practice chat in demo mode. */
export async function answer(s: Sender, m: { text: string; file: File | null; kind?: string }): Promise<{ outcome: string; text: string }> {
  const text = m.text.trim();
  if (/^(stop|unsubscribe|band karo)[.! ]*$/i.test(text)) {
    await forgetWaiting(s);
    if (s.phone) await db.whatsappLink.delete({ where: { id: s.id } });
    return { outcome: "STOP", text: `You are disconnected. I will not message this number again. You can connect again from ${BRAND} at any time.` };
  }
  if (!mayWrite(s.user)) return { outcome: "NOT_FAMILY", text: "Files can be sent in by families only. Please use the companion app for your visits." };
  const members = await membersOf(s);
  if (!members.length) return { outcome: "NO_MEMBER", text: `There is no member on your account yet. Please add one in ${BRAND} first.` };
  const waiting = parseJson<Waiting[]>(s.pendingJson, []);

  if (m.file) {
    let fileUrl: string;
    try { fileUrl = await saveUpload(m.file); } catch (e) {
      if (e instanceof HttpError) return { outcome: "NO_FILE", text: e.message.replace("upload", "send") };
      throw e;
    }
    const read = await readDocument(await readUpload(fileUrl));
    if (read.screenshotText) {
      await removeUpload(fileUrl);
      const v = await recordScamCheck(whoIsMeant(text, members) ?? members[0], maskIds(read.screenshotText));
      return { outcome: `SCAM_${v.level}`, text: scamReply(v.level, v.reasons, v.advice) };
    }
    if (read.legible === "unreadable" || (read.legible === "partly" && read.docType === "PRESCRIPTION" && !read.meds.length && m.file.type.startsWith("image/"))) {
      await removeUpload(fileUrl);
      return { outcome: "BLURRY", text: "This one is a little blurry. Could you take one more photo in brighter light, with the whole page flat?" };
    }
    const who = members.length === 1 ? members[0] : whoIsMeant(text, members) ?? whoIsMeant(read.person, members);
    if (!who) {
      await db.whatsappLink.update({ where: { id: s.id }, data: { pendingJson: JSON.stringify([...waiting, { fileUrl, read }].slice(-10)) } });
      return { outcome: "ASK_WHO", text: `Got it. Who is this for? Please reply with a name: ${members.map((p) => firstName(p.fullName)).join(" or ")}.` };
    }
    return { outcome: "FILED", text: await file(s, members, who, { fileUrl, read }) };
  }

  if (waiting.length) {
    const who = whoIsMeant(text, members);
    if (who) {
      // Claimed first, so a double reply does not file the same paper twice.
      const mine = await db.whatsappLink.updateMany({ where: { id: s.id, pendingJson: s.pendingJson }, data: { pendingJson: null } });
      if (!mine.count) return { outcome: "REPEAT", text: "Already done." };
      const out: string[] = [];
      for (const w of waiting) out.push(await file(s, members, who, w));
      return { outcome: "FILED", text: out.join("\n\n") };
    }
    if (/^(cancel|delete|no)[.! ]*$/i.test(text)) {
      await forgetWaiting(s);
      return { outcome: "DROPPED", text: "All right, I have not kept it." };
    }
  }
  if (!text) return { outcome: "UNSUPPORTED", text: `I can only read text, photos and PDFs. ${HELP}` };

  const v = analyzeScam(text);
  if (v.level === "HIGH" || (v.level === "MEDIUM" && text.length > 40)) {
    const r = await recordScamCheck(members[0], maskIds(text));
    return { outcome: `SCAM_${r.level}`, text: scamReply(r.level, r.reasons, r.advice) + (hasFullId(text) ? `\n${PRIVACY}` : "") };
  }
  if (detectIntent(text) === "emergency") {
    await notifyOps(`WhatsApp from ${sentBy(s, members).name}, possible emergency: "${maskIds(text).slice(0, 200)}". Please call now. Members: ${members.map((p) => `${p.fullName} ${p.phone ?? ""}`).join(", ")}.`, { parentId: members[0].id });
    return { outcome: "EMERGENCY", text: `If someone is in danger, call 112 now. I have told our team, and they will call you. You can also press the red SOS button in ${BRAND}.` };
  }
  if (text.length > 80 || /https?:|www\./i.test(text)) return { outcome: "SCAM_LOW", text: scamReply("LOW", [], v.advice) };
  return { outcome: "HELP", text: waiting.length ? `I still have ${waiting.length === 1 ? "a paper" : "some papers"} waiting. Who is it for: ${members.map((p) => firstName(p.fullName)).join(" or ")}? Reply CANCEL and I will not keep it.` : HELP };
}

async function forgetWaiting(s: Sender) {
  for (const w of parseJson<Waiting[]>(s.pendingJson, [])) await removeUpload(w.fileUrl);
  if (s.pendingJson) await db.whatsappLink.update({ where: { id: s.id }, data: { pendingJson: null } });
}

/** One incoming message, once. Meta sends the same one again if it is unsure we got it. */
export async function receive(m: InMessage) {
  try { await db.whatsappMessage.create({ data: { id: m.id, kind: m.kind } }); } catch { return; }
  let r: { outcome: string; text: string | null };
  try { r = await handleInbound(m); } catch (e) {
    console.error("WhatsApp message failed:", e);
    r = { outcome: "ERROR", text: "Something went wrong on our side. Could you send that once more?" };
  }
  await db.whatsappMessage.update({ where: { id: m.id }, data: { outcome: r.outcome } });
  if (r.text) await reply(m.from, r.text);
}
