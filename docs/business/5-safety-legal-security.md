# Safety, legal and security

> **Unverified research.** Market figures, prices, targets and legal points here have not been checked by an accountant, a lawyer or an auditor. Check them before relying on them.

## The analysis

Elder care carries **physical, medical, financial, and data liability**. Add these safeguards before onboarding a single real family:

### A. Physical & Operational Safety

* **Mandatory Verification Lifecycle:** Do not just upload IDs. Run **Aadhaar/PAN eKYC** (via Digio/Signzy/IDfy), **court-record/criminal background checks**, and local **police verification** with expiry tracking (re-verify annually). Block helper activation in the database unless all checks are marked `VERIFIED`.
* **Geofenced Check-In & Check-Out:** Pair your door start-code with GPS geofencing (within 100–200m of the member's home) and an end-of-visit selfie/checklist so your desk knows immediately if a helper leaves early or doesn't arrive.
* **Strict Scope-of-Care Boundary:** Clearly classify helpers as **non-clinical companions/attendants** unless they hold verified nursing licences. Prohibit non-clinical helpers from administering injections, changing IV lines, or altering medication doses.
* **Errand & Cash Handling Limits:** Cap cash/UPI errand advances (e.g., ₹2,000 per visit), require photo receipts uploaded in-app before settlement, and prohibit helpers from accessing ATM PINs, OTPs, or banking passwords.
* **SOS Fallback SOP:** Software can fail during network drops. Print and give every member a **physical laminated emergency card** (or fridge magnet) with your 24/7 landline/helpline number and local ambulance (108) / police (112) numbers.

### B. Legal, Privacy & DPDP Act Compliance (India)

* **Digital Personal Data Protection (DPDP) Act Compliance:** Because Prime50 stores medical histories, prescriptions, doctor PDFs, and government IDs, you are a **Data Fiduciary**. You must add:
* Plain-language **Consent & Privacy Notice** specifying what data is collected, why, and who it is shared with (family circle, helpers, doctors).
* Separate explicit consent before using data for analytics or AI features.
* A **Grievance Officer** contact on the website and a working **data deletion / account erasure** workflow.
* Data Processing Agreements (DPAs) with third-party vendors (cloud, WhatsApp, AI providers).

* **Medical & Emergency Disclaimers:** Your Terms of Service and SOS screen must explicitly state that Prime50 is a **care coordination and assistance service, not a hospital, medical provider, or statutory emergency service**, and that in life-threatening emergencies users should also call 108/112 directly.
* **AI Guardrails:** Configure your AI guide to **never diagnose symptoms, recommend dosages, or override a doctor's prescription**. If a user types or speaks red-flag symptoms (chest pain, stroke signs, fainting, heavy bleeding), the AI must immediately trigger the SOS flow instead of chatting.

### C. Cybersecurity & Reliability (Pre-Launch Must-Haves)

* **Encryption & Secrets:** Enforce HTTPS/TLS everywhere, encrypt sensitive columns (IDs, medical documents, bank details) at rest using KMS, and move all API keys (including OpenRouter) to environment secrets—never in GitHub.
* **RBAC & Immutable Audit Logs:** Log every staff action—who viewed a member's medical PDF, who approved a helper, who closed an SOS alert—with timestamps.
* **Security & Load Testing:** Run a basic **VAPT (Vulnerability Assessment and Penetration Testing)** via a CERT-In empanelled or reputable security auditor, test **database backup restoration** (an untested backup is not a backup), and load-test your SOS endpoint so concurrent alerts never queue or drop.
* **Insurance:** Before commercial launch, secure **Commercial General Liability (CGL)** and **Errors & Omissions (E&O)** insurance covering home visits and helper incidents.

## How this compares with the app

**In place** means the code does it. It does not mean a lawyer or an auditor has approved it.

| Point | State | What is missing |
| --- | --- | --- |
| Helpers blocked until checked | In place | Checks are ticked by hand. No ID service or court-record check |
| Yearly re-check | Missing | Papers have no expiry date |
| Start code at the door | In place | |
| Location check | Partly | The place of check-in is saved, but not compared with the member's home |
| Check-out photo, leaving early | Missing | The helper fills in a checklist and report |
| Helpers do not give medical care | Partly | Stated in the terms and on the website. Nursing needs a nurse-level helper. No written rule on injections or IV lines |
| Errand spending | Partly | Receipts can be added but are optional. No limit per visit |
| Printed emergency card | Partly | A digital member card exists. A printed card needs a real helpline number |
| Privacy page and consent | Partly | Written from what the code does. Needs a lawyer |
| Separate consent for AI | Missing | |
| Grievance Officer | Missing | Complaints have a named person, but no officer is published |
| Account deletion | In place | |
| Vendor agreements | Missing | Needs signing with each company |
| Not a hospital or emergency service | In place | Terms, footer and SOS screen point to 112. The desk's SOS screen shows 108 and 112 first |
| AI and danger signs | Partly | Words like chest pain or stroke skip the AI. The member's helper prepares an SOS, and the public guide says to call 112. Tested in the listed words only |
| Encryption | Partly | Papers, photos, voice notes and bank details are encrypted. Health notes and medicines in the database are not separately encrypted |
| Staff access and log | Partly | Three areas, and opening member files, ID papers and bank details is logged. The log can be changed by someone with database access |
| Security audit, load test, restore test | Missing | |
| Insurance | Missing | |
