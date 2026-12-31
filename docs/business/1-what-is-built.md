# What is built

As of 27 December 2026, commit `44a63f1`. Prime50 is a working web app with invented sample data. It is ready to show the team, and **not ready for real families**. The [main README](../../README.md) has the full rules and setup steps.

## For families

- Sign up by mobile code, Google or email.
- Book a visit, see the helper's photo, checks and past visits, and give a four-digit start code at the door.
- Plans that show visits used and left, and what costs extra.
- UPI, card, net banking and wallet screens, in rupees or US dollars.
- A live map while the helper is on the way.
- A family circle, where each relative sees only what is switched on.
- Medicine tracker, missed-medicine alerts, blood pressure and sugar log, and a one-page summary for the doctor.
- Documents in one place, errand spending with receipts, chat with a care manager, and a guide to government benefits.
- Complaints with a number, a named person and a deadline.

## For members aged 50 and over

- Easy Mode, with large text and buttons.
- SOS, the morning Chai check-in, voice postcards (Yaadein), a printed weekly page, clubs and Scam Shield.

## For helpers

- Apply on a phone with a photo, ID, police certificate and training certificate, and take five short lessons.
- Choose slots or full days, leave and bank details. Accept or decline jobs, with the pay shown first.
- See each month's visits and pay, the level reached and what is left to the next. Ask for an advance.
- Nobody gets a job before the desk approves them.

## For the desk

- Check applications, answer SOS alerts, handle complaints, find replacements and prepare payouts.
- See every helper's month, and change every rate and level.
- Three access areas: customers, helpers, and money and business. Admins sign in with a second code.
- Pages for hospital discharges and employers.

## For visitors

- Public website with contact and careers pages, and a guide that explains the service and books a first visit by text or voice.

## How it is made

One Next.js and React app with a PostgreSQL database. Customer, helper and business records are in separate tables of one database, because a visit needs both the customer and the helper. Papers and bank details are encrypted.

## Not real yet

| Part | Today |
| --- | --- |
| Text codes and Google sign-in | Simulated |
| WhatsApp, calls and SMS | Saved in the app, never sent |
| Payments | Practice mode, no money moves |
| Helper payouts | Listed. The desk sends them from the bank |
| SOS | Reaches the desk's screen and is repeated until answered. No phone rings |
| ID and police checks | Ticked by hand |
| Android and iPhone apps | Written, never run on a phone |

## Not tested yet

Real keys for any outside service, heavy use, restoring a backup, an outside security check, and a trial with people over 50.
