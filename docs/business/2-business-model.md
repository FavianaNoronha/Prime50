# Business model

> **Unverified research.** Market figures, prices, targets and legal points here have not been checked by an accountant, a lawyer or an auditor. Check them before relying on them.

## The analysis

Your current feature set (tiered visit plans, UPI payments, errand expenses, verified helpers, SOS desk, and care manager chat) naturally maps to a **Managed Subscription + Pay-Per-Use Concierge Model**. Comparing it against Indian benchmarks clarifies what to adopt and what to avoid:

| Dimension | **Emoha** (Elder Care Benchmark) | **Zepto / Blinkit** (Quick Commerce) | **Prime50** (Recommended Production Model) |
| --- | --- | --- | --- |
| **Core Model** | Annual prepaid SaaS/care subscriptions + partner-fulfilled add-ons | Inventory-led dark stores + hyperlocal delivery + brand ad revenue | **Hybrid**: Recurring monthly/quarterly care plans + on-demand visit top-ups + errand pass-through |
| **Pricing Structure** | 4 tiers: ₹1,999 to ₹10,999/month (billed annually, GST incl.) covering check-ins, SOS, and nurse/doctor visits; extras billed separately | Thin product margins + handling/platform fees + surge pricing + ad slots | Base safety/check-in plan (₹1,499–₹2,499/mo) + visit-bundled plans (₹4,999–₹9,999/mo) + NRI/global tier |
| **Supply Strategy** | Asset-light partner network for clinical/home care + dedicated Care Coordinators | High-density micro-hubs (2–3 km radius) to guarantee <10 min SLA | **Hyperlocal pods** (start with 1–2 dense clusters of 3–5 km radius) with vetted, trained helpers on guaranteed minimum retainers |
| **Revenue Levers** | Subscription lock-in, high-margin clinical add-ons, equipment shop, insurance/senior living referrals | Order frequency, basket size (AOV), ad monetisation | Subscription retention (LTV), extra visit packs, partner commissions (diagnostics, pharmacies, physio) |

### What to borrow and what to reject

* **Borrow from Emoha:** Separate **recurring peace-of-mind** (check-ins, SOS coordination, care manager) from **variable clinical/physical costs** (extra hours, medical equipment, ambulance, hospitalisation). Always quote extras upfront so margins never bleed.
* **Borrow from Zepto/Blinkit:** **Micro-zone density.** Do not launch across an entire city. If your helpers travel 12 km between visits, fuel/time kills unit economics and SOS response fails. Lock down 1–2 neighbourhoods first until helper utilisation exceeds 65–70%.
* **Reject from Zepto/Blinkit:** Discount-led acquisition and pure gig-worker churn. Families will not let a random gig worker into an elderly parent's home for ₹200 off. Retention depends on **familiar faces** (assigning 1 primary + 1 backup helper per household).

### How to analyse your unit economics before scaling

Track five metrics in a simple monthly sheet:

1. **Contribution Margin per Visit:** `(Revenue per visit) - (Helper payout + travel allowance + payment gateway fee + SMS/WhatsApp cost)`. Target **≥ 30–35%** gross margin on visits and **≥ 60%** on base subscription fees.
2. **Helper Utilisation Rate:** `(Paid visit hours) / (Total scheduled shift hours)`. Below 50%, retainers burn cash; above 80%, you lose buffer for SOS and replacements.
3. **Breakage vs. Usage:** On bundled plans (e.g., 8 visits/month), track actual visits consumed.
4. **CAC Payback Period:** Marketing/sales cost to acquire one paying family divided by monthly gross profit. Aim for payback within **3–4 months** (faster if you sell quarterly/annual plans like Emoha).
5. **90-Day Family Retention & Replacement Rate:** Percentage of visits requiring an emergency backup helper. If no-shows exceed 5%, trust collapses.

## How this compares with the app

### The three price lists

| | In the app now | This analysis | [Earlier research](3-name-and-market-research.md) |
| --- | --- | --- | --- |
| Without visits | None | ₹1,499 to ₹2,499 a month | None |
| Entry plan | ₹3,499 a month, 3 visits | ₹4,999 to ₹9,999 a month with visits | ₹5,999 a month in India: 4 home visits and 1 doctor visit |
| Larger plan | ₹6,999 a month, 8 visits | Inside the same range | Not recommended yet |
| Overseas | $45 and $89 a month | A separate tier, no price | $99 a month: 4 home visits and 2 doctor visits |
| Other | ₹999 for one visit, ₹18,999 for 30 days after hospital | Extra visit packs | ₹999 for one doctor visit |

**They agree on** starting in one small area, charging extras separately, and winning on familiar, reliable helpers instead of discounts.

**They differ on** price and on plans without visits. The research starts with one offer, sold by hand to five families.

The later [launch pricing blueprint](7-launch-pricing.md) makes this analysis exact, with three tiers at ₹1,499, ₹4,999 and ₹8,999.

### A margin check on the plans in the app

> Helper pay changed on 31 December 2026. See [Helper pay](9-helper-pay.md). The table below uses the earlier amounts.

The app assumed a helper earns ₹600 for a doctor visit and ₹300 to ₹420 for most others. Hospital emergencies pay ₹1,500. If every visit in a plan is a doctor visit:

| Plan | Price | Helper pay | Left before all other costs |
| --- | --- | --- | --- |
| Essential, 3 visits | ₹3,499 | ₹1,800 | ₹1,699 (49%) |
| Complete, 8 visits | ₹6,999 | ₹4,800 | ₹2,199 (31%) |

The care manager, travel, payment fees, messages, insurance and tax still come out of what is left. On the research's costs a care manager is ₹750 to ₹1,500 a family, so Complete is thin when all 8 visits are used. The helper pay is an assumption in the code, so ask real helpers first.

### The five numbers

The app has the records behind helper pay, visits used, replacements and on-time arrival. It has no single page showing these five numbers, and it does not hold marketing cost.
