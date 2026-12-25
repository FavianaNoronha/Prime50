import { z } from "zod";
import { bodyWithFiles, requireUser, route } from "@/lib/api";
import { addExpense } from "@/lib/expenses";

const schema = z.object({ what: z.string().trim().min(2, "please say what it was for").max(120), amountInr: z.coerce.number().int("please use whole rupees").min(1).max(50_000) });

export const POST = route(async (req, { id }) => {
  const user = await requireUser("COMPANION");
  const { data, file } = await bodyWithFiles(req, schema);
  return { expense: await addExpense(user, id, data, file("receipt")) };
});
