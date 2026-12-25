import { body, requireUser, route } from "@/lib/api";
import { decideProposal, decisionSchema } from "@/lib/med-changes";

export const PATCH = route(async (req, { id }) => decideProposal(await requireUser("PAYER", "PARENT", "COMPANION"), id, await body(req, decisionSchema)));
