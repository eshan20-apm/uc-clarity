# UC Clarity

**UC Clarity** is an AI-native, mobile-web customer-side companion prototype for **Urban Company** designed to lift **90-day repeat bookings** among settled urban households in India across two core home-care verticals: **AC & Appliance Repair** and **Kitchen & Bathroom Deep Cleaning**.

---

## Problem Solved

Settled urban households who have a smooth initial Urban Company booking frequently fail to rebook within 90 days due to three customer-side frictions:

1. **Pre-Booking Hesitation & Price Comparison:** Customers window-shop against local vendor quotes and hesitate over unclear scopes, hidden inspection fees, or surprise 18% GST totals.
2. **On-Site Diagnostic Skepticism:** When a technician quotes an extra mid-job repair (e.g., an ₹3,500 AC gas refill), customers lack an objective way to verify whether the charge and diagnosis are fair.
3. **Post-Service Dead Zone (Days 45–60):** After payment, customers receive only a rating prompt and generic promo banners with no practical home-care guidance—causing them to forget the app until an issue becomes urgent.

### Non-Negotiable Product Guardrails
- **Zero Friction for Fast Bookers:** The core booking flow (`Home -> Services -> Add -> Cart`) contains zero pop-ups, interstitials, or mandatory AI steps.
- **No Discounts or Ops Changes:** Never offers coupons, discounts, memberships, or alters technician assignment/pay.
- **No Local Competitor Referrals:** Comparisons stay objective around Urban Company's equipment, process, fixed rate card, and warranty—never advising the user to hire a local vendor.
- **Informational Prototype Only:** Checkout ends at a simulated Order Summary preview (no real payment, no scraping, no real UC account actions).
- **Zero Hallucinated Prices:** Every price, 18% GST calculation, and standard rate-card range is computed deterministically in code from `/data/knowledge_base.json`.

---

## Tech Stack

- **Framework:** Next.js (App Router, TypeScript) + Tailwind CSS
- **LLM & Vision:** Google Gemini API (`gemini-2.5-flash`) via `/api/agent` (`process.env.GEMINI_API_KEY`)
- **Local RAG & Deterministic Math:** Lightweight TF-IDF / keyword scoring over `/data/knowledge_base.json` (`lib/rag.ts`) + pure deterministic pricing engine (`lib/pricing.ts`)
- **Voice & Media:** Web Speech API (with clean text fallback) + optional photo upload
- **Persistence:** Browser `localStorage` for cart items, active/completed bookings, city selection, and Home-Care check-in history

---

## `.env` Setup & Local Run

1. Install dependencies:
   ```bash
   npm install
   ```
2. Create `.env.local` from `.env.example`:
   ```bash
   cp .env.example .env.local
   ```
3. Configure your Gemini API key in `.env.local`:
   ```env
   GEMINI_API_KEY=your_google_gemini_api_key_here
   ```
   > **Deterministic Fallback Mode:** If `GEMINI_API_KEY` is omitted, invalid, or rate-limited, `/api/agent` automatically executes deterministic tool routing + local RAG retrieval so all four workflows run end-to-end without degradation.
4. Start the development server:
   ```bash
   npm run dev
   ```
5. Open `http://localhost:3000` (renders in a centered `430px` mobile-app frame on desktop and full-bleed on mobile).

---

## Step-by-Step Live Testing Guide (All 4 Scenarios)

Before or during testing, you can toggle **`Agent Trace`** in the top header bar (off by default) to inspect the live telemetry drawer: *Selected Tool*, *Retrieved RAG Chunks*, *Guardrail Checks Passed*, *Execution Mode*, and *Response Latency*.

### Fast-Booker Sanity Check (Zero Friction)
1. On **Home**, tap **AC & Appliance Repair** or **Kitchen & Bathroom Deep Cleaning**.
2. Tap **Add** on one or more services (e.g., *Foam-Jet AC Service — ₹599*).
3. Confirm the sticky bottom **Cart Bar** updates immediately with **Base Total**, **18% GST**, and **All-In Total**, and opens the simulated Checkout Summary modal with zero AI pop-ups or interruptions.

### Scenario 1: Local Quote Comparator (Pre-Book)
1. On the **Services** screen, tap the quiet inline link `"Estimate real bill / Compare quote"` near a service price (or tap the floating **`UC Clarity`** pill positioned above the Cart Bar).
2. Tap **"Compare with a local quote"** or type/speak:
   > *"Local guy quoted ₹500 for AC service"*
3. **Expected Output:**
   - Side-by-side factual card comparing **Urban Company** vs. **Typical Local Vendor** across **Equipment & Process**, **Post-Service Warranty**, and **All-In Price (incl. 18% GST)**.
   - No recommendation to hire a local vendor and no discounts.

### Scenario 2: All-In "Zero-Surprise" Bill Simulator (Pre-Book)
1. Inside the **UC Clarity** bottom sheet on **Services**, tap **"Estimate my real final bill"**.
2. Answer the 2–3 quick-tap questions (appliance/room type, symptom, last serviced).
3. **Expected Output:**
   - Exact **Guaranteed Base + 18% GST = All-In Total** computed from `knowledge_base.json`.
   - Visual **Likely Add-On Probability Bar** (e.g., *65% Cleaning only | 25% Capacitor/part | 10% Gas refill*) with deterministic rate-card ranges.

### Scenario 3: Live "Fair-Quote" On-Site Verifier (Mid-Job)
1. Switch to the **Bookings** tab in the sticky bottom navigation.
2. Locate the active booking card: *Split AC Service & Repair — Technician On-Site*.
3. Tap **"Verify an extra quote"**.
4. Select or enter/speak: *AC Gas Refill — ₹3,500*.
5. Answer the 2 quick Yes/No diagnostic checks:
   - *"Did the AC cool at all for the first 10 mins?"*
   - *"Did the pro show a PSI pressure gauge?"*
6. **Expected Output:**
   - **Standard Rate-Card Check** flagging whether `₹3,500` is within range or above standard UC rate card (`₹2,400–₹2,900 + GST`).
   - **2-Step Physical Proof Checklist** (standing/running PSI manifold gauge reading + soap-bubble/nitrogen leak test).
   - Clear informational guidance badge: **`Ask Pro for Proof First`** vs. **`Approve with Confidence`**.

### Scenario 4: Smart Home-Care Check-In & Guardrails (Post-Service, Days 45–60)
1. On **Home**, toggle **`Demo: Preview 45-Day Check-In`** in the **My Home Care** strip (or open **Bookings** -> **My Home Care**).
2. **Test Non-Pushy Guardrail:**
   - Tap **"5-Second Health Check"** on *Split AC Foam-Jet Service (60 days ago)* and choose **`Cooling great`** (or on *Complete Kitchen Deep Clean (45 days ago)* and choose **`Still spotless`**).
   - **Expected Output:** 1 practical free upkeep tip, explicit **"No booking needed yet"** status, and **zero booking CTA**.
3. **Test Photo Anti-Hallucination Guardrail:**
   - Upload any kitchen/chimney/bathroom photo via the Camera/Photo icon in **UC Clarity**.
   - **Expected Output:** Visual observation paired with **1 mandatory human confirmation tap** (e.g., *"I see light surface marks — is there sticky grease or hard-water buildup to the touch? [Yes / No]"*) before any service is recommended.
   - Tapping **Yes** (or selecting `Light grease / stains` / `Heavy buildup`) recommends the smallest targeted package (e.g., *Regular Chimney & Stove Clean — ₹399 + 18% GST*) with a 1-tap jump to that service.
