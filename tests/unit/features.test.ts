import { expect, it } from "vitest";
import { PLANS, pointsOf } from "@/lib/catalog";
import { facts, localGuide } from "@/lib/ai/guide";
import { FEATURE_KEYS, decide, offered } from "@/lib/features";

const off = decide([], null);
it("everything optional starts off, and the three everyday visits can always be booked", () => {
  expect(FEATURE_KEYS.some((k) => off[k])).toBe(false);
  for (const t of ["OPD_ESCORT", "LIFE_ADMIN_ERRAND", "SOCIAL_MOBILITY"] as const) expect(offered(off, t)).toBe(true);
  expect(offered(off, "HOME_ATTENDANT")).toBe(false);
});
it("an area's own setting wins over the one for everywhere", () => {
  const rows = [{ key: "clubs", area: "ALL", on: true }, { key: "clubs", area: "HYD_GACHIBOWLI", on: false }];
  expect(decide(rows, "HYD_GACHIBOWLI").clubs).toBe(false);
  expect(decide(rows, "HYD_KONDAPUR").clubs).toBe(true);
  expect(decide(rows, null).clubs).toBe(true);
});
it("SOS, check-ins, visits and complaints are not things that can be switched off", () => expect(FEATURE_KEYS.join()).not.toMatch(/sos|chai|check|complain|OPD/i));
it("plans and the guide never promise what is off", () => {
  expect(PLANS.flatMap((p) => pointsOf(p, off)).join()).not.toMatch(/Scam Shield|Emergency support|nursing/);
  expect(facts(off)).not.toMatch(/HOME_ATTENDANT|Digital safety visit/);
  const ask = (t: string) => localGuide(t, {}, "en-IN", undefined, off);
  expect(ask("What services do you have?").text).toMatch(/3 services/);
  expect(ask("Book: Home attendant").text).toMatch(/do not offer that yet/);
  expect(ask("book a pharmacy run to buy medicine tomorrow at 10 am").state.slots?.serviceType).toBe("LIFE_ADMIN_ERRAND");
});
