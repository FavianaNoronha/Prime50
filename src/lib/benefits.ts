// Employer benefit codes. Pure, so it can be unit tested.
export interface BenefitAccount { companyName: string; isActive: boolean; expiresAt: Date | null; seatsUsed: number; seatsTotal: number }

/** Why a code cannot be used, in words for the person, or null when it can. */
export function benefitProblem(a: BenefitAccount, alreadyMember: boolean, now = new Date()) {
  if (!a.isActive) return "That benefit code is not valid.";
  if (a.expiresAt && a.expiresAt <= now) return `The ${a.companyName} benefit code has expired.`;
  if (!alreadyMember && a.seatsUsed >= a.seatsTotal) return `All ${a.companyName} seats are in use.`;
  return null;
}
