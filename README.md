# Prime50

Care coordination for Indian families. A son or daughter anywhere can arrange a verified companion for a parent aged 50 or over, and the parent gets a simple large-button screen of their own. Built for Goa, Mangalore/Udupi and Hyderabad.

> Everyone in the demo data is invented. The company and hospital names are samples, not partners.

## Run it

You need Node.js 20.9 or newer.

```bash
npm install
npm run dev
```

Open http://localhost:3000. The first run creates `.env`, a local database and the demo families.

Use the **Demo: view as** list at the top of the page to become any of these people. Their password is `demo1234`, and every email ends in `@demo.prime50.in`.

| Login | Who they are | Opens |
| --- | --- | --- |
| `rohan` | Son in Bengaluru, mother in Mangalore | `/dashboard` |
| `neha` | Rohan's sister, invited to his family circle | `/dashboard/shared` |
| `clara` | Daughter in London, parents in Goa, pays in USD | `/dashboard` |
| `ananya` | Daughter in the same city as her father | `/dashboard` |
| `suresh` | Pays for himself | `/dashboard` |
| `meera` | Member, 50+ Easy Mode | `/parent` |
| `sharmila`, `savio`, `nithin`, `lakshmi` | Care companions | `/companion` |
| `preethi` | Club host | `/companion` |
| `admin` | Ops desk | `/admin` |
| `nandini` | Care manager, on the ops desk | `/admin` |
| `hospital` | Hospital discharge desk | `/admin/hospital-intake` |
| `hr` | Company HR | `/admin/corporate` |

## What is in it

- **50+ Easy Mode**: warm paper, brass buttons, large type, one column. Soft button clicks can be switched off.
- **Morning Chai & Radio**: a read-aloud bulletin and one button that tells the family all is well. If someone who usually checks in has not, they get a reminder at 11:05, ops is asked to call at 11:30 and the family is told at 11:45.
- **Yaadein**: weekly voice postcards in six languages, with family replies.
- **Sunday Fridge Gazette**: the week on one printed A4 sheet.
- **Voice Wellness**: off until the member switches it on. It compares pace and pauses with that person's own last 90 days. It is not a medical test.
- **Changing a visit**: the family sees the cost before cancelling. More than 4 hours ahead is free, 1 to 4 hours costs half, and later than that costs 75 to 100%. A medical emergency is always free. A visit can move once, free, until 2 hours before.
- **If a companion does not come**: another is found, the visit is refunded and the family gets ₹250 credit. The visit page shows each step, then the new person's photo, name and arrival time.
- **Live map**: the family sees the companion on the way. During the visit it needs the member's own consent. Only the latest position is kept, and it is wiped when the visit ends.
- **Documents**: every paper in one place, encrypted on disk, with search, renewal reminders and a history. Ops sees only papers marked for emergencies.
- **Two-way WhatsApp**: families and members send in papers and worrying messages. Medicines read from a paper wait for someone to approve them.
- **Clubs**: limited places, a waiting list that fills itself, and one tap to move or cancel for rain.
- **Reviews**: only after a finished visit. Low ratings go to ops for a call. "Do not match again" is never shown to the companion.
- **Job requests**: each booking goes to one suitable companion at a time, the family's favourite first, then whoever has been with this member most often. When it is not the usual person, the family is told in plain words. They see the area, time, service and pay, and accept or decline. They have 15 minutes, or 3 when the visit is within 6 hours. A request that arrives at night waits until 7:45 AM. On a no or no answer the next person is asked, and ops is told when nobody is left. Names, addresses and health details open only after a yes. Companions can switch new requests off, and saying no is never counted against them.
- **Joining**: by mobile number and a six-digit code, by Google, or by email and password. Then a few details. A payer can add a member's own number, so a parent signs in on their own phone without a password.
- **Helper applications**: a photo, photo ID, police certificate and training certificate, five short lessons, working days and hours. The desk checks each paper and approves. Nobody can take a job before that.
- **At the door**: the family sees the helper's photo, checks and past visits, and a four-digit start code. The helper types it to begin. If they cannot get it the visit still starts, and the family and the desk are told.
- **Helper pay**: helpers see what is earned, paid and unpaid. The desk prepares payouts up to the last Sunday, sends the money from its own bank and types the reference in. The app moves no money.
- **Help and complaints**: every case gets a number, a named person and a deadline: 8 pm the same day when raised before 5 pm, 11 the next morning when later, one hour when someone feels unsafe. A missed deadline is said out loud to the desk and to the person.
- **Family circle**: invite a brother or sister with a link that works once. They see only what is switched on: visits, health, documents, spending or safety alerts. Everyone shares one to-do list and calendar.
- **Missed medicines**: off until switched on. The member is reminded at 10:30, 15:00 and 21:00 if something is not ticked, and the family is told an hour later.
- **Summary for the doctor**: medicines, blood pressure, sugar and recent visits on one printed page.
- **Spending**: a companion records what they paid for, with the receipt. The family marks it paid back. Prime50 does not move that money.
- **Care manager**: a named person on your team with a chat to the family. You need a real person for this.
- **Government help**: Elderline, the Ayushman card for people over 70, the life certificate and the old age pension, with official links. It never says that someone qualifies. Check `src/lib/schemes.ts` against the official pages every few months.
- **Weak signal**: medicine ticks and chai check-ins made offline are kept on the phone and sent the same day. Health pages are never stored for offline use.

### Extra parts, switched off to begin with

Members see one simple home, a booking screen that needs only taps, and an Emergency button on every page. Families have four tabs: Home, Visits, Health and More.

Everything else starts switched off: Yaadein, the radio, the Gazette, clubs, Voice Wellness, the member's assistant, the suspicious-call check, government benefits, the WhatsApp page, and five of the eight kinds of visit. The person who runs the team turns each one on under **Features** at the desk, everywhere or for one area. A part that is off is gone from the menus, its pages and its APIs, and its data is kept. SOS, check-ins, visits and complaints cannot be switched off.

`FEATURES_DEFAULT="on"` starts with everything on. The older tests use it, and `tests/e2e/pilot.spec.ts` runs with everything off. The list is in `src/lib/features.ts`.

## What is simulated

| Part | Today | To make it real |
| --- | --- | --- |
| WhatsApp | Saved and shown in the app, never sent. A practice chat stands in for a phone | See "Connect WhatsApp" |
| Voice calls and SMS | Recorded, **never placed** | Add a provider in `src/lib/notifications.ts` |
| Sign-in codes by text message | Shown on the screen in demo mode. Left out of a live site without keys | See "Connect sign-in by mobile number" |
| Sign in with Google | A pretend Google page in demo mode. Left out of a live site without keys | See "Connect Google sign-in" |
| Helper payouts | Listed for the desk, who send them from the bank | Connect a payout service |
| Reading photos of papers | Offline, only PDFs with real text can be read. Photos are filed for someone to check | Add `ANTHROPIC_API_KEY` |
| Map | OpenStreetMap pictures | See "Connect Google Maps" |
| Refunds | Listed for ops, who send them by hand | Send them from the payment provider's own dashboard |
| Emergency SOS | Recorded for the ops desk, **no one is called** | Same as above, plus a staffed phone line |
| Payments | Sandbox, no money moves. UPI, cards, net banking and wallets can be picked | See "Connect Razorpay" |
| AI helper | Built-in offline assistant | Add `ANTHROPIC_API_KEY`, or `OPENAI_API_KEY` and `OPENAI_MODEL` |
| English version of postcards told in other languages | Needs an AI key. Without one, the person can type a line in English | Same key as the AI helper |
| Aadhaar and police checks | Ops staff tick them by hand | Connect a verification service |

The live WhatsApp, text message, Google sign-in, Google Maps, payment and AI connections are written but have not been tried with real keys.

## Connect the outside services

All keys go in the `.env` file in this folder, which git ignores. Restart the app after changing it. Never put them in the code or in a chat.

### Connect sign-in by mobile number

1. Open an account with MSG91. In India the business must first be registered for text messages (DLT) with a phone company, and the message wording approved there.
2. Make an approved template with one variable named `otp`, and put the key and template id in `MSG91_AUTH_KEY` and `MSG91_TEMPLATE_ID`.
3. Send one code to your own phone before you tell anyone. The request follows MSG91's v5 flow address and has not been tried with a real account.

Only Indian numbers get a code, and no more than 500 go out in a day. Change that with `SMS_COUNTRIES` and `SMS_PER_DAY`.

### Connect Google sign-in

1. In Google Cloud, make an OAuth client of the type "Web application". It is free.
2. Add `https://YOUR-ADDRESS/api/auth/google/callback` as an allowed return address.
3. Put the two values in `GOOGLE_CLIENT_ID` and `GOOGLE_CLIENT_SECRET`.

Google does not allow its sign-in page inside phone apps, so the button is hidden there.

### Connect WhatsApp

1. At https://developers.facebook.com, create a business app and add WhatsApp. Meta gives you a test number.
2. Copy into `.env`: `WHATSAPP_TOKEN` (from a system user, so it does not run out), `WHATSAPP_PHONE_NUMBER_ID`, `WHATSAPP_APP_SECRET` and `WHATSAPP_NUMBER`. Make up any long word for `WHATSAPP_VERIFY_TOKEN`.
3. **Prime50 needs a public HTTPS address**, because Meta cannot reach `localhost`. Host the app first, and set `APP_URL` to that address.
4. In Meta's WhatsApp settings, set the webhook to `https://YOUR-ADDRESS/api/whatsapp/webhook` with the same verify token, and subscribe to `messages`.
5. Outside 24 hours from a person's last message, WhatsApp only allows approved templates. `.env.example` describes the one to create.
6. In the app, open **WhatsApp**, choose **Connect my phone** and send the code. Phones that are not connected get a polite no.

### Connect Google Maps

In Google Cloud, switch on the Maps JavaScript API and create a key limited to your web address. Put it in `NEXT_PUBLIC_GOOGLE_MAPS_KEY`. Without it, the map uses OpenStreetMap.

For address search and driving times in traffic, switch on Places API (New) and Routes API and make a second key that only those two may use. Put it in `GOOGLE_MAPS_SERVER_KEY`. Without it, times are rough and labelled so.

### Connect Razorpay

1. In Razorpay's **test mode**, create keys and put them in `RAZORPAY_KEY_ID` and `RAZORPAY_KEY_SECRET`.
2. Add a webhook to `https://YOUR-ADDRESS/api/payments/webhook` for `payment.captured`, and put its secret in `RAZORPAY_WEBHOOK_SECRET`.
3. Switch on UPI, cards, net banking and wallets in your Razorpay account. Try each in test mode before using live keys.

### Connect Stripe

Put the secret key in `STRIPE_SECRET_KEY`. Add a webhook to `https://YOUR-ADDRESS/api/payments/webhook/stripe` for the four `checkout.session` events (completed, async payment succeeded, async payment failed, expired), and put its signing secret in `STRIPE_WEBHOOK_SECRET`. Without it, a payment is missed when someone closes the page too early.

### Keep uploaded papers online

Papers are always encrypted by the app before they are saved. To keep them in Supabase instead of on this computer, put the project's **secret key** (Project Settings, API Keys) in `SUPABASE_SECRET_KEY` inside `.env.online`, then run `npm run online:setup` once. It makes a private store called `prime50-files`. On a host, set `SUPABASE_URL` and `SUPABASE_SECRET_KEY`. Papers already saved on this computer are not moved. This has been tested against a stand-in, not yet a real Supabase store.

### Check that the app is alive

`/api/health` answers 200 while the database and the every-minute checks work, and 503 when they do not. Point an uptime monitor at it.

### Timed jobs

While the app runs, it checks unanswered SOS alerts, job requests, missed chai, missed medicines and document renewals every minute by itself. On a host that sleeps, set `TIMERS="off"` and have its scheduler call `/api/cron/chai-check` with the header `Authorization: Bearer CRON_SECRET`.

## Rules the code enforces

- The AI helper only drafts a booking or an alert. Nothing happens until the person confirms.
- A visit report changes medicines only after the companion checks the draft against the prescription.
- One family cannot open another family's records or files.
- A companion cannot be assigned before all three checks are done and ops approves them. Someone who applied in the app also needs an approved photo and all five lessons.
- Google or a mobile number never opens an account just because the email or phone number was typed there once.
- Desk staff have three areas: customers, helpers, and money and business. Each person gets only what their work needs, under Team access. Opening a member file, a helper's ID paper or bank details is written in a log.
- Bank details and all papers are encrypted. A visit can be in only one payout.
- A companion cannot have two visits within 60 minutes of each other, travel time included.
- A paper sent by WhatsApp never changes the medicine list until someone approves it.
- Messages that claim to come from Meta or Razorpay are ignored unless their signature is right.
- Full Aadhaar numbers in typed text and messages are masked. A photo cannot be masked, so people are asked not to send one.

## Assumptions to check

- Visits per plan: Essential 3 a month, Complete 8 a month, Recovery 12 in 30 days.
- What each companion earns per visit (`src/lib/catalog.ts`).
- ₹150 travel pay and ₹150 for an extra hour to the companion, and $3 as the overseas price of the credit and of an extra hour (`src/lib/booking-rules.ts`).
- Browser voice input does not support Konkani or Tulu, so those speakers type or use another language. Some browsers send speech to their own online service.

## A test link for the team

`render.yaml` puts a test version online for free, on Render, using the free online database below. It shows the sample families in demo mode. Nothing opens until someone types the team password, and search engines are told to stay away.

1. Do the steps under "A free online database" first, with `--demo`.
2. On Render choose New, then Blueprint, and pick this repository. Paste the two values from `.env.online`, and choose a `TEAM_PASSWORD` of at least 12 characters.
3. Send the team the address and the password, separately.

Limits of the free plan: it sleeps after 15 minutes without a visitor and takes about a minute to wake, uploaded files are lost when it sleeps, and reminders and SOS follow-ups only run while it is awake. Everyone in the team can open every sample account, so **no real person's details belong in it**. To shut someone out, change `TEAM_PASSWORD`. `npm run test:team` checks all this.

## Put it online

GitHub stores this code but does not run it. `render.live.yaml` describes everything a host needs on Render: the app, a PostgreSQL database and a private disk for encrypted documents. It has been checked as a file, but not yet used on Render.

1. On Render choose New, then Blueprint, and pick the repository and write `render.live.yaml` under Blueprint Path. Fill in the address and contact details it asks for.
2. Copy `FILE_KEY` from Render to somewhere safe. Without it, stored documents cannot be opened again.
3. In Render's shell run `npm run live:admin -- you@your-domain "Your Name"`. It prints a link, valid once, to choose the first admin password. Then it asks you to set up an authenticator app, because admins need a password and a code. If an admin loses their phone and backup codes, run it again with `--new-phone` at the end, once you are sure it is them.
4. Add the keys below as each account is ready: Resend for password emails, WhatsApp, Razorpay.

The live site refuses to start in demo mode, or with weak secrets, no https address or no permanent disk. Its log lists what is not connected yet. **Until WhatsApp and `OPS_WHATSAPP` are set, an SOS only shows on the desk's screen, so someone must be watching it.** It does not call 112.

After a change to `prisma/schema.prisma`, run `npm run live:migration -- short_name`, read the file it writes, and commit it.

Before the first real family: get legal advice on the privacy and terms pages and on health data under India's DPDP Act, and medical advice on the Voice Wellness wording.

### A free online database

The app is React and Next.js on both sides, and its live database is PostgreSQL. Supabase gives a free one in Mumbai, and nothing has to be rewritten.

1. Create a Supabase account and a project. Choose the region **South Asia (Mumbai)**. In the project's API settings turn the **Data API** off, because this app does not use it.
2. Run `npm run online:setup`. The first time it makes `.env.online`. Press Connect in Supabase, choose **Session pooler**, and copy the address and your database password into that file. It stays on your computer.
3. Run `npm run online:setup -- --demo` to make the tables and add the demo families. Leave out `--demo` for an empty database.
4. Close the app if it is open, then run `npm run online:dev`.

Uploaded documents are still saved on the computer that runs the app, not in the database. Your local database stays as it is, and `npm run dev` goes back to it.

The free plan holds 500 MB, has **no backups**, and pauses after a week without use. That is fine for trying things out. Use a paid plan with backups before real families join. Never put the demo families in the live site's database: the live site refuses to start if it finds them.

To use Supabase for the live site, set `DATABASE_URL` in Render to its Session pooler address with `?sslmode=require` at the end, and remove the `databases` part of `render.live.yaml`.

### Contact details

`NEXT_PUBLIC_CONTACT_EMAIL`, `NEXT_PUBLIC_CAREERS_EMAIL`, `NEXT_PUBLIC_CONTACT_PHONE`, `NEXT_PUBLIC_CONTACT_ADDRESS` and `NEXT_PUBLIC_COMPANY_NAME` fill the Contact, Careers, Privacy and Terms pages. Until they are set, the pages say so and point to the form. Build again after changing them. Messages and applications are under Messages for an admin.

## Phone apps

`android/` and `ios/` are Capacitor projects that show the live site, so there is one app to maintain. On top of the website they add daily medicine reminders that ring without internet, the phone's own voice, the phone's document viewer and an offline page.

**Neither app has been built or run on a phone yet.** Tests run the pages against Capacitor's real Android bridge script with a stand-in for the phone. Android needs Android Studio. The iPhone app needs Xcode on a Mac.

1. Put the site online first. Then run `PRIME50_APP_URL=https://your-domain npm run app:sync`.
2. `npm run app:android` or `npm run app:ios` opens the project, ready to run on a phone.
3. `in.prime50.app` in `capacitor.config.ts` and both projects is the app's permanent name. Change it before the first upload or never.

Check on real phones: UPI apps opening from the payment page, camera and file uploads, voice notes, location, reminders, and printing, which opens the browser.

Known risks: Apple can refuse an app that is only a website in a wrapper (guideline 4.2), and Capacitor describes loading a live address (`server.url`) as not intended for production. Both stores expect a health app to come from a registered organisation. Alerts from the server to a closed app (push) are not built; they need Firebase and Apple accounts. WhatsApp carries those alerts.

Without any store, Android's Chrome offers Install app and iPhone's Safari offers Add to Home Screen on the live site.

## Checks

```bash
npm run typecheck
npm test
npm run test:e2e
```

`npm test` runs the rule tests and the API tests. `npm run test:e2e` runs the browser journeys in the Google Chrome on your computer, in six silent groups side by side. Both build the app into a separate folder and use their own databases, so your demo data is not touched. `npm run test:unit` runs the rule tests alone, in under a second.

`npm run db:reset` wipes the local database and puts the demo families back.

## Where things are

- `src/app`: pages and API routes
- `src/lib`: business rules, access checks, payments
- `src/lib/ai`: the helper, its tools, scam checks and visit reports
- `src/components`: screens and shared parts
- `prisma`: database schema and demo data
- [`docs/maps-and-hospitals.md`](docs/maps-and-hospitals.md): the first area, home pins, emergency hospitals and who is sent
- [`docs/business`](docs/business/README.md): what is built, business model, market research, launch safeguards, pricing and roadmap

## Guide for first-time visitors

The front page has **Listen** and **Ask a question**. The guide explains the service, answers questions and books a first visit, by text or voice, in five languages. It cannot read any member's data and saves nothing from the chat. An account, the 50+ check and the booking are saved together only when the visitor submits the form.

- Without `ANTHROPIC_API_KEY` a built-in guide answers. With a key, a real AI answers up to `GUIDE_AI_PER_DAY` messages a day (30 for one visitor), then the built-in guide takes over.
- Reading aloud and listening use the browser's or phone's own speech service. Voices differ by device. The Hindi, Kannada, Telugu and Marathi introductions in `src/lib/ai/guide.ts` need checking by native speakers.

## Name, look and pictures

- The name comes from `NEXT_PUBLIC_BRAND_NAME`. Change it, rebuild the website, and run `npm run app:sync` for the phone apps.
- The coast scene and the people in `src/components/Scene.tsx`, `People.tsx` and `landing/Moments.tsx` are original drawings made for this project. No stock photos are used. If photos are added, use ones with a signed model release, or your own with written consent, and note the source and licence here. Do not present stock models as members.
