import { describe, expect, it, vi } from "vitest";
vi.mock("@/lib/notifications", () => ({ notifyOps: vi.fn() }));
import { notifyOps } from "@/lib/notifications";
import { placeOf, quiet, tellFault } from "@/lib/faults";

describe("telling the desk about a fault", () => {
  it("never carries an id, a code or a question", () => {
    expect(placeOf("GET", "/dashboard/visits/cmybbpi4u000lk611b3s1y03i?name=Meera")).toBe("GET /dashboard/visits/…");
    expect(placeOf("POST", "/api/bookings/ab12/status")).toBe("POST /api/bookings/…/status");
    expect(placeOf("PUT", "/api/admin/pay-rules")).toBe("PUT /api/admin/pay-rules");
  });
  it("speaks once an hour for each place", async () => {
    const told = new Map<string, number>();
    expect([quiet(told, "a", 0), quiet(told, "a", 3_599_999), quiet(told, "b", 5), quiet(told, "a", 3_600_000)]).toEqual([false, true, false, false]);
    await tellFault("GET", "/x"); await tellFault("GET", "/x");
    expect(notifyOps).toHaveBeenCalledTimes(1);
  });
  it("never throws, even when the message cannot be sent", async () => {
    vi.mocked(notifyOps).mockRejectedValueOnce(new Error("no database")); vi.spyOn(console, "error").mockImplementation(() => {});
    await expect(tellFault("GET", "/y")).resolves.toBeUndefined();
  });
});
