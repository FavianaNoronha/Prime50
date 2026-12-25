import { bodyWithFiles, rateLimit, requireUser, route } from "@/lib/api";
import { parentScope } from "@/lib/access";
import { db } from "@/lib/db";
import { reviewSchema, submitReview } from "@/lib/reviews";
import { saveUpload } from "@/lib/storage";

/** Families see their own reviews, ops sees all. A companion never sees safety notes by others or anything ops is still handling. */
export const GET = route(async () => {
  const user = await requireUser("PAYER", "PARENT", "COMPANION", "ADMIN");
  if (user.role === "COMPANION") {
    const reviews = await db.visitReview.findMany({
      where: { companion: { userId: user.id }, overallRating: { not: null }, OR: [{ requiresOpsFollowUp: false }, { opsResolvedAt: { not: null } }] },
      select: { id: true, overallRating: true, parentSentiment: true, commentText: true, createdAt: true }, orderBy: { createdAt: "desc" }, take: 100,
    });
    return { reviews };
  }
  return { reviews: await db.visitReview.findMany({ where: { parent: parentScope(user), ...(user.role !== "ADMIN" && { overallRating: { not: null } }) }, orderBy: { createdAt: "desc" }, take: 100 }) };
});

export const POST = route(async (req) => {
  const user = await requireUser("PAYER", "PARENT", "COMPANION");
  rateLimit(`review:${user.id}`, 20, 60_000);
  const { data, file } = await bodyWithFiles(req, reviewSchema);
  const audio = user.role === "COMPANION" ? null : file("audio");
  return submitReview(user, data, async () => (audio ? saveUpload(audio, "audio") : undefined));
});
