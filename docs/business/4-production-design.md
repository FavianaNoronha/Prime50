# Production design

> **Unverified research.** Market figures, prices, targets and legal points here have not been checked by an accountant, a lawyer or an auditor. Check them before relying on them.

## The analysis

Moving Prime50 from a working local demo to a production-grade elder care platform requires upgrading four pillars simultaneously: **business model mechanics, production architecture, UX/service design, and India-specific safety and legal compliance**.

A demo on a Mac with a free Mumbai database and simulated integrations will break under real-world elder care conditions. Here is what a production baseline requires:

### UX & Interface Design (Dual-Persona Standard)

* **For 50+ Members (Easy Mode):** Enforce WCAG AAA contrast ratios, minimum **18–20px body text**, **48x48px touch targets**, zero swipe-only gestures, high-visibility colour coding (green for confirmed, red strictly for SOS), and **voice-first fallback** in English plus regional languages.
* **For Families (Buyer Mode):** Design around **status transparency**. The home screen should answer three questions in 3 seconds: *Was today's check-in done? Were medicines taken? When is the next helper visit?*
* **For Helpers (Supply Mode):** Offline-tolerant, low-bandwidth mobile screens with icon-driven flows, simple OTP/start-code entry, and instant earnings visibility.

### Infrastructure & Real Integrations (Replacing "Not Real Yet")

| Layer | Current Demo State | Production Requirement |
| --- | --- | --- |
| **Hosting & DB** | Local Mac + Free DB | Managed Postgres (e.g., AWS RDS Mumbai `ap-south-1`, Supabase Pro, or Render Managed Postgres) with **automated daily backups, Point-in-Time Recovery (PITR)**, and staging vs. production separation. |
| **Auth & OTP** | Simulated | **TRAI DLT-registered SMS** (MSG91 / Kaleyra / Exotel) + Firebase Auth / Google OAuth. In India, unregistered transactional SMS will be blocked by telecom operators. |
| **WhatsApp** | Simulated | Official **WhatsApp Business API** (via Interakt, Gupshup, or Meta Cloud API) with pre-approved templates for visit alerts, missed-dose reminders, and SOS escalations. |
| **Payments & Payouts** | Simulated / Manual Bank | **Razorpay / Cashfree** for UPI AutoPay (recurring plans) + Payment Links, and **RazorpayX / Cashfree Payouts** for automated helper payouts with TDS/GST invoicing. |
| **SOS & Telephony** | Simulated | **Exotel / Knowlarity / Twilio** programmable voice with automated hunt-groups (rings Desk Agent 1 → Agent 2 → Supervisor → Family) plus direct click-to-call fallback to **112 / 108**. |
| **Mobile Apps** | Untested code | Build and test on physical mid-range Android devices (Redmi/Samsung, which most helpers and many elders use) and iPhones via TestFlight/Internal Testing before launch. |
| **AI Guide** | OpenRouter key | Server-side API proxy (never expose keys client-side), strict rate-limiting, prompt-injection filters, and **hard medical guardrails** (see Section 3). |

## How this compares with the app

| Point | State |
| --- | --- |
| Easy Mode text and buttons | 22 px base text and 60 px buttons. Elsewhere the base is 16 px and buttons are 44 px, below the 48 px asked for |
| AAA contrast | Not measured |
| Voice | Voice postcards, a read-aloud bulletin and a voice guide. Browser voice input does not support Konkani or Tulu |
| Helper phone screens | Built. Medicine ticks and Chai check-ins are kept when offline. Helper screens still need a connection |
| Hosting | A free team test version is ready to switch on. A paid setup is written in `render.live.yaml` and has not been used |
| Backups and separate staging | Not set up. The free database has no backups |
| Text codes | Written for MSG91, not tried with a real key |
| WhatsApp | Written for Meta's own Cloud API, not tried with a real key |
| Payments | Razorpay and Stripe are written, not tried with real keys. UPI AutoPay is not built |
| Automatic helper payouts, tax papers | Not built |
| SOS by phone call | Not built. Alerts repeat to the desk, and the family is told after 2 minutes |
| AI keys | Kept on the server. The app does not use OpenRouter. It takes an Anthropic or OpenAI key, with a daily limit on the public guide |
