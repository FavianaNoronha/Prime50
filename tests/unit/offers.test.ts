import { expect, it } from "vitest";
import { answerBy } from "@/lib/offer-rules";
import { fromIst } from "@/lib/format";

const at = (d: string, t: string) => fromIst(d, t);
it("gives 15 minutes by day, 3 when the visit is close, and until morning at night", () => {
  expect(answerBy(at("2027-01-05", "11:00"), at("2027-01-08", "10:00"))).toEqual(at("2027-01-05", "11:15"));
  expect(answerBy(at("2027-01-05", "11:00"), at("2027-01-05", "14:00"))).toEqual(at("2027-01-05", "11:03"));
  expect(answerBy(at("2027-01-05", "23:00"), at("2027-01-08", "10:00"))).toEqual(at("2027-01-06", "07:45"));
  expect(answerBy(at("2027-01-06", "02:00"), at("2027-01-08", "10:00"))).toEqual(at("2027-01-06", "07:45"));
  // A visit early next morning still leaves time to ask someone else.
  expect(answerBy(at("2027-01-05", "23:00"), at("2027-01-06", "09:00"))).toEqual(at("2027-01-06", "06:00"));
});
