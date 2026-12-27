import { route } from "@/lib/api";
import { db } from "@/lib/db";
import { requireStaff } from "@/lib/staff";

export const PATCH = route(async (_req, { id }) => { await requireStaff("CUSTOMERS"); await db.areaWait.updateMany({ where: { id, toldAt: null }, data: { toldAt: new Date() } }); });
export const DELETE = route(async (_req, { id }) => { await requireStaff("CUSTOMERS"); await db.areaWait.deleteMany({ where: { id } }); });
