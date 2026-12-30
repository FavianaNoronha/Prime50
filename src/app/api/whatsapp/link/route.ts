import { z } from "zod";
import { body, rateLimit, requireUser, route } from "@/lib/api";
import { assertParent } from "@/lib/access";
import { db } from "@/lib/db";
import { startLink } from "@/lib/whatsapp-inbox";
import { assertOn } from "@/lib/switches";

const schema = z.object({ parentId: z.string().optional() });

/** Gives a code to send from the phone that should be connected. A payer can also connect a member's own phone. */
export const POST = route(async (req) => {
  const user = await requireUser();
  rateLimit(`wa-link:${user.id}`, 10, 60_000);
  const { parentId } = await body(req, schema);
  const parent = parentId ? await assertParent(user, parentId) : user.role === "PARENT" ? await db.parentProfile.findUnique({ where: { userId: user.id } }) : null;
  await assertOn("whatsapp", parent?.city ?? null);
  const { text } = await startLink(user, parent?.id ?? null);
  const number = process.env.WHATSAPP_NUMBER?.replace(/\D/g, "");
  return { text, url: number ? `https://wa.me/${number}?text=${encodeURIComponent(text)}` : null };
});

export const DELETE = route(async (req) => {
  const user = await requireUser();
  const { id } = await body(req, z.object({ id: z.string() }));
  await db.whatsappLink.deleteMany({ where: { id, OR: [{ userId: user.id }, { parent: { OR: [{ payerId: user.id }, { userId: user.id }] } }] } });
  return { ok: true };
});
