import { HttpError, requireUser, route } from "@/lib/api";
import { parentScope } from "@/lib/access";
import { db } from "@/lib/db";
import { readUpload } from "@/lib/storage";

/** Serves a health document only to the family it belongs to, the companion who uploaded it, or ops. */
export const GET = route(async (_req, { name }) => {
  const user = await requireUser();
  const url = `/api/files/${name}`;
  const scope = parentScope(user);
  const allowed =
    (await db.emergencyVaultDoc.findFirst({ where: { fileUrl: url, parent: scope } })) ??
    (await db.visitReport.findFirst({
      where: { prescriptionImageUrl: url, booking: user.role === "COMPANION" ? { companion: { userId: user.id } } : { parent: scope } },
    }));
  if (!allowed) throw new HttpError(404, "File not found.");
  const { data, type } = await readUpload(url);
  return new Response(new Uint8Array(data), { headers: { "Content-Type": type, "Cache-Control": "private, no-store", "Content-Disposition": "inline" } });
});
