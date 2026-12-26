import { BRAND } from "@/lib/catalog";
import "server-only";
import type { ParentProfile, User } from "@prisma/client";
import { HttpError } from "./api";
import { db } from "./db";
import { maskIds } from "./doc-rules";
import { firstName } from "./format";
import { notifyFamily, notifyOps } from "./notifications";

export async function sendCareMessage(user: User, parent: ParentProfile, text: string) {
  const team = user.role === "ADMIN";
  if (!team && !parent.careManagerId) throw new HttpError(400, "No care manager has been chosen for this member yet.");
  const m = await db.careMessage.create({ data: { parentId: parent.id, fromName: user.name, fromTeam: team, text: maskIds(text) } });
  // The words stay in Prime50. The alert only says that there is a message.
  if (team) await notifyFamily(parent, `${user.name} has written to you about ${firstName(parent.fullName)}. Open "Care manager" in ${BRAND} to read it.`);
  else await notifyOps(`${user.name} has written about ${parent.fullName}.`, { parentId: parent.id });
  return m;
}

/** Opening the chat marks the other side's messages as read. */
export async function openChat(parentId: string, asTeam: boolean) {
  await db.careMessage.updateMany({ where: { parentId, fromTeam: !asTeam, readAt: null }, data: { readAt: new Date() } });
  return (await db.careMessage.findMany({ where: { parentId }, orderBy: { createdAt: "desc" }, take: 100 })).reverse();
}
