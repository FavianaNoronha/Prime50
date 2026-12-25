import { expect, it } from "vitest";
import { dailyReminders, slotsOf } from "@/lib/reminder-times";

it("reminds once for each time of day that has a medicine, without naming any", () => {
  const slots = slotsOf([{ slot: "EVENING" }, { slot: "MORNING" }, { slot: "MORNING" }]);
  expect(slots).toEqual(["MORNING", "EVENING"]);
  expect(dailyReminders(slots).map((n) => [n.body, n.schedule.on.hour])).toEqual([["Time for your morning medicines.", 8], ["Time for your evening medicines.", 20]]);
  expect(dailyReminders([])).toEqual([]);
});
