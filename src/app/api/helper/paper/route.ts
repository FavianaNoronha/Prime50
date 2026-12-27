import { z } from "zod";
import { HttpError, bodyWithFiles, rateLimit, requireUser, route } from "@/lib/api";
import { addPaper } from "@/lib/helper";
import { PAPER_KINDS } from "@/lib/work-rules";

export const POST = route(async (req) => {
  const user = await requireUser("COMPANION");
  rateLimit(`paper:${user.id}`, 20, 10 * 60_000);
  const { data, file } = await bodyWithFiles(req, z.object({ kind: z.enum(PAPER_KINDS) })), f = file("file");
  if (!f) throw new HttpError(400, "Please choose a photo or a PDF.");
  await addPaper(user, data.kind, f);
});
