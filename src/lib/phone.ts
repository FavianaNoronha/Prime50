// Mobile numbers. No database access, so it can be used on screens and unit tested.

/** Turns what people type into one form, +919876543210. Ten digits are taken as an Indian number. Null when it cannot be a mobile number. */
export function toPhone(typed: string): string | null {
  const s = typed.replace(/[\s().-]/g, "").replace(/^00/, "+");
  if (/^(0|91|\+91)?[6-9]\d{9}$/.test(s)) return `+91${s.slice(-10)}`;
  return /^\+(?!91)[1-9]\d{7,14}$/.test(s) ? s : null;
}
export const showPhone = (p: string) => (p.startsWith("+91") ? `+91 ${p.slice(3, 8)} ${p.slice(8)}` : p);

/** How to reach somebody. People who joined with a mobile number may have no email. */
export const contactOf = (u: { phone: string | null; email: string | null }) => u.phone ?? u.email ?? "no number or email yet";
export const isDemo = (u: { email: string | null }) => !!u.email?.endsWith("@demo.prime50.in");
