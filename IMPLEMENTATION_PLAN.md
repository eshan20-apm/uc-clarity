# UC Clarity — Implementation Plan & Inventory

This document records the completed implementation phases, current file-by-file inventory, and verification status for **UC Clarity**.

- **Production URL:** https://uc-clarity.vercel.app
- **GitHub Repository:** https://github.com/eshan20-apm/uc-clarity

---

## Completed Phases

### Phase 1: Project Setup, Catalog & Deterministic Core
- Initialized Next.js 15 App Router (`TypeScript`, `Tailwind CSS v4`, `lucide-react`, `@google/genai`).
- Authored `/data/knowledge_base.json` with **9 categories**, **21 services**, **17 rate-card add-ons** (with `urgency_level` and `can_it_wait_note`), **18% GST metadata**, competitor baseline profiles, and **14 RAG chunks**.
- Built `lib/categories.ts`, `lib/types.ts`, `lib/pricing.ts`, `lib/seed.ts`, and `lib/storage.ts` (`sessionStorage` for active cart so new visits start empty; `localStorage` for city, selected slot/pro, bookings, and trace).

### Phase 2: Local RAG, Multimodal Agentic Router & Guardrails
- Built `lib/rag.ts` (local TF-IDF + metadata scorer) and `lib/guardrails.ts` (`zero_hallucinated_prices`, `non_pushy_check`, `photo_human_confirm`, `no_competitor_or_discount`).
- Built `lib/agent.ts` and `app/api/agent/route.ts` with 5 tools (`respond_and_qualify`, `compare_local_quote`, `simulate_all_in_bill`, `verify_onsite_quote`, `run_home_care_checkin`), Gemini Vision (`image/*` + extracted video frames), Gemini Multimodal Audio auto-detecting all Indian languages, `gemini-2.5-flash` -> `gemini-3.5-flash-lite` automatic `404` fallback caching, and `deterministic-fallback`.

### Phase 3: Core UC UI, Slot & Pro Selection, Checkout & Live Work Tracker
- Built `components/AppShell.tsx` (sticky `Home` + city header, `Trace` toggle, `Wallet ₹0`, `Profile` popover, and 6-tab bottom belt: `UC`, `Beauty`, `Native`, `Cleaning`, `Repairs`, `Bookings`).
- Built `app/page.tsx` (`Search for a service` live search, **My Home Care** strip at top capped to max 2 past services, **All Services** 9-category grid).
- Built `app/services/page.tsx`, `components/ServiceCard.tsx`, and `components/CartBar.tsx` (`Clear` + `Select Slot`).
- Built `app/slots/page.tsx` (`Best Available` + past professionals `Rajesh K.`, `Arjun V.`, `Meera N.`, 4 date boxes, and bandwidth-reactive time-slot boxes).
- Built `app/checkout/page.tsx` (selected slot & pro summary, deterministic 18% GST breakdown, simulated payment methods, and booking creation redirecting to `/bookings?track=...`).
- Built `app/bookings/page.tsx` and `components/LiveWorkTracker.tsx` (4-stage live progress bar, timestamped timeline, `Simulate Next Update`, proactive mid-job Additional Work Clarity Alerts, and My Home Care health checks).

### Phase 4: UC Clarity Conversational Multimodal Assistant & Agent Trace
- Rebuilt `components/ClaritySheet.tsx` as a multi-turn conversational chatbot with:
  - Honest Q&A and booking qualification (`respond_and_qualify`)
  - Photo & video frame inspection paired with customer booking history (`bookings_context`)
  - `MediaRecorder` voice capture auto-detecting all Indian languages + language selector + Web Speech API fallback
  - Inline cards (`QuoteComparatorCard`, `BillSimulatorCard`, `FairQuoteVerifierCard`, `HomeCareCheckinCard`)
- Built `components/AgentTraceDrawer.tsx` displaying live tool, model execution mode, RAG chunks, guardrail checks, and latency.

### Phase 5: GitHub, Vercel Deployment & Documentation
- Connected GitHub repository `eshan20-apm/uc-clarity` to Vercel (`eshanapm/uc-clarity`, auto-deploying `main`) with encrypted `GEMINI_API_KEY`.
- Updated `README.md`, `ARCHITECTURE.md`, and `IMPLEMENTATION_PLAN.md`.

---

## File-by-File Inventory

| Path | Responsibility |
| :--- | :--- |
| `data/knowledge_base.json` | 9 categories, 21 services, 17 rate cards, urgency rules, GST config, 14 RAG chunks |
| `lib/categories.ts` | Category metadata, default options, and photo confirmation prompts |
| `lib/types.ts` | Shared TypeScript interfaces for requests, tools, bookings, slots, and trace |
| `lib/pricing.ts` | Deterministic totals, 18% GST, cart math, rate-card & city local-vendor avg evaluation |
| `lib/rag.ts` | Local TF-IDF + metadata chunk retriever |
| `lib/guardrails.ts` | Runtime invariants (prices, non-pushy, photo confirm, policy text) |
| `lib/agent.ts` | Gemini + fallback router, vision/audio handling, and 5 tool executors |
| `lib/seed.ts` & `lib/storage.ts` | Past professionals, slot bandwidths, seeded bookings, and browser storage |
| `app/api/agent/route.ts` | Server `POST /api/agent` endpoint |
| `app/page.tsx` | Home (`Search`, `My Home Care` max 2, 9-category `All Services` grid) |
| `app/services/page.tsx` | 9-category service listing + `CartBar` + `ClarityFloatingPill` |
| `app/slots/page.tsx` | Professional selector (`Best Available` + past pros), dates, and time slots |
| `app/checkout/page.tsx` | Simulated checkout & payment summary redirecting to `/bookings` |
| `app/bookings/page.tsx` | Live booking tracker + proactive mid-job alerts + My Home Care |
| `components/*` | `AppShell`, `AppContext`, `ClaritySheet`, `LiveWorkTracker`, `AgentTraceDrawer`, `VisualAuditBlocks`, cards |
| `README.md`, `ARCHITECTURE.md`, `IMPLEMENTATION_PLAN.md` | Product guide, architecture reference, and implementation inventory |

---

## Verification Checklist
- [x] **Build & Types:** `npx tsc --noEmit`, `npm run lint`, and `npm run build` pass with zero warnings/errors (`9/9` static routes + `/api/agent`).
- [x] **Empty Cart on New Visit:** Active cart uses `sessionStorage` and clears legacy `localStorage` cart keys; `CartBar` includes a `Clear` action.
- [x] **End-to-End Booking Flow:** `Home -> Services -> Add -> Slots (Pro Bandwidth) -> Checkout (18% GST) -> Bookings (Live Tracker & Mid-Job Alert)` verified.
- [x] **Honest Multimodal AI & Indian Languages:** Multi-turn booking qualification, clean photo non-pushy inspection citing past booking history, and Hindi/Tamil/Bengali/Hinglish routing verified against live Gemini API.
- [x] **Production Deployment:** Deployed on Vercel (`https://uc-clarity.vercel.app`) synced with GitHub (`eshan20-apm/uc-clarity`).
