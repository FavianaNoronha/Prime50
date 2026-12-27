import { route } from "@/lib/api";
import { money } from "@/lib/format";
import { makePayouts } from "@/lib/payouts";
import { requireStaff } from "@/lib/staff";

export const POST = route(async () => {
  const r = await makePayouts(await requireStaff("MONEY"));
  return { ...r, message: `${r.made ? `${r.made} ${r.made === 1 ? "payout" : "payouts"} ready, ${money(r.total, "INR")} in all.` : "Nothing new to pay out."}${r.noBank.length ? ` Waiting for bank details: ${r.noBank.join(", ")}.` : ""}` };
});
