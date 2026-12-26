import { BRAND } from "@/lib/catalog";
import "server-only";
import type { EmergencyVaultDoc, User } from "@prisma/client";
import { z } from "zod";
import { assertParent } from "./access";
import { HttpError } from "./api";
import { db } from "./db";
import { DOC_KEYS, DOC_TYPES, docName, reminderDue, type DocType } from "./doc-rules";
import { firstName, istDate } from "./format";
import { notifyFamily } from "./notifications";
import { removeUpload, saveUpload } from "./storage";

const flag = z.union([z.boolean(), z.enum(["true", "false", "on", ""])]).transform((v) => v === true || v === "true" || v === "on");
export const docSchema = z.object({
  docType: z.enum(DOC_KEYS, "please choose what it is"),
  title: z.string().trim().min(2, "please give it a name").max(120),
  providerOrPolicyNo: z.string().trim().max(120).optional(),
  notes: z.string().trim().max(1000).optional(),
  expiresOn: z.union([z.literal(""), z.iso.date()]).optional(),
  inEmergency: flag.optional(),
});
type DocInput = z.infer<typeof docSchema>;

export const logDoc = (d: Pick<EmergencyVaultDoc, "id" | "parentId" | "title">, action: string, byName: string) =>
  db.docEvent.create({ data: { docId: d.id, parentId: d.parentId, title: d.title, action, byName } });

export async function addDocument(user: Pick<User, "id" | "name">, parentId: string, d: DocInput, file: File | null, extra: { via?: "APP" | "WHATSAPP"; needsCheck?: boolean; fileUrl?: string } = {}) {
  const fileUrl = extra.fileUrl ?? (file ? await saveUpload(file) : null);
  const doc = await db.emergencyVaultDoc.create({
    data: {
      parentId, docType: d.docType, title: d.title, providerOrPolicyNo: d.providerOrPolicyNo || null, notes: d.notes || null, expiresOn: d.expiresOn || null,
      inEmergency: d.inEmergency ?? DOC_TYPES[d.docType].emergency, fileUrl, addedById: user.id, addedByName: user.name, addedVia: extra.via ?? "APP", needsCheck: !!extra.needsCheck,
    },
  });
  await logDoc(doc, "ADDED", extra.via === "WHATSAPP" ? `${user.name}, by WhatsApp` : user.name);
  return doc;
}

const mine = async (user: User, id: string) => {
  const doc = await db.emergencyVaultDoc.findUnique({ where: { id } });
  if (!doc) throw new HttpError(404, "Document not found.");
  await assertParent(user, doc.parentId);
  return doc;
};

export async function changeDocument(user: User, id: string, d: Partial<DocInput>, file: File | null) {
  const doc = await mine(user, id);
  const fileUrl = file ? await saveUpload(file) : undefined;
  const next = await db.emergencyVaultDoc.update({
    where: { id },
    data: {
      ...(d.docType && { docType: d.docType }), ...(d.title && { title: d.title }), ...(d.providerOrPolicyNo !== undefined && { providerOrPolicyNo: d.providerOrPolicyNo || null }),
      ...(d.notes !== undefined && { notes: d.notes || null }), ...(d.expiresOn !== undefined && { expiresOn: d.expiresOn || null }), ...(d.inEmergency !== undefined && { inEmergency: d.inEmergency }), ...(fileUrl && { fileUrl }), needsCheck: false,
    },
  });
  await logDoc(next, fileUrl ? "NEW_FILE" : "CHANGED", user.name);
  if (fileUrl && doc.fileUrl) await removeUpload(doc.fileUrl);
  return next;
}

export async function removeDocument(user: User, id: string) {
  const doc = await mine(user, id);
  await db.medProposal.updateMany({ where: { docId: id, status: "PENDING" }, data: { status: "DECLINED", decidedBy: user.name, decidedAt: new Date() } });
  await db.emergencyVaultDoc.delete({ where: { id } });
  await logDoc(doc, "REMOVED", user.name);
  if (doc.fileUrl) await removeUpload(doc.fileUrl);
}

/** Tells families about papers that are about to run out. Each reminder goes once per expiry date. */
export async function remindExpiring(today = istDate()) {
  const docs = await db.emergencyVaultDoc.findMany({ where: { expiresOn: { not: null } }, include: { parent: true } });
  let sent = 0;
  for (const d of docs) {
    const at = reminderDue(d.expiresOn!, today);
    if (at === null) continue;
    const action = `REMINDED_${at}_${d.expiresOn}`;
    if (await db.docEvent.findFirst({ where: { docId: d.id, action } })) continue;
    await logDoc(d, action, BRAND);
    const day = new Date(d.expiresOn!).toLocaleDateString("en-IN", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" });
    await notifyFamily(d.parent, `${firstName(d.parent.fullName)}'s ${docName(d.docType).toLowerCase()} "${d.title}" ${d.expiresOn! < today ? `ran out on ${day}` : `runs out on ${day}`}. Once it is renewed, please add the new one in Documents.`);
    sent++;
  }
  return sent;
}
export type { DocType };
