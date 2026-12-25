import { z } from "zod";
import { requireUser, route } from "@/lib/api";
import { assertParent } from "@/lib/access";
import { db } from "@/lib/db";
import { saveUpload } from "@/lib/storage";

const schema = z.object({
  docType: z.enum(["INSURANCE", "HOSPITAL_LIST", "CONSENT", "ID", "OTHER"]),
  title: z.string().trim().min(2, "please give it a name").max(120),
  providerOrPolicyNo: z.string().trim().max(120).optional(),
  notes: z.string().trim().max(1000).optional(),
});

export const GET = route(async (_req, { id }) => {
  const parent = await assertParent(await requireUser("PAYER", "PARENT", "ADMIN"), id);
  return { docs: await db.emergencyVaultDoc.findMany({ where: { parentId: parent.id }, orderBy: { updatedAt: "desc" } }) };
});

export const POST = route(async (req, { id }) => {
  const parent = await assertParent(await requireUser("PAYER", "PARENT"), id);
  const form = await req.formData();
  const file = form.get("file");
  form.delete("file");
  const d = schema.parse(Object.fromEntries(form));
  const fileUrl = file instanceof File && file.size ? await saveUpload(file) : null;
  return { doc: await db.emergencyVaultDoc.create({ data: { ...d, fileUrl, parentId: parent.id } }) };
});
