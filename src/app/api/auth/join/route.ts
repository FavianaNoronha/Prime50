import { HttpError, body, rateLimit, route, visitorKey } from "@/lib/api";
import { startSession } from "@/lib/auth";
import { dropProof, finishJoining, finishSchema, readProof } from "@/lib/new-person";

/** The few details after a proved mobile number or Google account. */
export const POST = route(async (req) => {
  rateLimit(`join:${visitorKey(req)}`, 20, 60_000);
  const proof = await readProof();
  if (!proof) throw new HttpError(401, "Please start again with your mobile number or Google. It is only a minute.");
  const { user, home } = await finishJoining(proof, await body(req, finishSchema));
  await dropProof();
  await startSession(user);
  return { home };
});
