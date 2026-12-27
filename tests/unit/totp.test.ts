// The published test values for authenticator codes (RFC 6238, appendix B, last six digits).
import { expect, it } from "vitest";
import { codeFor, matchStep, newSecret, setupLink, stepAt } from "../../src/lib/totp";

const RFC = "GEZDGNBVGY3TQOJQGEZDGNBVGY3TQOJQ"; // "12345678901234567890"
it("makes the same codes as every authenticator app", () => {
  for (const [sec, code] of [[59, "287082"], [1111111109, "081804"], [1111111111, "050471"], [1234567890, "005924"], [2000000000, "279037"], [20000000000, "353130"]] as const) expect(codeFor(RFC, stepAt(sec * 1000))).toBe(code);
});
it("allows a clock half a minute out, and no code twice", () => {
  const now = 1_800_000_015_000, s = stepAt(now);
  for (const d of [-1, 0, 1]) expect(matchStep(RFC, codeFor(RFC, s + d), 0, now)).toBe(s + d);
  for (const d of [-3, -2, 2, 3]) expect(matchStep(RFC, codeFor(RFC, s + d), 0, now)).toBeNull();
  expect(matchStep(RFC, codeFor(RFC, s), s, now)).toBeNull();
});
it("makes a fresh secret and a link the apps understand", () => {
  expect(newSecret()).toMatch(/^[A-Z2-7]{32}$/);
  expect(newSecret()).not.toBe(newSecret());
  expect(setupLink("ABC", "a+b@x.in", "Prime50")).toBe("otpauth://totp/Prime50%3Aa%2Bb%40x.in?secret=ABC&issuer=Prime50");
});
