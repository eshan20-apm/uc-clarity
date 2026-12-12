# Product Requirements Document (PRD) — UC Clarity

**Product Name:** UC Clarity  
**Version:** 1.0 (Production-Deployed Prototype)  
**Live App:** https://uc-clarity.vercel.app  
**Repository:** https://github.com/eshan20-apm/uc-clarity  

---

## 1. Product Vision & Goals

**UC Clarity** is an AI-native mobile-web companion for Urban Company built to lift **90-day repeat bookings** among settled urban households in India by replacing price anxiety, mid-job skepticism, and post-service silence with deterministic transparency and honest multimodal guidance.

### Goals
1. Preserve a **zero-friction direct booking flow** (`Home → Services → Slots & Pro → Checkout → Live Tracker`).
2. Provide a **multimodal conversational AI assistant** (text, photo, multi-frame video, and all-India voice input) that helps customers pick the right package through qualifying questions and never pushes unnecessary bookings.
3. Deliver **real-time mid-job work tracking & visual clarity alerts** whenever additional work is flagged during an active service.
4. Enforce **100% deterministic pricing and runtime guardrails** on every response.

### Non-Goals (Prototype Boundaries)
- No real payment processing, gateway integration, or account scraping.
- No coupons, discounts, loyalty credits, or changes to technician payout/assignment operations.
- No backend relational database required for prototype evaluation (catalog & rate cards in `/data/knowledge_base.json`; active cart in `sessionStorage`; bookings, slots, and trace in `localStorage`).

---

## 2. Target Users & Supported Cities

- **Primary Persona:** Settled urban households managing recurring home upkeep across appliances, cleaning, grooming, repairs, and Native smart devices.
- **Supported Cities:** `Bengaluru`, `Kolkata`, `Gurugram` (each with deterministic local-vendor area price averages for transparent mid-job comparisons).

---

## 3. Service Catalog Scope (9 Categories, 21 Services, 17 Rate Cards)

1. **AC & Appliance Repair** (`ac_appliance`) — *Foam-Jet AC Service (₹599)*, *AC Cooling Check & Repair (₹299)*
2. **Kitchen & Bathroom Deep Cleaning** (`kitchen_bath_cleaning`) — *Complete Kitchen Cleaning (₹999)*, *Regular Chimney & Stove Clean (₹399)*, *Intense Bathroom Cleaning (₹499)*
3. **Women's Salon & Spa** (`womens_salon_spa`) — *Roll-On Waxing & Threading Pack (₹699)*, *O3+ Glow Facial & Cleanup (₹899)*, *De-Stress Aromatherapy Body Spa (₹1,299)*
4. **Men's Salon & Spa** (`mens_salon_spa`) — *Haircut, Beard Styling & Wash (₹399)*, *Detan Cleanup & Head Massage (₹499)*
5. **Painting & Waterproofing** (`painting_waterproofing`) — *Dampness & Wall Inspection Visit (₹199)*, *Bathroom / Balcony Waterproofing Coat (₹2,499)*, *Single Room Repainting (₹3,999)*
6. **Electrician, Plumber & Carpenter** (`electrician_plumber_carpenter`) — *Electrician Inspection & Switch Fix (₹149)*, *Plumber Tap / Leak Repair (₹199)*, *Carpenter Hinge & Door Alignment (₹249)*
7. **Native Water Purifier** (`native_water_purifier`) — *Native RO Filter & Membrane Service (₹1,199)*, *Native M1 / M2 RO Installation (₹699)*
8. **Native Smart Lock** (`native_smart_lock`) — *Native Smart Lock Pro Installation (₹999)*, *Smart Lock Calibration & Health Check (₹399)*
9. **Native AC** (`native_ac`) — *Native Inverter AC Deep Foam Service (₹699)*, *Native Smart AC Installation & Pairing (₹1,499)*

All services apply statutory **18% GST** deterministically via `lib/pricing.ts`.

---

## 4. Functional Requirements by Screen & Surface

### FR-1: Global Navigation & Chrome (`components/AppShell.tsx`)
- Centered `430px` mobile-web frame on desktop; full-bleed on mobile.
- **Sticky Top Header:** **Home** title + city selector (`Bengaluru`, `Kolkata`, `Gurugram`), toggleable **Trace** pill (off by default), **Wallet (`₹0`)** icon popover, and **Profile** icon popover.
- **Sticky 6-Tab Bottom Belt:** **UC** (`/`), **Beauty** (`/services?category=womens_salon_spa`), **Native** (`/services?category=native_water_purifier`), **Cleaning** (`/services?category=kitchen_bath_cleaning`), **Repairs** (`/services?category=ac_appliance`), **Bookings** (`/bookings`).

### FR-2: Home Screen (`app/page.tsx`)
1. **Live Search Bar:** `"Search for a service"` filters all 21 services and 9 categories in real time and links directly to the matching highlighted service card.
2. **My Home Care Strip (`components/HomeCareStrip.tsx`):** Placed directly below the search bar at the top of Home; strictly capped to **at most 2 completed past services** (`.slice(0, 2)`) with a `Demo: Preview 45-Day Check-In` toggle and 1-tap **Check-In** CTA.
3. **All Services Grid:** 3×3 category grid displaying all 9 core and `Native` categories below My Home Care.

### FR-3: Services & Cart (`app/services/page.tsx`)
- Scrollable 9-category pill strip + UC-style service cards with rating, duration, inclusions, `Add` / quantity stepper, and quiet `"Estimate real bill / Compare quote"` links.
- Active cart persists in `sessionStorage` (clearing any legacy `localStorage` cart on load so fresh visits always start empty).
- Sticky `CartBar` displays item count, Base Total, exact 18% GST, All-In Total, a **Clear** button, and **Select Slot** CTA.
- Compact floating **UC Clarity** pill sits cleanly above `CartBar`.

### FR-4: Professional & Slot Selection (`/slots`, `app/slots/page.tsx`)
- **Top Section — Select Professional:** Displays **Best Available** first, followed by past professionals (`Rajesh K.`, `Arjun V.`, `Meera N.`) with star ratings, past service experience labels, and open slot counts.
- **Date & Time Slot Boxes:** 4 upcoming date boxes + a 3-column grid of time slots (`09:00 AM`–`06:30 PM`). Selecting a past professional dynamically updates `Available` vs. `Busy` slots according to that professional's bandwidth on the chosen date.
- **Continue to Payment** stores the chosen professional, date, and slot in `AppContext` (`localStorage`) and navigates to `/checkout`.

### FR-5: Checkout & Payment (`/checkout`, `app/checkout/page.tsx`)
- Displays chosen slot & professional (with **Change** link to `/slots`), service line items with quantity controls, deterministic **Base + 18% GST = All-In Payable Total**, and simulated payment selector (`UPI`, `Card`, `Pay After Service`).
- **Pay & Track Booking** creates a live `BookingRecord`, clears the cart, and redirects to `/bookings?track=<bookingId>`.

### FR-6: Bookings, Live Work Tracker & Visual Mid-Job Alerts (`/bookings`, `components/LiveWorkTracker.tsx`)
- **4-Stage Progress Bar:** `Pro En Route` → `Inspecting` → `Working` → `Done`.
- **Live Work Updates Timeline:** Timestamped technician milestones + **Simulate Next Update** demo trigger.
- **Visual Additional Work Clarity Alert (`components/clarity-cards/VisualAuditBlocks.tsx`):**
  1. **`UrgencyMeter`:** 3-step visual bar (`Can Wait` | `Verify First` | `Do Now`).
  2. **Icon Callouts:** Plain-English **Why This Happens** & **Can This Wait?** cards.
  3. **`PriceGaugeBar`:** Side-by-side KPI cards comparing **Local Vendor Avg ({city})** vs. **UC Pro Quoted** (aligned to UC Standard Range + 18% GST) with a horizontal fair-zone range bar and pins.
  4. **`VisualVendorComparison`:** Checkmark/risk-icon matrix comparing Urban Company vs. typical local vendor risks.
  5. **`InteractiveProofChecklist`:** Tap-to-tick 2-step physical proof checklist (`0/2 Checked` → `2/2 Checked`).
  6. **Customer Actions:** *Verify Proof Interactively with UC Clarity*, *Approve at UC Rate Card*, or *Decline (Base Only)*.
- **My Home Care (Completed):** Completed cards with 1-tap **5-Second Health Check** CTAs.

### FR-7: UC Clarity Multimodal Conversational Assistant (`components/ClaritySheet.tsx`, `/api/agent`)
- Multi-turn conversational drawer with starter chips, inline structured cards, and 5 tools (`respond_and_qualify`, `compare_local_quote`, `simulate_all_in_bill`, `verify_onsite_quote`, `run_home_care_checkin`).
- **Booking Discovery:** Asks relevant qualifying questions with clickable chips when a user wants to book but isn't sure which package fits; shows optional **Add & Select Slot** card only once confirmed.
- **Photo & Video Inspection:** Supports `image/*` compression and `video/*` keyframe extraction; pairs Gemini Vision inspection with `bookings_context` (citing how long ago the user took the matching service). If surfaces look clean, states so honestly with a free tip and **zero booking CTA**.
- **All-India Multilingual Voice:** `MediaRecorder` audio capture sent to Gemini Multimodal Audio for automatic detection, verbatim transcription, and same-language replies across all Indian languages (plus language selector and Web Speech API fallback).
- **Agent Trace Drawer (`components/AgentTraceDrawer.tsx`):** Inspects selected tool, execution mode (`gemini-2.5-flash` / `gemini-3.5-flash-lite` / `deterministic-fallback`), retrieved RAG chunks, guardrail pass flags, and latency.

---

## 5. Runtime Guardrails & Non-Functional Requirements

| Guardrail / NFR | Enforcement Mechanism |
| :--- | :--- |
| `zero_hallucinated_prices` | `lib/guardrails.ts` overwrites all totals, 18% GST, and rate-card bounds using `lib/pricing.ts` & `/data/knowledge_base.json`. |
| `non_pushy_check` | Strips `recommended_service` whenever `visual_condition === "clean"`, `service_required === false`, or check-in status is healthy. |
| `photo_human_confirm` | Suppresses package recommendations on uncertain media until 1-tap customer confirmation. |
| `no_competitor_or_discount` | Sanitizes any banned coupon/discount or local-vendor referral language. |
| **Graceful Fallback** | Automatically falls back to `deterministic-fallback` if `GEMINI_API_KEY` is missing or unavailable. |

---

## 6. Success Metrics (Evaluation & Pilot KPIs)

1. **90-Day Repeat Booking Rate:** Lift in households completing ≥1 repeat booking within 90 days across core categories.
2. **Mid-Job Quote Resolution Rate:** Reduction in on-site job cancellations/disputes when additional work is flagged.
3. **Guardrail Compliance Rate:** `100%` pass rate across `zero_hallucinated_prices`, `non_pushy_check`, `photo_human_confirm`, and `no_competitor_or_discount` in `Agent Trace`.
4. **Zero-Friction Booking Completion:** Fast-booker path (`Home → Services → Slots → Checkout`) completes with zero blocking AI prompts.
