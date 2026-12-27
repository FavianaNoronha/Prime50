import { z } from "zod";
import { body, route } from "@/lib/api";
import { db } from "@/lib/db";
import { confirmHospital, confirmSchema } from "@/lib/hospitals";
import { requireStaff } from "@/lib/staff";

export const PUT = route(async (req, { id }) => { await confirmHospital(await requireStaff("CUSTOMERS"), id, await body(req, confirmSchema)); });
/** Taking a hospital off the list hides it from every SOS. */
export const PATCH = route(async (req, { id }) => { await requireStaff("CUSTOMERS"); await db.hospital.updateMany({ where: { id }, data: await body(req, z.object({ isActive: z.boolean() })) }); });
