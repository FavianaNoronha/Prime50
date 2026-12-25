import "server-only";
import { db } from "./db";
import type { TaskView } from "@/components/FamilyTools";

/** Open tasks first, the soonest on top, then what was finished in the last week. */
export async function taskViews(parentId: string): Promise<TaskView[]> {
  const rows = await db.familyTask.findMany({ where: { parentId, OR: [{ doneAt: null }, { doneAt: { gt: new Date(Date.now() - 7 * 86400_000) } }] }, orderBy: { createdAt: "asc" } });
  const key = (t: (typeof rows)[number]) => `${t.doneAt ? 1 : 0}${t.dueOn ?? "9999"}`;
  return rows.sort((a, b) => key(a).localeCompare(key(b))).map((t) => ({ id: t.id, title: t.title, dueOn: t.dueOn, who: t.who, doneAt: t.doneAt?.toISOString() ?? null, doneBy: t.doneBy }));
}
