import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { makeResetToken, readResetToken } from "@/lib/reset-token";

beforeEach(() => { vi.stubEnv("JWT_SECRET", "unit-secret-unit-secret-unit-secret"); });
afterEach(() => { vi.unstubAllEnvs(); });
it("a password link works for its person until the password changes or an hour passes", async () => {
  const ann = { id: "ann", passwordHash: "salt:one" }, find = (who: typeof ann) => async (id: string) => (id === who.id ? who : null);
  const token = await makeResetToken(ann);
  expect(await readResetToken(token, find(ann))).toEqual(ann);
  expect(await readResetToken(token, find({ ...ann, passwordHash: "salt:two" })), "used").toBeNull();
  expect(await readResetToken(token, find({ ...ann, id: "bob" }))).toBeNull();
  expect(await readResetToken(await makeResetToken(ann, new Date(Date.now() - 61 * 60_000)), find(ann)), "old").toBeNull();
  expect(await readResetToken("rubbish", find(ann))).toBeNull();
});
