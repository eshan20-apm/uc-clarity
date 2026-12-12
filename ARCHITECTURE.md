# UC Clarity — System Architecture

**UC Clarity** separates **multimodal LLM reasoning/routing** from **deterministic pricing, local RAG retrieval, and runtime guardrail enforcement**. The LLM never invents prices, never computes 18% GST totals, and cannot push bookings when media looks clean or qualifying context is incomplete.

---

## High-Level System Diagram

```mermaid
flowchart TD
    UI["Mobile-Web UI (Home / Services / Slots / Checkout / Bookings)"] -->|"Cart in sessionStorage"| SS["sessionStorage (Active Cart)"]
    UI -->|"Bookings, Slots, City, Trace"| LS["localStorage (Bookings, Slots, Trace)"]
    UI -->|"Chat, Voice Audio, Photo/Video Frames"| API["POST /api/agent"]

    subgraph Server["Next.js Server Route & Agentic Core"]
        API --> RAG["Local RAG Retriever (lib/rag.ts)"]
        KB["/data/knowledge_base.json"] -->|"9 Categories, 21 Services, 17 Rate Cards"| RAG
        KB -->|"Exact Prices, 18% GST, Urgency Rules"| PR["Deterministic Pricing Layer (lib/pricing.ts)"]

        RAG -->|"Top-K Chunks"| RT{"Agentic Router (lib/agent.ts)"}
        RT -->|"GEMINI_API_KEY present"| GEM["Gemini 2.5 Flash -> 3.5 Flash Lite Fallback (Tools + Vision + Audio)"]
        RT -->|"Missing key / rate-limit / error"| FB["Deterministic Intent & Input Router"]

        GEM -->|"Selected Tool + Args + Transcript"| TOOLS
        FB -->|"Selected Tool + Args"| TOOLS

        subgraph TOOLS["5 Agent Tools"]
            T0["1. respond_and_qualify"]
            T1["2. compare_local_quote"]
            T2["3. simulate_all_in_bill"]
            T3["4. verify_onsite_quote"]
            T4["5. run_home_care_checkin"]
        end

        TOOLS <-->|"Authoritative Math & Bounds"| PR
        TOOLS -->|"Raw Tool Result"| GR["Guardrail Gate (lib/guardrails.ts)"]
    end

    GR -->|"Verified Payload + Detected Language + Trace"| UI
    UI -->|"Header Trace Toggle"| TRACE["Agent Trace Drawer"]
```

---

## Core Architectural Layers

### 1. Client Layer (Zero-Friction Booking + Live Work Tracker + Chat Overlay)
- **Navigation (`components/AppShell.tsx`):**
  - Sticky header (`Home`, city dropdown, `Trace` drawer toggle, `Wallet ₹0`, `Profile` popover).
  - Sticky 6-tab bottom belt (`UC`, `Beauty`, `Native`, `Cleaning`, `Repairs`, `Bookings`).
- **Booking Flow:**
  - `Home (/)` → Live service search, **My Home Care** strip (max 2 past services), and 9-category **All Services** grid.
  - `Services (/services)` → 9-category pill bar, service cards, sticky `CartBar` (`Clear` + `Select Slot`).
  - `Slots (/slots)` → **Select Professional** (`Best Available` + past pros `Rajesh K.`, `Arjun V.`, `Meera N.`), 4 date boxes, and bandwidth-aware time-slot boxes.
  - `Checkout (/checkout)` → Slot & pro summary, deterministic 18% GST breakdown, simulated payment method, creating a live `BookingRecord` and redirecting to `/bookings?track=...`.
  - `Bookings (/bookings)` + `LiveWorkTracker.tsx` → 4-stage live progress tracker, timestamped timeline updates, and proactive mid-job Additional Work Clarity Alerts (what is happening, *"Can this wait?"* urgency assessment, rate-card comparison, local vendor risk baseline, 2-step proof checklist, Approve/Decline actions).
- **UC Clarity Conversational Overlay (`components/ClaritySheet.tsx`):**
  - Multi-turn chat interface with starter prompt chips, inline structured cards, and 1-tap booking shortcuts (`Add & Select Slot`) shown only when a service is genuinely needed.
  - **Voice Capture:** Primary `MediaRecorder` (`audio/webm` / `audio/mp4`) sent as `audio_attachment` to Gemini Multimodal Audio for automatic all-India language detection, with language selector and Web Speech API fallback.
  - **Photo & Video Inspection:** Compresses images to JPEG and extracts up to 3 keyframes from uploaded videos (`extractVideoFrames`), sending them with `bookings_context` to `/api/agent`.

### 2. Local RAG Pipeline (`lib/rag.ts` + `/data/knowledge_base.json`)
- **Zero External Vector DB:** Pure TypeScript TF-IDF + category/workflow/tag scoring over 14 structured chunks in `/data/knowledge_base.json`.
- **Catalog & Rate Cards:** Single source of truth for 9 categories, 21 services, 17 rate-card add-ons (with `urgency_level`: `do_now` | `verify_first` | `can_wait` and `can_it_wait_note`), and 9 category competitor baselines.

### 3. Agentic Router (`lib/agent.ts`)
Receives `{ current_screen, active_category, city, user_message, messages, bookings_context, media_attachments, audio_attachment, preferred_voice_language, active_tool_hint, structured_inputs }` and routes to one of 5 declared tools:

| Tool Name | Purpose | Key Deterministic Outputs |
| :--- | :--- | :--- |
| `respond_and_qualify` | Honest Q&A, booking qualification, clean/dirty photo & video inspection | `visual_condition`, `past_service_context`, `qualifying_questions`, `free_upkeep_tip`, optional `recommended_service` |
| `compare_local_quote` | Pre-book quote comparison | Side-by-side Equipment, Warranty, All-In Price (`Base + 18% GST`) |
| `simulate_all_in_bill` | Pre-book bill & probability estimator | Guaranteed `Base + 18% GST` + Add-On Probability Bar |
| `verify_onsite_quote` | Mid-job technician quote audit | City-specific `local_vendor_avg` range vs. UC Pro quote (`Base + 18% GST`), rate-card flag, urgency & *"Can it wait?"* note, 2-step proof checklist |
| `run_home_care_checkin` | Structured 45–60 day check-in | Free upkeep tip (`No booking needed yet`), photo human-confirm gate, or smallest targeted service |

- **Visual Audit Components (`components/clarity-cards/VisualAuditBlocks.tsx`):** Both `LiveWorkTracker.tsx` and `FairQuoteVerifierCard.tsx` share `UrgencyMeter`, `PriceGaugeBar` (plotting UC Pro quote + UC fair zone + city local-vendor average), `VisualVendorComparison`, and `InteractiveProofChecklist` (`0/2` → `2/2` tap-to-tick verification).

- **Model Resolution & Caching:** Tries `gemini-2.5-flash`; if Google's API returns `404` / `NOT_FOUND` on newer keys, automatically falls back to `gemini-3.5-flash-lite` and caches the working model in module memory. Falls back cleanly to `deterministic-fallback` if `GEMINI_API_KEY` is missing or errors.

### 4. Deterministic Pricing (`lib/pricing.ts`) & Guardrail Gate (`lib/guardrails.ts`)
Every response passes through `applyGuardrails()` before returning:
1. **`zero_hallucinated_prices`:** Recomputes all base prices, 18% GST (`Math.round(base * 0.18)`), all-in totals, and rate-card bounds directly from `/data/knowledge_base.json`.
2. **`non_pushy_check`:** Guarantees `recommended_service = null` whenever `visual_condition === "clean"`, `service_required === false`, or check-in condition is healthy (`cooling_great` / `still_spotless`).
3. **`photo_human_confirm`:** When media is attached with mild/uncertain marks (`mild_surface`) or in check-in/bill-simulation without `human_confirmed_issue`, suppresses recommendations until 1-tap customer confirmation.
4. **`no_competitor_or_discount`:** Sanitizes any accidental discount/coupon or local-vendor referral phrasing.

---

## Agent Trace Telemetry Flow

```mermaid
sequenceDiagram
    participant User
    participant Sheet as ClaritySheet
    participant API as /api/agent
    participant Trace as AgentTraceDrawer

    User->>Sheet: Type, record Indian voice, or upload photo/video
    Sheet->>API: POST request (with messages, bookings_context, media/audio)
    API-->>Sheet: { tool_used, detected_language, transcribed_query, card_payload, assistant_note, trace }
    Sheet->>User: Render transcript/language badge + honest reply / card
    Sheet->>Trace: Store latest trace in AppContext & localStorage
    User->>Trace: Toggle "Trace" pill in Top Bar
    Trace->>User: Display Tool, Execution Mode, RAG Chunks, Guardrails, Latency
```
