import "server-only";
import { createHmac } from "node:crypto";

/** Four digits only the family sees. The helper types them at the door, so a visit cannot start without someone being there. */
export const startCode = (b: { id: string; companionId: string | null }) => String(createHmac("sha256", `start:${process.env.JWT_SECRET}`).update(`${b.id}:${b.companionId}`).digest().readUInt32BE(0) % 10_000).padStart(4, "0");
