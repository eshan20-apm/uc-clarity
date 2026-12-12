# UC Clarity

**UC Clarity** is an AI-native, mobile-web customer-side companion prototype for **Urban Company** designed to lift **90-day repeat bookings** among settled urban households in India across **9 service categories** (including AC & Appliance Repair, Kitchen & Bathroom Deep Cleaning, Women's & Men's Salon & Spa, Painting & Waterproofing, Electrician/Plumber/Carpenter, Native Water Purifier, Native Smart Lock, and Native AC).

- **Live App (Vercel):** https://uc-clarity.vercel.app
- **GitHub Repository:** https://github.com/eshan20-apm/uc-clarity

---

## Problem Solved

Settled urban households who have a smooth initial Urban Company booking frequently fail to rebook within 90 days due to three customer-side frictions:

1. **Pre-Booking Hesitation & Price Comparison:** Customers window-shop against local vendor quotes, hesitate over unclear scopes or surprise 18% GST totals, and struggle to pick the right package.
2. **On-Site Diagnostic Skepticism:** When a technician flags an unexpected extra repair mid-job (e.g., an ₹3,500 AC gas refill or a full concealed plumbing pipeline replacement), customers lack real-time clarity on urgency ("can it wait?"), rate-card fairness, and required physical proof.
3. **Post-Service Dead Zone (Days 45–60):** After payment, customers receive only a rating prompt and generic promo banners with no practical home-care guidance—or get pushed into unnecessary rebookings.

### Non-Negotiable Product Guardrails
- **Zero Friction for Fast Bookers:** The core booking flow (`UC Home -> Services -> Add -> Select Slot & Pro -> Checkout -> Live Tracking`) works uninterrupted with zero mandatory AI steps.
- **No Discounts or Ops Changes:** Never offers coupons, discounts, or memberships, and never alters technician pay.
- **No Local Competitor Referrals:** Comparisons stay factual around Urban Company's equipment, rate cards, and warranty—never advising the user to hire a local vendor.
- **Informational Prototype Only:** Checkout and payments are simulated previews (no real payment processing, no scraping, no real UC account actions).
- **Zero Hallucinated Prices:** Every price, 18% GST calculation, and standard rate-card range is computed deterministically in code from `/data/knowledge_base.json`.
- **Honest Non-Pushy AI:** General queries, booking discovery, and clean photo/video inspections never push unnecessary services.

---

## Tech Stack

- **Framework:** Next.js 15 (App Router, TypeScript) + React 19 + Tailwind CSS v4
- **LLM, Vision & Multilingual Audio:** Google Gemini API (`@google/genai`, `gemini-2.5-flash` with automatic `404` fallback & caching to `gemini-3.5-flash-lite`) via `/api/agent` (`process.env.GEMINI_API_KEY`)
- **Voice Input (All Indian Languages):** Browser `MediaRecorder` (`audio/webm` / `audio/mp4`) sent directly to Gemini Multimodal Audio for automatic detection across Indian languages (Hindi, Bengali, Tamil, Telugu, Marathi, Gujarati, Kannada, Malayalam, Punjabi, Odia, Assamese, Urdu, Hinglish, English-IN), with Web Speech API fallback
- **Local RAG & Deterministic Math:** TF-IDF / weighted keyword scorer over `/data/knowledge_base.json` (`lib/rag.ts`) + deterministic 18% GST & rate-card engine (`lib/pricing.ts`)
- **Persistence:** `sessionStorage` for active cart (so new visits always start empty) and `localStorage` for city, selected slot/pro, live & completed bookings, and Agent Trace telemetry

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
   > **Deterministic Fallback Mode:** If `GEMINI_API_KEY` is omitted, invalid, or rate-limited, `/api/agent` automatically runs deterministic tool routing + local RAG retrieval so core flows still operate end-to-end.
4. Start the development server:
   ```bash
   npm run dev
   ```
5. Open `http://localhost:3000` (renders in a centered `430px` mobile-app frame on desktop and full-bleed on mobile).

---

## Screens & Key Flows

- **Top Header & 6-Tab Bottom Belt (`AppShell.tsx`):**
  - Top header with **Home** title + city selector (`Bengaluru` / `Kolkata` / `Gurugram`), **Trace** drawer toggle (off by default), **Wallet (`₹0`)**, and **Profile** menu.
  - Bottom navigation belt: **UC** | **Beauty** | **Native** | **Cleaning** | **Repairs** | **Bookings**.
- **Home (`/`):** Live **"Search for a service"** bar, **My Home Care** strip at the top (showing at most 2 completed past services + `Demo: Preview 45-Day Check-In` toggle), and the 9-category **All Services** grid.
- **Services (`/services`):** Scrollable 9-category pill bar, UC-style service cards, quiet `"Estimate real bill / Compare quote"` links, and sticky `CartBar` (`Clear` + `Select Slot`).
- **Professional & Slot Selection (`/slots`):** Top **Select Professional** (`Best Available` + past professionals `Rajesh K.`, `Arjun V.`, `Meera N.`), 4 upcoming date boxes, and a time-slot grid whose `Available` vs. `Busy` boxes adapt dynamically to the chosen professional's bandwidth.
- **Checkout & Payment (`/checkout`):** Displays selected slot & pro (with `Change` link), quantity steppers, deterministic **Base + 18% GST = All-In Total**, simulated payment methods (`UPI`, `Card`, `Pay After Service`), and **Pay & Track Booking**.
- **Bookings & Live Work Tracker (`/bookings`):** 4-stage live progress bar (`Pro En Route` → `Inspecting` → `Working` → `Done`), timestamped **Live Work Updates** timeline (`Simulate Next Update` button), proactive **Additional Work Clarity Alerts** (diagnosis, *"Can this wait?"* urgency assessment, deterministic rate card + 18% GST, UC vs. local comparison, 2-step physical proof checklist, Approve/Decline/Verify actions), and **My Home Care** completed cards.

---

## Step-by-Step Live Testing Guide

Toggle **`Trace`** in the top header anytime to inspect live telemetry: *Selected Tool*, *Execution Mode*, *Retrieved RAG Chunks*, *Guardrail Checks Passed*, and *Latency*.

### Scenario 1: Zero-Friction Booking Flow (Services → Slots → Checkout → Live Tracker)
1. On **UC Home**, search `"Plumber"` in the search bar (or tap **Repairs** in the bottom belt and select **Electrician, Plumber & Carpenter**).
2. Tap **Add** on *Plumber Tap / Leak Repair (₹199)* and tap **Select Slot** in the bottom Cart Bar.
3. On `/slots`, switch between **Best Available** and a **Past Pro** (e.g., **Rajesh K.** or **Arjun V.**) and observe the available vs. `Busy` slot boxes update dynamically.
4. Pick a date & time slot → **Continue to Payment** → review exact **Base + 18% GST** on `/checkout` → tap **Pay & Track Booking**.
5. On `/bookings`, tap **Simulate Next Update** to trigger an on-site inspection alert (e.g., *Full Bathroom / Kitchen Pipeline Section Replacement*) showing what is happening, whether it can wait (`Needs Attention Now`), deterministic pricing, local comparison, and 2-step proof checklist.

### Scenario 2: Local Quote Comparator & Bill Simulator (Pre-Book)
1. On `/services`, tap `"Estimate real bill / Compare quote"` or open the floating **UC Clarity** pill.
2. Ask *"Local guy quoted ₹500 for AC service"* → verifies side-by-side comparison (`₹599 + ₹108 GST = ₹707` vs. `₹500` verbal quote) with zero vendor referrals.
3. Ask *"Estimate my real final bill"* → returns guaranteed `Base + 18% GST` and deterministic add-on probabilities (`65% | 25% | 10%`).

### Scenario 3: Live Fair-Quote On-Site Verifier (Mid-Job)
1. Open the **Bookings** tab and locate *Split AC Service & Repair* (or tap **Verify Proof Interactively with UC Clarity**).
2. Inspect the visual breakdown: **Local Vendor Avg ({city})** (e.g., `₹3,900` in Bengaluru, area range `₹3,500–₹4,300`) vs. **UC Pro Quoted** (`₹2,500`, `₹2,950` incl. 18% GST, within UC Standard Rate Card `₹2,400–₹2,900`) plotted on the visual range gauge, alongside the 3-step `UrgencyMeter` (`Verify First`) and tap-to-tick 2-step PSI + leak-test proof checklist.
3. You can also test entering an inflated custom quote (e.g., `₹3,500`) in **UC Clarity** to verify it flags `High vs. Standard Rate Card`.

### Scenario 4: Conversational Booking Help, Clean Photo/Video Check & Multilingual Voice
1. Open **UC Clarity** from Home and ask *"I want to book AC service, not sure which package I need"* → asks qualifying questions with clickable quick-reply chips (`service_required: false`) before recommending a specific package.
2. Upload a **clean kitchen photo or video** via the Camera/Video button → inspects the actual media, cites your past booking (*Complete Kitchen Deep Clean completed 45 days ago*), confirms no service is needed (`Looks Clean · No Service Needed`), gives 1 free upkeep tip, and shows **zero booking CTA**.
3. Tap the **Mic** button and speak in **any Indian language** (Hindi, Bengali, Tamil, Hinglish, etc.) or type in regional script → detects the language, transcribes accurately, and responds in the same language.
