import { HttpError, rateLimit, requireUser, route } from "@/lib/api";
import { db } from "@/lib/db";
import { answer } from "@/lib/whatsapp-inbox";
import { currentParent } from "@/lib/access";
import { assertOn } from "@/lib/switches";

/** The practice chat. It gives a real answer to the signed-in person's own message, without WhatsApp. Demo mode only. */
export const POST = route(async (req) => {
  if (process.env.NEXT_PUBLIC_DEMO_MODE !== "true") throw new HttpError(404, "Not found.");
  const user = await requireUser("PAYER", "PARENT");
  rateLimit(`wa-sim:${user.id}`, 30, 60_000);
  await assertOn("whatsapp", (await currentParent(user)).parent?.city ?? null);
  const form = await req.formData();
  const file = form.get("file"), text = String(form.get("text") ?? "").slice(0, 4000);
  const where = { userId: user.id, parentId: null, phone: null, code: null };
  const me = (await db.whatsappLink.findFirst({ where, include: { user: true } })) ?? (await db.whatsappLink.create({ data: where, include: { user: true } }));
  const r = await answer(me, { text, file: file instanceof File && file.size ? file : null });
  return { reply: r.text, outcome: r.outcome };
});
