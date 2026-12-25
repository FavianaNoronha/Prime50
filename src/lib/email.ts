import "server-only";

// Resend's email API. It follows their documentation but has not been run with a real key yet.
export const emailLive = () => !!(process.env.RESEND_API_KEY && process.env.EMAIL_FROM);

/** Returns whether it was accepted. Never throws. */
export async function sendEmail(to: string, subject: string, text: string) {
  if (!emailLive()) return false;
  try {
    const res = await fetch("https://api.resend.com/emails", {
      method: "POST", headers: { Authorization: `Bearer ${process.env.RESEND_API_KEY}`, "Content-Type": "application/json" },
      body: JSON.stringify({ from: process.env.EMAIL_FROM, to: [to], subject, text }), signal: AbortSignal.timeout(10_000),
    });
    if (!res.ok) console.error("Email failed:", res.status);
    return res.ok;
  } catch (e) {
    console.error("Email failed:", (e as Error).message);
    return false;
  }
}
