import { bodyWithFiles, rateLimit, route } from "@/lib/api";
import { enquirySchema, saveEnquiry } from "@/lib/inbox";

export const POST = route(async (req) => {
  rateLimit("enquiries", 20, 60_000);
  const { data, file } = await bodyWithFiles(req, enquirySchema);
  await saveEnquiry(data, file("cv"));
  return { ok: true };
});
