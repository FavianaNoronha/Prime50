import { z } from "zod";
import { HttpError, body, rateLimit, requireUser, route } from "@/lib/api";
import { draftDebrief, publishDebrief, reportSchema } from "@/lib/ai/debrief";
import { db } from "@/lib/db";
import { firstName } from "@/lib/format";
import { saveUpload } from "@/lib/storage";

const find = async (userId: string, id: string) => {
  const b = await db.booking.findFirst({ where: { id, companion: { userId } }, include: { parent: true, report: true } });
  if (!b) throw new HttpError(404, "Visit not found.");
  if (b.status !== "COMPLETED") throw new HttpError(400, b.status === "REPORT_SENT" ? "This report was already sent." : "Finish the visit first, then write the report.");
  return b;
};

/**
 * Two steps on purpose. A form upload returns a draft for the companion to check against the prescription.
 * A JSON body publishes the checked version, and only then do the member's medicines and readings change.
 */
export const POST = route(async (req) => {
  const user = await requireUser("COMPANION");
  if (req.headers.get("content-type")?.includes("application/json")) {
    const d = await body(req, z.object({ bookingId: z.string(), report: reportSchema }));
    await publishDebrief(user, await find(user.id, d.bookingId), d.report);
    return { published: true };
  }
  rateLimit(`debrief:${user.id}`, 10, 60_000);
  const form = await req.formData();
  const { bookingId, notes } = z.object({ bookingId: z.string(), notes: z.string().trim().min(10, "please write or say a little more").max(6000) }).parse({ bookingId: form.get("bookingId"), notes: form.get("notes") });
  const b = await find(user.id, bookingId);
  const file = form.get("photo");
  const photo = file instanceof File && file.size ? await saveUpload(file, "image") : (b.report?.prescriptionImageUrl ?? null);
  const { debrief, engine, warning } = await draftDebrief(notes, photo, { name: firstName(b.parent.fullName), place: b.hospitalOrLocation });
  const data = {
    rawNotes: notes, languageDetected: debrief.language_detected, prescriptionImageUrl: photo, aiSummaryEn: debrief.summary_en, engine,
    extractedVitalsJson: JSON.stringify(debrief.vitals), extractedMedsJson: JSON.stringify(debrief.medications), redFlagsJson: JSON.stringify(debrief.red_flags),
  };
  await db.visitReport.upsert({ where: { bookingId: b.id }, create: { bookingId: b.id, ...data }, update: data });
  return { debrief, engine, warning, photo };
});
