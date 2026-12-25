import { requireUser, route } from "@/lib/api";
import { changeDocument, docSchema, removeDocument } from "@/lib/documents";

export const PATCH = route(async (req, { id }) => {
  const user = await requireUser("PAYER", "PARENT");
  const form = await req.formData();
  const file = form.get("file");
  form.delete("file");
  return { doc: await changeDocument(user, id, docSchema.partial().parse(Object.fromEntries(form)), file instanceof File && file.size ? file : null) };
});
export const DELETE = route(async (_req, { id }) => {
  await removeDocument(await requireUser("PAYER", "PARENT"), id);
  return { ok: true };
});
