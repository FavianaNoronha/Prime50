# Roadmap

> **Unverified research.** Market figures, prices, targets and legal points here have not been checked by an accountant, a lawyer or an auditor. Check them before relying on them.

## The analysis

Do not try to build every enterprise feature before talking to real users. Execute in three tight gates:

1. **Gate 1: Internal Staging & Security Hygiene (Weeks 1–2)**
* Finish Render deployment with separate `staging` and `production` environments; rotate and secure the OpenRouter key.
* Register for **TRAI DLT**, **WhatsApp Business API**, and **Razorpay** merchant onboarding (these approvals take 1–2 weeks in India, so start immediately).
* Add Privacy Policy, Terms of Service, Medical Disclaimer, and AI red-flag guardrails to the web app.

2. **Gate 2: Real Rails & Usability Trial with 50+ Users (Weeks 3–5)**
* Wire up real OTP, WhatsApp alerts, UPI payments, and Exotel/Twilio SOS voice escalation.
* Run a **usability test with 8–10 real adults aged 55–75** on actual Android phones and iPhones—watch where they hesitate on Easy Mode, SOS, and Chai check-ins, and strip out friction.
* Complete backup-restore drills and a baseline security audit.

3. **Gate 3: Closed Paid Pilot in One Micro-Zone (Weeks 6–10)**
* Onboard **15–25 paying families** in a single dense neighbourhood with **5–8 fully background-verified helpers**.
* Measure helper on-time rate, SOS acknowledgement time (target <60 seconds), medicine-reminder engagement, and actual unit economics per visit before expanding to a second zone or opening public sign-ups.

## Where things stand

| Gate | Done | Still to do |
| --- | --- | --- |
| 1. Staging and security | Privacy page, terms, disclaimer, team test version prepared | Switch on the test version, replace the OpenRouter key, separate staging and live, start the SMS, WhatsApp and Razorpay applications |
| 2. Real services and user trial | Code for text codes, WhatsApp and payments | Real keys, SOS phone calls, trial with 8 to 10 people, restore test, security audit |
| 3. Paid pilot | Nothing yet | Helpers, families, insurance, legal advice |

The [earlier research](3-name-and-market-research.md) suggests a smaller first step: five paying families in one town, served largely by hand, before the 15 to 25 families of gate 3. Both can be true, with five families as the start of the pilot.
