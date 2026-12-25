import { HttpError, requireUser, route } from "@/lib/api";
import { parentScope } from "@/lib/access";
import { db } from "@/lib/db";
import { readUpload } from "@/lib/storage";

/** Serves a health document only to the family it belongs to, the companion who uploaded it, or ops. */
export const GET = route(async (req, { name }) => {
  const user = await requireUser();
  const url = `/api/files/${name}`;
  const scope = parentScope(user);
  const allowed =
    (await db.emergencyVaultDoc.findFirst({ where: { fileUrl: url, parent: scope } })) ??
    (await db.visitReport.findFirst({
      where: { prescriptionImageUrl: url, booking: user.role === "COMPANION" ? { companion: { userId: user.id } } : { parent: scope } },
    })) ??
    (await db.memoryPostcard.findFirst({ where: { OR: [{ audioUrl: url }, { photoUrl: url }], parent: scope } })) ??
    (await db.voiceReply.findFirst({ where: { audioUrl: url, postcard: { parent: scope } } })) ??
    (await db.visitReview.findFirst({ where: { voiceNoteUrl: url, parent: scope } }));
  if (!allowed) throw new HttpError(404, "File not found.");
  const { data, type } = await readUpload(url);
  // Safari only plays audio that can be asked for in pieces.
  const range = req.headers.get("range")?.match(/^bytes=(\d+)-(\d*)$/);
  if (range) {
    const from = Number(range[1]), to = Math.min(range[2] ? Number(range[2]) : data.length - 1, data.length - 1);
    if (from > to) return new Response(null, { status: 416, headers: { "Content-Range": `bytes */${data.length}` } });
    return new Response(new Uint8Array(data.subarray(from, to + 1)), { status: 206, headers: { "Content-Type": type, "Content-Range": `bytes ${from}-${to}/${data.length}`, "Accept-Ranges": "bytes", "Cache-Control": "private, no-store" } });
  }
  return new Response(new Uint8Array(data), { headers: { "Content-Type": type, "Cache-Control": "private, no-store", "Content-Disposition": "inline", "Accept-Ranges": "bytes" } });
});
