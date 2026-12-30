import "server-only";
import type { ParentProfile, User } from "@prisma/client";
import { currentParent } from "./access";

/** Whose hands the app is in. The member's own screens are for the member, whoever pays. This is not the text size, which anyone may change. */
export const isMember = (user: Pick<User, "role">, parent: Pick<ParentProfile, "relation"> | null) => user.role === "PARENT" || (user.role === "PAYER" && parent?.relation === "Self");

/** What the frame around every page needs to know: the screen style, and who the Emergency button is for. */
export async function viewFor(user: User | null) {
  if (!user || !["PAYER", "PARENT"].includes(user.role)) return { member: false, sos: null };
  const { parent } = await currentParent(user);
  const member = isMember(user, parent);
  return { member, sos: member && parent ? { parentId: parent.id, contactName: parent.emergencyContactName, contactPhone: parent.emergencyContactPhone } : null };
}
