# UC Clarity — Implementation Plan

This document outlines the phased build plan, file-by-file inventory, and end-to-end verification checklist for **UC Clarity**.

---

## Phase 1: Project Setup, Schema & Deterministic Core
**Goal:** Establish the Next.js TypeScript workspace, single-source-of-truth knowledge base, domain types, and zero-hallucination pricing math.

1. Initialize Next.js App Router project (`TypeScript`, `Tailwind CSS`, `lucide-react`, `@google/genai`).
2. Create `.env.example` documenting `GEMINI_API_KEY`.
3. Author `/data/knowledge_base.json` with:
   - `metadata`: `gst_rate: 0.18`, cities (`Kolkata`, `Bengaluru`, `Gurugram`), warranty rules, and factual local-vendor comparison baselines.
   - `services`:
     - **AC & Appliance Repair:** *Foam-Jet AC Service* (`₹599`), *AC Cooling Check & Repair* (`₹299`).
     - **Kitchen & Bathroom Deep Cleaning:** *Complete Kitchen Cleaning* (`₹999`), *Regular Chimney & Stove Clean* (`₹399`), *Intense Bathroom Cleaning* (`₹499`).
   - `rate_cards`: Deterministic mid-job add-ons (*AC Gas Refill ₹2,400–₹2,900*, *AC Capacitor ₹450–₹750*, *AC PCB Repair ₹1,200–₹1,800*, *AC Drain Pipe Flush ₹300–₹500*, *Chimney Deep Degrease ₹599*) with 2-step proof checklists and Yes/No diagnostic questions.
   - `rag_chunks`: Structured scope, comparison, diagnostic, and free post-service upkeep tips.
4. Build `lib/types.ts` (service, cart, booking, tool request/response, guardrail flags, trace telemetry).
5. Build `lib/pricing.ts` (base price lookup, exact 18% GST calculation, all-in total, rate-card variance check, add-on probability breakdown).
6. Build `lib/seed.ts` (active *Split AC Service & Repair — Technician On-Site* booking + 45-day *Complete Kitchen Deep Clean* and 60-day *Split AC Foam-Jet Service* completed bookings).

---

## Phase 2: Local RAG, Agentic Router, 4 Tools & Guardrails
**Goal:** Implement `/api/agent` with Gemini 2.5 Flash function-calling + vision, local TF-IDF RAG, automatic deterministic fallback, and strict guardrails.

1. Build `lib/rag.ts`:
   - Lightweight TF-IDF + category/workflow/tag boost retriever over `knowledge_base.json`.
   - Returns top 3 chunks with IDs, titles, and scores for trace telemetry.
2. Build `lib/guardrails.ts`:
   - `enforceZeroHallucinatedPrices()` — verifies and pins all prices & 18% GST totals to `lib/pricing.ts`.
   - `enforceNonPushyCheckin()` — strips booking CTAs when `Cooling great` or `Still spotless` is selected.
   - `enforcePhotoHumanConfirm()` — requires 1-tap human confirmation whenever an image is uploaded without `human_confirmed_issue`.
   - `enforcePolicyLanguage()` — strips any accidental discount/coupon or local-vendor referral phrasing.
3. Build `lib/agent.ts`:
   - Implements the 4 tools (`compare_local_quote`, `simulate_all_in_bill`, `verify_onsite_quote`, `run_home_care_checkin`).
   - Integrates `@google/genai` (`gemini-2.5-flash`) with tool declarations and optional image vision part.
   - Wraps Gemini call in safe try/catch + timeout fallback to deterministic routing so every scenario works with or without `GEMINI_API_KEY`.
   - Records `latency_ms`, `mode`, `selected_tool`, `rag_chunks`, and `guardrails_passed` for the `Agent Trace` drawer.
4. Build `app/api/agent/route.ts`:
   - Validates request JSON and returns `{ tool_used, card_payload, assistant_note, trace }`.

---

## Phase 3: Zero-Friction Core UI (3 Screens + State Persistence)
**Goal:** Build the centered mobile-web UC interface (`430px` frame) with uninterrupted browsing, cart math, and `localStorage` persistence.

1. Build `lib/storage.ts` and global React context in `app/layout.tsx`:
   - Persists `city` (`Kolkata` | `Bengaluru` | `Gurugram`), `cart`, `bookings`, `checkinHistory`, and `latestTrace`.
2. Build `components/AppShell.tsx`:
   - Sticky Top Bar with city selector dropdown and subtle **`Agent Trace`** toggle pill (off by default).
   - Sticky Bottom Tab Bar (`Home` and `Bookings`).
3. Build **Screen 1 (`app/page.tsx` + `components/HomeCareStrip.tsx`)**:
   - 2-category grid (**AC & Appliance Repair**, **Kitchen & Bathroom Deep Cleaning**) linking into `/services`.
   - **My Home Care** strip showing the 45-day Kitchen Clean and 60-day AC Service cards + **"Demo: Preview 45-Day Check-In"** toggle pill.
4. Build **Screen 2 (`app/services/page.tsx`, `components/ServiceCard.tsx`, `components/CartBar.tsx`, `components/CheckoutPreviewModal.tsx`)**:
   - Category filter tabs, UC-style service cards with `Add` / quantity stepper, and quiet inline `"Estimate real bill / Compare quote"` links.
   - Sticky `CartBar` displaying item count, Base Total, exact **18% GST**, and **All-In Total**.
   - Simulated `CheckoutPreviewModal` (informational order summary only, no payment).
5. Build **Screen 3 (`app/bookings/page.tsx`)**:
   - Active On-Site card (*Split AC Service & Repair — Technician On-Site*) with prominent **"Verify an extra quote"** CTA.
   - Completed **My Home Care** cards with 1-tap **"5-Second Health Check"** CTAs and saved check-in history badges.

---

## Phase 4: UC Clarity Contextual Overlay & Agent Trace Drawer
**Goal:** Implement the contextual bottom sheet, multimodal inputs, 4 interactive tool cards, and live telemetry drawer.

1. Build `components/ClarityFloatingPill.tsx`:
   - Compact indigo/teal (`#4F46E5` / `#0D9488`) pill at bottom-right, dynamically offset *above* the `CartBar` when items are in cart so it never overlaps `Add` or `View Cart`.
2. Build `components/ClaritySheet.tsx`:
   - Screen-aware quick-action chips (2–3 relevant prompts per screen).
   - Voice Mic button using Web Speech API (`SpeechRecognition`) with graceful fallback to text input when unsupported.
   - Optional Camera/Photo upload icon with client-side preview & resize.
3. Build the 4 specialized result cards in `components/clarity-cards/`:
   - `QuoteComparatorCard.tsx` (side-by-side Equipment, Warranty, All-In Price incl. 18% GST)
   - `BillSimulatorCard.tsx` (2–3 quick-tap inputs -> Base + 18% GST + Add-On Probability Bar)
   - `FairQuoteVerifierCard.tsx` (extra quote selector/input + 2 Yes/No checks -> Rate-Card Check + 2-Step Proof Checklist + Guidance Badge)
   - `HomeCareCheckinCard.tsx` (1-tap condition chips + photo human-confirm `[Yes / No]` gate + free upkeep tip or smallest targeted service jump)
4. Build `components/AgentTraceDrawer.tsx`:
   - Slide-down / expandable telemetry panel triggered by the header `Agent Trace` pill.

---

## Phase 5: Documentation & End-to-End Verification

### File-by-File Inventory
| Path | Responsibility |
| :--- | :--- |
| `data/knowledge_base.json` | Services, deterministic rate cards, 18% GST config, RAG chunks |
| `lib/types.ts` | Shared TypeScript interfaces |
| `lib/pricing.ts` | Deterministic totals, 18% GST, rate-card verification |
| `lib/rag.ts` | Local TF-IDF + metadata chunk retriever |
| `lib/guardrails.ts` | Runtime invariants (prices, non-pushy, photo confirm, policy) |
| `lib/agent.ts` | Gemini 2.5 Flash router + deterministic fallback + 4 tools |
| `lib/seed.ts` & `lib/storage.ts` | Seeded bookings & `localStorage` persistence |
| `app/api/agent/route.ts` | Server API endpoint |
| `app/page.tsx`, `app/services/page.tsx`, `app/bookings/page.tsx` | The 3 core screens |
| `components/*` | Shell, Cart, Checkout Modal, Clarity Sheet, 4 Tool Cards, Trace Drawer |
| `README.md`, `ARCHITECTURE.md`, `IMPLEMENTATION_PLAN.md` | Product guide, architecture, and build plan |

### Verification Checklist
- [ ] **Build & Types:** `npm run lint` and `npm run build` succeed cleanly with zero errors.
- [ ] **Zero-Friction Fast Path:** `Home -> Services -> Add -> Cart -> Checkout Preview` completes with zero AI pop-ups or interruptions.
- [ ] **Deterministic Pricing:** Cart totals and all 4 Clarity tools compute exact `Base + 18% GST` matching `knowledge_base.json`.
- [ ] **Scenario 1 (Local Quote Comparator):** `"Local guy quoted ₹500 for AC service"` renders factual UC vs. Local comparison with zero vendor referrals.
- [ ] **Scenario 2 (Bill Simulator):** Quick taps render Base + 18% GST + Add-On Probability Bar (`65% | 25% | 10%`).
- [ ] **Scenario 3 (On-Site Verifier):** *AC Gas Refill — ₹3,500* + 2 Yes/No checks flags standard rate card (`₹2,400–₹2,900`), renders 2-step PSI + leak-test proof checklist, and shows guidance.
- [ ] **Scenario 4 (45–60 Day Check-In):**
  - `Cooling great` / `Still spotless` shows 1 free upkeep tip, **"No booking needed yet"**, and **no booking CTA**.
  - Photo upload always triggers **1 mandatory human confirmation tap** before recommending any package.
- [ ] **Fallback & Trace:** All 4 workflows succeed with `GEMINI_API_KEY` unset, and `Agent Trace` displays tool, RAG chunks, guardrails passed, and latency.
- [ ] **Responsive Layout:** Centered `430px` frame on desktop and full-bleed on `375px` mobile; floating `UC Clarity` pill sits cleanly above `CartBar` without overlapping `Add` or `View Cart`.
