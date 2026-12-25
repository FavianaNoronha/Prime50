import { requireUser, route } from "@/lib/api";
import { assertParent } from "@/lib/access";
import { db } from "@/lib/db";
import { addDocument, docSchema } from "@/lib/documents";

/** The family sees every paper. Our desk sees only those marked for emergencies. */
export const GET = route(async (_req, { id }) => {
  const user = await requireUser("PAYER", "PARENT", "ADMIN");
  const parent = await assertParent(user, id);
  return { docs: await db.emergencyVaultDoc.findMany({ where: { parentId: parent.id, ...(user.role === "ADMIN" && { inEmergency: true }) }, orderBy: { updatedAt: "desc" } }) };
});

export const POST = route(async (req, { id }) => {
  const user = await requireUser("PAYER", "PARENT");
  const parent = await assertParent(user, id);
  const form = await req.formData();
  const file = form.get("file");
  form.delete("file");
  return { doc: await addDocument(user, parent.id, docSchema.parse(Object.fromEntries(form)), file instanceof File && file.size ? file : null) };
});
