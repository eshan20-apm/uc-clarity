# UC Clarity — System Architecture

**UC Clarity** is structured around a strict separation between **LLM reasoning/routing** and **deterministic pricing, RAG retrieval, and guardrail enforcement**. The LLM never invents prices, never performs tax math, and cannot bypass non-pushy or photo-confirmation rules.

---

## High-Level System Diagram

```mermaid
flowchart TD
    UI["Mobile-Web UI (Home / Services / Bookings)"] -->|"Zero-friction flow"| LS["localStorage (Cart, Bookings, Check-ins)"]
    UI -->|"Contextual Sheet / Voice / Photo"| API["POST /api/agent"]

    subgraph Server["Next.js Server Route & Agentic Core"]
        API --> RAG["Local RAG Retriever (lib/rag.ts)"]
        KB["/data/knowledge_base.json"] -->|"Catalog, Rate Cards, Tips, Chunks"| RAG
        KB -->|"Exact Prices & 18% GST"| PR["Deterministic Pricing Layer (lib/pricing.ts)"]

        RAG -->|"Top-K Chunks"| RT{"Agentic Router (lib/agent.ts)"}
        RT -->|"GEMINI_API_KEY present"| GEM["Gemini 2.5 Flash (Function Calling + Vision)"]
        RT -->|"Missing key / rate-limit / timeout"| FB["Deterministic Intent & Input Router"]

        GEM -->|"Selected Tool + Args"| TOOLS
        FB -->|"Selected Tool + Args"| TOOLS

        subgraph TOOLS["4 Agent Tools"]
            T1["1. compare_local_quote"]
            T2["2. simulate_all_in_bill"]
            T3["3. verify_onsite_quote"]
            T4["4. run_home_care_checkin"]
        end

        TOOLS <-->|"Authoritative Math & Ranges"| PR
        TOOLS -->|"Raw Tool Result"| GR["Guardrail Gate (lib/guardrails.ts)"]
    end

    GR -->|"Verified Payload + Trace Telemetry"| UI
    UI -->|"Optional Header Toggle"| TRACE["Agent Trace Drawer"]
```

---

## Core Architectural Layers

### 1. Client Layer (Zero-Friction UI + Contextual Overlay)
- **Zero-Friction Main Flow:** `Home -> Services -> Add -> Cart` is pure React state backed by `localStorage` (`lib/storage.ts`). No AI calls, modals, or interstitials block fast bookers.
- **UC Clarity Overlay (`ClaritySheet.tsx`):** Opens on demand via:
  - Quiet inline `"Estimate real bill / Compare quote"` links on service cards and inside the cart.
  - Compact floating `UC Clarity` pill anchored cleanly above the sticky `CartBar`.
  - `"Verify an extra quote"` CTA on the active on-site booking card (`Bookings` tab).
  - `"5-Second Health Check"` CTA on 45-day / 60-day completed cards (`Home` strip & `Bookings` tab).
- **Multimodal Inputs:** Supports screen-aware quick-action chips, Web Speech API voice capture (with text input fallback), and optional base64 photo upload.

### 2. Local RAG Pipeline (`lib/rag.ts` + `/data/knowledge_base.json`)
- **Zero External Vector DB:** Avoids runtime network or database dependencies for reliable Vercel deployment.
- **Retrieval Scoring:** Tokenizes the user message, active screen, category, and structured inputs, scoring `rag_chunks` in `/data/knowledge_base.json` using TF-IDF weighting plus metadata boosts (`category`, `workflow`, `tags`).
- **Output:** Supplies the top 3 relevant knowledge chunks (service scope facts, UC equipment details, physical proof checklists, and free upkeep tips) to both the Agentic Router and the `Agent Trace` telemetry payload.

### 3. Agentic Router (`lib/agent.ts`)
Receives `{ current_screen, active_category, city, user_message, structured_inputs, optional_image_base64, active_tool_hint }` and selects one of four tools:

| Tool Name | Trigger Context | Primary Inputs | Deterministic Output |
| :--- | :--- | :--- | :--- |
| `compare_local_quote` | Pre-Book (`Services` / `Cart`) | `service_id`, `local_quote_amount` | Side-by-side UC vs. typical local vendor on equipment, warranty, and exact all-in price incl. 18% GST |
| `simulate_all_in_bill` | Pre-Book (`Services` / `Cart`) | `service_id`, `unit_type`, `symptom`, `last_serviced` | Guaranteed Base + 18% GST + All-In Total + Add-On Probability Bar |
| `verify_onsite_quote` | Mid-Job (`Bookings` Active Card) | `addon_id`, `quoted_amount`, `cooled_initially`, `psi_gauge_shown` | Rate-card range comparison flag + 2-step physical proof checklist + guidance |
| `run_home_care_checkin` | Post-Service (`Home` 45-Day Demo / `Bookings` Completed) | `booking_id`, `category`, `condition`, `optional_image`, `human_confirmed_issue` | Free upkeep tip (`No booking needed yet`), mandatory photo human-confirm step, or smallest targeted service |

- **Primary Mode (`gemini-2.5-flash`):** Uses Gemini function declarations (and multimodal image input when a photo is uploaded) to classify intent, extract structured arguments, and draft a concise, empathetic explanation grounded in the retrieved RAG chunks.
- **Deterministic Fallback Mode:** Automatically engages if `GEMINI_API_KEY` is absent, errors, or times out. Uses screen context, `active_tool_hint`, `structured_inputs`, and keyword matching to invoke the exact same deterministic tool functions and RAG snippets.

### 4. Deterministic Pricing Layer (`lib/pricing.ts`)
- Single source of truth: `/data/knowledge_base.json`.
- Computes:
  - `gstAmount = Math.round(basePrice * 0.18)` (or exact 2-decimal/integer rupee rounding consistently applied across Cart and Clarity cards).
  - `allInTotal = basePrice + gstAmount`.
  - Standard rate-card min/max comparisons for mid-job extras (e.g., `ac_gas_refill`: `₹2,400–₹2,900` vs. quoted `₹3,500`).
  - Cart totals and add-on probability band totals.
- Even when Gemini generates natural-language commentary, final numeric breakdowns displayed in UI cards come strictly from `lib/pricing.ts`.

### 5. Guardrail Gate (`lib/guardrails.ts`)
Every response passes through a synchronous verification layer before leaving `/api/agent`, producing explicit pass/fail flags surfaced in the `Agent Trace` drawer:

1. **`zero_hallucinated_prices`:** Cross-checks every price and 18% GST figure in `card_payload` against `lib/pricing.ts` and overwrites any discrepancy from `knowledge_base.json`.
2. **`non_pushy_check`:** When `run_home_care_checkin` receives `cooling_great` or `still_spotless` (and no confirmed issue), enforces `status = "No booking needed yet"` and strips any `recommended_service` or booking CTA (`booking_cta = null`).
3. **`photo_human_confirm`:** When `optional_image_base64` is provided and `human_confirmed_issue === null`, suppresses any service recommendation and forces `requires_human_confirmation = true` with a 1-tap `[Yes / No]` prompt.
4. **`no_competitor_or_discount`:** Scans text output to ensure no coupon/discount/membership offers and no recommendations to hire local vendors.

---

## Agent Trace Telemetry Flow

```mermaid
sequenceDiagram
    participant User
    participant Sheet as ClaritySheet
    participant API as /api/agent
    participant Trace as AgentTraceDrawer

    User->>Sheet: Tap chip / speak / upload photo
    Sheet->>API: POST payload
    API-->>Sheet: { tool_used, card_payload, assistant_note, trace }
    Sheet->>User: Render structured Clarity Card
    Sheet->>Trace: Store latest trace in AppState
    User->>Trace: Toggle "Agent Trace" pill in Top Bar
    Trace->>User: Display Tool, RAG Chunks, Guardrails Passed, Latency, Mode
```

When toggled on, the `Agent Trace` drawer displays:
- **Selected Tool** (e.g., `verify_onsite_quote`)
- **Execution Mode** (`gemini-2.5-flash` or `deterministic-fallback`)
- **Retrieved RAG Chunks** (chunk IDs, titles, and relevance scores)
- **Guardrail Checks Passed** (`Zero Hallucinated Prices`, `Non-Pushy Check`, `Photo Human-Confirm`, `No Discounts / No Competitor Referral`)
- **Response Latency** (ms)
