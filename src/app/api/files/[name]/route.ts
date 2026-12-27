import { BRAND } from "@/lib/catalog";
import { HttpError, requireUser, route } from "@/lib/api";
import { parentScope } from "@/lib/access";
import type { Can } from "@/lib/circle-rules";
import { db } from "@/lib/db";
import { linkIsGood, signedFileUrl } from "@/lib/signed-link";
import { readUpload } from "@/lib/storage";
import type { User } from "@prisma/client";
import { noteLook } from "@/lib/staff";
import { mayOpen } from "@/lib/staff-rules";

/** Serves a health document only to the family it belongs to, a companion on that visit, ops, or someone holding a fresh signed link. */
export const GET = route(async (req, { name }) => {
  const q = new URL(req.url).searchParams;
  if (q.has("sig")) {
    if (!linkIsGood(name, q.get("exp"), q.get("sig"))) throw new HttpError(403, `This link has run out. Please open the file in ${BRAND}.`);
    return send(req, `/api/files/${name}`);
  }
  const user = await requireUser();
  const url = `/api/files/${name}`;
  const scope = parentScope(user);
  const allowed =
    (await db.emergencyVaultDoc.findFirst({ where: { fileUrl: url, ...(user.role === "COMPANION" ? { inEmergency: true, parent: { emergencyConsentSigned: true, bookings: { some: { companion: { userId: user.id }, escalatedAt: { not: null }, status: { in: ["IN_PROGRESS", "COMPLETED"] } } } } } : { parent: scope, ...(user.role === "ADMIN" && { inEmergency: true }) }) } })) ??
    (await db.visitReport.findFirst({
      where: { prescriptionImageUrl: url, booking: user.role === "COMPANION" ? { companion: { userId: user.id } } : { parent: scope } },
    })) ??
    (await db.bookingEvent.findFirst({ where: { photoUrl: url, booking: user.role === "COMPANION" ? { companion: { userId: user.id } } : { parent: scope } } })) ??
    (await db.visitExpense.findFirst({ where: { receiptUrl: url, ...(user.role === "COMPANION" ? { booking: { companion: { userId: user.id } } } : { parent: scope }) } })) ??
    (await db.memoryPostcard.findFirst({ where: { OR: [{ audioUrl: url }, { photoUrl: url }], parent: scope } })) ??
    (await db.voiceReply.findFirst({ where: { audioUrl: url, postcard: { parent: scope } } })) ??
    (await db.visitReview.findFirst({ where: { voiceNoteUrl: url, parent: scope } }));
  if (allowed) await noteLook(user, "CUSTOMERS", "Member paper or recording", ("parentId" in allowed && allowed.parentId) || allowed.id);
  const cv = !allowed && mayOpen(user, "HELPERS") && (await db.enquiry.findFirst({ where: { cvUrl: url } }));
  const helper = !allowed && !cv && (await helperFile(user, url));
  const shared = !allowed && user.role === "PAYER" && (await sharedFile(user.id, url));
  if (!allowed && !shared && !cv && !helper) throw new HttpError(404, "File not found.");
  // The phone app opens papers in the phone's own viewer, which is not signed in, so it asks for a short-lived link.
  if (q.has("link")) return { url: signedFileUrl(url) };
  return send(req, url);
});

/** A helper's face is for the families they visit. Their papers are for themselves and the staff who check them. */
async function helperFile(user: User, url: string) {
  if (user.role === "COMPANION" || mayOpen(user, "HELPERS")) {
    const p = await db.helperPaper.findFirst({ where: { fileUrl: url, ...(user.role === "COMPANION" && { companion: { userId: user.id } }) } });
    if (p) { if (p.kind !== "PHOTO") await noteLook(user, "HELPERS", `Paper: ${p.kind.toLowerCase()}`, p.companionId); return p; }
  }
  const scope = parentScope(user);
  return db.companionProfile.findFirst({ where: { photoUrl: url, ...(user.role === "COMPANION" ? { userId: user.id } : { bookings: { some: { parent: scope } } }) } });
}

/** An invited relative opens a file only while the matching permission is on. */
async function sharedFile(userId: string, url: string) {
  const circle = (need: Can) => ({ circle: { some: { userId, joinedAt: { not: null }, [need]: true } } });
  return (
    (await db.emergencyVaultDoc.findFirst({ where: { fileUrl: url, parent: circle("seeDocuments") } })) ??
    (await db.visitExpense.findFirst({ where: { receiptUrl: url, parent: circle("seeSpending") } })) ??
    (await db.visitReport.findFirst({ where: { prescriptionImageUrl: url, publishedToFamilyAt: { not: null }, booking: { parent: circle("seeHealth") } } }))
  );
}

async function send(req: Request, url: string) {
  const { data, type } = await readUpload(url);
  // Safari only plays audio that can be asked for in pieces.
  const range = req.headers.get("range")?.match(/^bytes=(\d+)-(\d*)$/);
  if (range) {
    const from = Number(range[1]), to = Math.min(range[2] ? Number(range[2]) : data.length - 1, data.length - 1);
    if (from > to) return new Response(null, { status: 416, headers: { "Content-Range": `bytes */${data.length}` } });
    return new Response(new Uint8Array(data.subarray(from, to + 1)), { status: 206, headers: { "Content-Type": type, "Content-Range": `bytes ${from}-${to}/${data.length}`, "Accept-Ranges": "bytes", "Cache-Control": "private, no-store" } });
  }
  return new Response(new Uint8Array(data), { headers: { "Content-Type": type, "Cache-Control": "private, no-store", "Content-Disposition": "inline", "Accept-Ranges": "bytes" } });
}
