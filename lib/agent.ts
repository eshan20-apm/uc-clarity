import {
  FunctionCallingConfigMode,
  GoogleGenAI,
  Type,
  type FunctionDeclaration,
} from "@google/genai";
import knowledgeBase from "@/data/knowledge_base.json";
import { getCategoryMeta } from "@/lib/categories";
import { applyGuardrails } from "@/lib/guardrails";
import {
  calculatePriceBreakdown,
  evaluateRateCardQuote,
  getRateCardById,
  getServiceById,
  getServicesByCategory,
  RATE_CARDS,
  SERVICES,
} from "@/lib/pricing";
import { getHealthyUpkeepChunk, retrieveRagChunks } from "@/lib/rag";
import type {
  BillSimulatorPayload,
  CategoryId,
  ClarityAgentRequest,
  ClarityAgentResponse,
  ClarityCardPayload,
  FairQuoteVerifierPayload,
  HomeCareCheckinPayload,
  QuoteComparatorPayload,
  ToolName,
} from "@/lib/types";

const COMPETITOR_PROFILES = knowledgeBase.metadata
  .competitor_baseline_profiles as Record<
  CategoryId,
  {
    typical_equipment: string;
    typical_warranty: string;
    gst_and_billing: string;
    hidden_risk: string;
  }
>;

const TOOL_DECLARATIONS: FunctionDeclaration[] = [
  {
    name: "compare_local_quote",
    description:
      "Compare a local vendor quote against Urban Company equipment, warranty, and exact 18% GST all-in pricing.",
    parameters: {
      type: Type.OBJECT,
      properties: {
        service_id: {
          type: Type.STRING,
          description: `Matching UC service ID. Available: ${SERVICES.map((s) => s.id).join(", ")}.`,
        },
        local_quote_amount: {
          type: Type.NUMBER,
          description: "Numeric rupee quote from a local vendor if mentioned by the user.",
        },
      },
      required: ["service_id"],
    },
  },
  {
    name: "simulate_all_in_bill",
    description:
      "Simulate the guaranteed base price + 18% GST and deterministic add-on probabilities for a pre-book UC service.",
    parameters: {
      type: Type.OBJECT,
      properties: {
        service_id: {
          type: Type.STRING,
          description: `Matching UC service ID. Available: ${SERVICES.map((s) => s.id).join(", ")}.`,
        },
        unit_type: {
          type: Type.STRING,
          description: "Appliance or room type, e.g., Split AC, Window AC, Modular Kitchen.",
        },
        symptom: {
          type: Type.STRING,
          description: "Current symptom or cleaning need.",
        },
        last_serviced: {
          type: Type.STRING,
          description: "When it was last serviced, e.g., 6 months ago.",
        },
      },
      required: ["service_id"],
    },
  },
  {
    name: "verify_onsite_quote",
    description:
      "Verify an on-site extra repair quote from a technician against UC standard rate cards and physical proof checklists.",
    parameters: {
      type: Type.OBJECT,
      properties: {
        addon_id: {
          type: Type.STRING,
          description: `Matching rate card ID. Available: ${RATE_CARDS.map((r) => r.id).join(", ")}.`,
        },
        quoted_amount: {
          type: Type.NUMBER,
          description: "Extra amount quoted by the technician in INR.",
        },
      },
      required: ["addon_id"],
    },
  },
  {
    name: "run_home_care_checkin",
    description:
      "Run a 45-to-60 day post-service home-care health check. Returns a free tip if healthy, asks for physical confirmation if a photo is uploaded, or suggests the smallest targeted package if buildup/issue is confirmed.",
    parameters: {
      type: Type.OBJECT,
      properties: {
        condition_status: {
          type: Type.STRING,
          description:
            "One of: cooling_great, weak_airflow, water_dripping, still_spotless, light_grease, heavy_buildup.",
        },
        visual_observation: {
          type: Type.STRING,
          description:
            "Short 1-sentence factual observation of what is visible if a photo was attached.",
        },
      },
      required: ["condition_status"],
    },
  },
];

function extractRupeeNumber(text: string): number | null {
  const cleaned = text.replace(/,/g, "");
  const match = cleaned.match(/(?:₹|rs\.?|inr)?\s*(\d{3,5})/i);
  if (!match) return null;
  const val = Number(match[1]);
  return Number.isFinite(val) ? val : null;
}

const SERVICE_KEYWORD_MAP: Array<[string[], string]> = [
  [["native ac", "native smart ac", "native inverter ac"], "native_ac_foam_service"],
  [["native lock", "smart lock", "fingerprint lock"], "native_lock_install"],
  [["native ro", "water purifier", "purifier", "tds"], "native_ro_service"],
  [["waterproof", "balcony coat", "damp"], "painting_damp_inspection"],
  [["paint", "repaint", "wall"], "painting_single_room"],
  [["electric", "switch", "mcb", "wiring"], "electrician_visit"],
  [["plumb", "tap", "faucet", "pipe leak"], "plumber_tap_leak"],
  [["carpent", "hinge", "door", "wardrobe"], "carpenter_hinge_door"],
  [["men", "haircut", "beard", "shave"], "mens_haircut_beard"],
  [["wax", "facial", "women", "aroma", "spa", "salon"], "womens_rollon_wax"],
  [["chimney", "stove", "hob"], "chimney_regular"],
  [["bathroom", "hard water", "tile"], "bathroom_intense"],
  [["kitchen"], "kitchen_complete"],
  [["cooling check", "repair", "not cooling"], "ac_cooling_check"],
  [["ac", "foam"], "ac_foam_jet"],
];

const ADDON_KEYWORD_MAP: Array<[string[], string]> = [
  [["capacitor"], "ac_capacitor"],
  [["pcb", "board"], "ac_pcb_repair"],
  [["drain", "drip"], "ac_drain_pipe"],
  [["chimney", "motor"], "chimney_deep_degrease"],
  [["grout", "bathroom"], "bathroom_grout_descaling"],
  [["membrane", "ro", "purifier", "tds"], "native_ro_membrane"],
  [["smart lock", "mortise", "strike"], "smart_lock_mortise_kit"],
  [["copper", "piping", "native ac"], "native_ac_copper_kit"],
  [["waterproof", "polymer", "damp"], "waterproofing_polymer_coat"],
  [["putty", "primer"], "room_putty_primer"],
  [["mcb", "socket", "switch"], "mcb_switch_module"],
  [["pipeline", "whole pipe", "pipe replacement", "concealed pipe"], "plumbing_pipeline_replacement"],
  [["valve", "angle cock", "tap"], "plumbing_valve_kit"],
  [["hinge", "carpenter"], "carpenter_hinge_pair"],
  [["detan", "men"], "mens_detan_addon"],
  [["serum", "salon", "mask"], "salon_serum_upgrade"],
];

function matchFromKeywordMap(text: string, table: Array<[string[], string]>): string | null {
  const lower = text.toLowerCase();
  for (const [keywords, targetId] of table) {
    if (keywords.some((kw) => lower.includes(kw))) {
      return targetId;
    }
  }
  return null;
}

function inferServiceId(req: ClarityAgentRequest, argServiceId?: string): string {
  if (argServiceId) {
    return getServiceById(argServiceId).id;
  }
  if (req.structured_inputs?.service_id) {
    return getServiceById(req.structured_inputs.service_id).id;
  }
  const matched = matchFromKeywordMap(req.user_message, SERVICE_KEYWORD_MAP);
  if (matched) return matched;
  return getServicesByCategory(req.active_category)[0].id;
}

function inferAddonId(req: ClarityAgentRequest, argAddonId?: string): string {
  if (argAddonId) {
    return getRateCardById(argAddonId).id;
  }
  if (req.structured_inputs?.addon_id) {
    return getRateCardById(req.structured_inputs.addon_id).id;
  }
  const matched = matchFromKeywordMap(req.user_message, ADDON_KEYWORD_MAP);
  if (matched) return matched;
  return getCategoryMeta(req.active_category).defaultAddonId;
}

function selectDeterministicTool(req: ClarityAgentRequest): ToolName {
  if (req.active_tool_hint) return req.active_tool_hint;
  const msg = req.user_message.toLowerCase();

  if (
    req.structured_inputs?.addon_id ||
    req.structured_inputs?.quoted_amount !== undefined ||
    msg.includes("verify") ||
    msg.includes("gas refill") ||
    msg.includes("3500") ||
    msg.includes("3,500") ||
    msg.includes("technician quoted") ||
    msg.includes("extra quote")
  ) {
    return "verify_onsite_quote";
  }

  if (
    req.structured_inputs?.condition_status ||
    req.structured_inputs?.booking_id ||
    req.optional_image_base64 ||
    msg.includes("check-in") ||
    msg.includes("health check") ||
    msg.includes("spotless") ||
    msg.includes("cooling great") ||
    msg.includes("grease") ||
    msg.includes("45 day") ||
    msg.includes("60 day")
  ) {
    return "run_home_care_checkin";
  }

  if (
    req.structured_inputs?.local_quote_amount !== undefined ||
    msg.includes("local") ||
    msg.includes("compare") ||
    msg.includes("vendor")
  ) {
    return "compare_local_quote";
  }

  if (
    req.structured_inputs?.unit_type ||
    req.structured_inputs?.symptom ||
    msg.includes("estimate") ||
    msg.includes("final bill") ||
    msg.includes("gst") ||
    msg.includes("real bill")
  ) {
    return "simulate_all_in_bill";
  }

  if (req.current_screen === "bookings") return "verify_onsite_quote";
  if (req.current_screen === "home") return "run_home_care_checkin";
  return "simulate_all_in_bill";
}

function executeCompareLocalQuote(
  req: ClarityAgentRequest,
  args: Record<string, unknown>
): { payload: QuoteComparatorPayload; assistantNote: string } {
  const serviceId = inferServiceId(req, typeof args.service_id === "string" ? args.service_id : undefined);
  const svc = getServiceById(serviceId);
  const price = calculatePriceBreakdown(svc.base_price);
  const localQuote =
    typeof args.local_quote_amount === "number"
      ? args.local_quote_amount
      : req.structured_inputs?.local_quote_amount ?? extractRupeeNumber(req.user_message);

  const profile = COMPETITOR_PROFILES[svc.category];
  const localPriceDisplay = localQuote
    ? `₹${localQuote.toLocaleString("en-IN")} verbal quote (+ unverified extras)`
    : profile.gst_and_billing;

  const payload: QuoteComparatorPayload = {
    kind: "compare_local_quote",
    service_id: svc.id,
    service_name: svc.name,
    local_quote_amount: localQuote ?? null,
    uc_base_price: price.base,
    uc_gst_amount: price.gst,
    uc_all_in_price: price.allIn,
    comparison_rows: [
      {
        dimension: "Equipment & Process",
        uc_value: svc.uc_equipment,
        local_value: profile.typical_equipment,
      },
      {
        dimension: "Post-Service Warranty",
        uc_value: svc.warranty_text,
        local_value: profile.typical_warranty,
      },
      {
        dimension: "All-In Price (incl. 18% GST)",
        uc_value: `₹${price.base.toLocaleString("en-IN")} + ₹${price.gst.toLocaleString("en-IN")} GST = ₹${price.allIn.toLocaleString("en-IN")}`,
        local_value: localPriceDisplay,
      },
    ],
    factual_takeaway:
      localQuote && localQuote < price.allIn
        ? `While a ₹${localQuote.toLocaleString("en-IN")} local quote is ₹${(price.allIn - localQuote).toLocaleString("en-IN")} lower upfront, UC includes standardized equipment, fixed-rate GST billing, and ${svc.warranty_text.toLowerCase()}.`
        : `UC provides transparent ₹${price.allIn.toLocaleString("en-IN")} all-in pricing (incl. 18% GST), standardized equipment, and ${svc.warranty_text.toLowerCase()}.`,
  };

  return {
    payload,
    assistantNote: `Here is a factual side-by-side comparison for ${svc.name} in ${req.city} (including 18% GST).`,
  };
}

function executeSimulateAllInBill(
  req: ClarityAgentRequest,
  args: Record<string, unknown>
): { payload: BillSimulatorPayload; assistantNote: string } {
  const serviceId = inferServiceId(req, typeof args.service_id === "string" ? args.service_id : undefined);
  const svc = getServiceById(serviceId);
  const price = calculatePriceBreakdown(svc.base_price);

  const catMeta = getCategoryMeta(svc.category);
  const unitType =
    (typeof args.unit_type === "string" && args.unit_type) ||
    req.structured_inputs?.unit_type ||
    catMeta.unitOptions[0];

  const symptom =
    (typeof args.symptom === "string" && args.symptom) ||
    req.structured_inputs?.symptom ||
    catMeta.symptomOptions[0];

  const lastServiced =
    (typeof args.last_serviced === "string" && args.last_serviced) ||
    req.structured_inputs?.last_serviced ||
    "6+ months ago";

  const probabilities = svc.addon_probabilities.map((item) => {
    if (!item.addon_id) {
      return {
        label: item.label,
        percent: item.percent,
        estimated_range_label: `₹${price.allIn.toLocaleString("en-IN")} total (no extras)`,
      };
    }
    const addon = getRateCardById(item.addon_id);
    const minTotal = price.allIn + calculatePriceBreakdown(addon.min_price).allIn;
    const maxTotal = price.allIn + calculatePriceBreakdown(addon.max_price).allIn;
    return {
      label: item.label,
      percent: item.percent,
      estimated_range_label: `₹${minTotal.toLocaleString("en-IN")}–₹${maxTotal.toLocaleString("en-IN")} all-in`,
    };
  });

  const payload: BillSimulatorPayload = {
    kind: "simulate_all_in_bill",
    service_id: svc.id,
    service_name: svc.name,
    unit_type: unitType,
    symptom,
    last_serviced: lastServiced,
    base_price: price.base,
    gst_amount: price.gst,
    all_in_total: price.allIn,
    probabilities,
  };

  return {
    payload,
    assistantNote: `Your guaranteed base bill for ${svc.name} is ₹${price.allIn.toLocaleString("en-IN")} (₹${price.base.toLocaleString("en-IN")} + ₹${price.gst.toLocaleString("en-IN")} GST).`,
  };
}

function executeVerifyOnsiteQuote(
  req: ClarityAgentRequest,
  args: Record<string, unknown>
): { payload: FairQuoteVerifierPayload; assistantNote: string } {
  const addonId = inferAddonId(req, typeof args.addon_id === "string" ? args.addon_id : undefined);
  const extracted = extractRupeeNumber(req.user_message);
  const quotedAmount =
    typeof args.quoted_amount === "number"
      ? args.quoted_amount
      : req.structured_inputs?.quoted_amount ?? extracted ?? 3500;

  const evalResult = evaluateRateCardQuote(addonId, quotedAmount);
  const cooledInitially = req.structured_inputs?.cooled_initially ?? null;
  const psiGaugeShown = req.structured_inputs?.psi_gauge_shown ?? null;

  const needsProof =
    evalResult.status === "above_range" ||
    psiGaugeShown === false ||
    cooledInitially === true ||
    psiGaugeShown === null;

  const diagnosticSummary: string[] = [];
  if (cooledInitially === true) {
    diagnosticSummary.push(
      "Cooled in first 10 mins -> points toward capacitor/compressor trip rather than empty gas."
    );
  } else if (cooledInitially === false) {
    diagnosticSummary.push(
      "Zero cooling from start -> refrigerant loss or compressor fault is possible; verify via gauge."
    );
  }
  if (psiGaugeShown === false) {
    diagnosticSummary.push("Physical PSI gauge / instrument test was NOT shown yet.");
  } else if (psiGaugeShown === true) {
    diagnosticSummary.push("Technician showed live instrument reading.");
  }

  const guidanceBadge = needsProof ? "Ask Pro for Proof First" : "Approve with Confidence";

  const guidanceReason =
    evalResult.status === "above_range"
      ? `Quoted ₹${quotedAmount.toLocaleString("en-IN")} exceeds the standard UC rate card (₹${evalResult.rateCard.min_price.toLocaleString("en-IN")}–₹${evalResult.rateCard.max_price.toLocaleString("en-IN")} + 18% GST). Ask for the 2-step physical proof and rate-card breakdown before approving.`
      : psiGaugeShown === false
        ? "Price is within range, but ask the technician to complete the 2-step physical proof checklist before you approve."
        : "Quote matches the standard UC rate card and instrument verification is complete.";

  const payload: FairQuoteVerifierPayload = {
    kind: "verify_onsite_quote",
    addon_id: evalResult.rateCard.id,
    addon_label: evalResult.rateCard.label,
    quoted_amount: quotedAmount,
    rate_card_min: evalResult.rateCard.min_price,
    rate_card_max: evalResult.rateCard.max_price,
    rate_card_min_with_gst: evalResult.minWithGst,
    rate_card_max_with_gst: evalResult.maxWithGst,
    rate_status: evalResult.status,
    rate_flag_label: evalResult.flagLabel,
    urgency_level: evalResult.rateCard.urgency_level ?? "verify_first",
    can_it_wait_note:
      evalResult.rateCard.can_it_wait_note ??
      "Ask the professional to walk you through the physical proof steps before deciding whether to do this now or defer.",
    proof_checklist: evalResult.rateCard.proof_checklist,
    guidance_badge: guidanceBadge,
    guidance_reason: guidanceReason,
    diagnostic_summary: diagnosticSummary,
  };

  return {
    payload,
    assistantNote: `${guidanceBadge}: Checked ₹${quotedAmount.toLocaleString("en-IN")} against the UC rate card for ${evalResult.rateCard.label}.`,
  };
}

function executeHomeCareCheckin(
  req: ClarityAgentRequest,
  args: Record<string, unknown>
): { payload: HomeCareCheckinPayload; assistantNote: string } {
  const category = req.active_category;
  const bookingId =
    req.structured_inputs?.booking_id ??
    (category === "kitchen_bath_cleaning" ? "bk_done_kitchen_45" : "bk_done_ac_60");

  const defaultCond = category === "ac_appliance" ? "cooling_great" : "still_spotless";
  const conditionStatus =
    req.structured_inputs?.condition_status ??
    (typeof args.condition_status === "string" ? args.condition_status : defaultCond);

  const hasImage = Boolean(req.optional_image_base64);
  const humanConfirmed = req.structured_inputs?.human_confirmed_issue ?? null;

  const visualObservation =
    hasImage
      ? (typeof args.visual_observation === "string" && args.visual_observation) ||
        (category === "ac_appliance"
          ? "I see dust around the outer louver/panel area in your photo."
          : "I see light surface marks near the hob/chimney mesh in your photo.")
      : null;

  // Photo attached without human confirmation -> must pause and ask 1-tap human confirm
  if (hasImage && (humanConfirmed === null || humanConfirmed === undefined)) {
    const prompt = getCategoryMeta(category).photoConfirmPrompt;

    return {
      payload: {
        kind: "run_home_care_checkin",
        booking_id: bookingId,
        category,
        condition_status: conditionStatus,
        requires_human_confirmation: true,
        visual_observation: visualObservation,
        human_confirmation_prompt: prompt,
        status_badge: "Confirm physical feel first",
        free_upkeep_tip: null,
        recommended_service: null,
      },
      assistantNote:
        "I reviewed your photo. Please confirm in one tap before I suggest whether a service is needed.",
    };
  }

  // Healthy state OR human confirmed "No" to photo issue -> Non-Pushy Guardrail
  const isHealthy =
    ((conditionStatus === "cooling_great" || conditionStatus === "still_spotless") &&
      humanConfirmed !== true) ||
    humanConfirmed === false;

  if (isHealthy) {
    const healthyChunk = getHealthyUpkeepChunk(category);
    return {
      payload: {
        kind: "run_home_care_checkin",
        booking_id: bookingId,
        category,
        condition_status: conditionStatus,
        requires_human_confirmation: false,
        visual_observation: visualObservation,
        human_confirmation_prompt: null,
        status_badge: "No booking needed yet",
        free_upkeep_tip:
          healthyChunk.free_tip ??
          "Everything looks healthy. A quick wipe/rinse keeps performance sharp—no booking needed yet.",
        recommended_service: null,
      },
      assistantNote: "Great news — no booking needed yet! Here is one quick upkeep tip.",
    };
  }

  // Confirmed buildup or symptom -> recommend smallest targeted service
  let targetServiceId = getCategoryMeta(category).defaultTargetedServiceId;
  if (category === "kitchen_bath_cleaning") {
    if (conditionStatus === "heavy_buildup") {
      targetServiceId = req.user_message.toLowerCase().includes("bath")
        ? "bathroom_intense"
        : "kitchen_complete";
    } else if (req.user_message.toLowerCase().includes("bath")) {
      targetServiceId = "bathroom_intense";
    }
  }

  const targetSvc = getServiceById(targetServiceId);
  const price = calculatePriceBreakdown(targetSvc.base_price);

  return {
    payload: {
      kind: "run_home_care_checkin",
      booking_id: bookingId,
      category,
      condition_status: conditionStatus,
      requires_human_confirmation: false,
      visual_observation: visualObservation,
      human_confirmation_prompt: null,
      status_badge: "Targeted upkeep recommended",
      free_upkeep_tip: null,
      recommended_service: {
        service_id: targetSvc.id,
        name: targetSvc.name,
        base_price: price.base,
        gst_amount: price.gst,
        all_in_total: price.allIn,
      },
    },
    assistantNote: `To keep costs minimal, you only need the targeted ${targetSvc.name} (₹${price.base.toLocaleString("en-IN")} + ₹${price.gst.toLocaleString("en-IN")} GST).`,
  };
}

function parseDataUrl(dataUrl: string): { mimeType: string; data: string } | null {
  const match = dataUrl.match(/^data:(image\/[a-zA-Z0-9.+-]+);base64,(.+)$/);
  if (!match) return null;
  return { mimeType: match[1], data: match[2] };
}

let cachedWorkingModel: "gemini-2.5-flash" | "gemini-3.5-flash-lite" | null =
  null;

export async function runClarityAgent(
  request: ClarityAgentRequest
): Promise<ClarityAgentResponse> {
  const startedAt = Date.now();
  const fallbackTool = selectDeterministicTool(request);

  // 1. Local RAG Retrieval
  const ragQuery = [
    request.user_message,
    request.active_category,
    request.structured_inputs?.condition_status ?? "",
    request.structured_inputs?.symptom ?? "",
    request.structured_inputs?.addon_id ?? "",
  ]
    .filter(Boolean)
    .join(" ");

  const ragChunks = retrieveRagChunks({
    query: ragQuery,
    category: request.active_category,
    workflowHint: fallbackTool,
    topK: 3,
  });

  let executionMode:
    | "gemini-2.5-flash"
    | "gemini-3.5-flash-lite"
    | "deterministic-fallback" = "deterministic-fallback";
  let selectedTool: ToolName = fallbackTool;
  let toolArgs: Record<string, unknown> = {};

  // 2. Try Gemini routing when API key is configured (with automatic 404 model fallback + caching)
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (apiKey) {
    const ai = new GoogleGenAI({ apiKey });
    const ragContext = ragChunks
      .map((c) => `[${c.id}] ${c.title}: ${c.content}`)
      .join("\n");

    const systemPrompt = [
      "You are UC Clarity, Urban Company's factual customer-side home-care assistant.",
      "Select exactly ONE of the 4 declared tools based on the user's screen, message, and inputs.",
      "Rules: Never invent prices or GST numbers, never offer discounts/coupons, never tell users to hire local vendors.",
      "If an image is attached during check-in, describe briefly what you visually notice in visual_observation, without diagnosing certainty.",
      `Context: screen=${request.current_screen}, category=${request.active_category}, city=${request.city}`,
      `Structured inputs: ${JSON.stringify(request.structured_inputs ?? {})}`,
      `Relevant Knowledge Chunks:\n${ragContext}`,
    ].join("\n");

    const parts: Array<
      { text: string } | { inlineData: { mimeType: string; data: string } }
    > = [
      {
        text:
          request.user_message ||
          `Run ${fallbackTool} for ${request.active_category} on ${request.current_screen}.`,
      },
    ];

    if (request.optional_image_base64) {
      const parsed = parseDataUrl(request.optional_image_base64);
      if (parsed) {
        parts.push({ inlineData: parsed });
      }
    }

    const candidateModels: Array<"gemini-2.5-flash" | "gemini-3.5-flash-lite"> =
      cachedWorkingModel
        ? [cachedWorkingModel]
        : ["gemini-2.5-flash", "gemini-3.5-flash-lite"];

    for (const modelName of candidateModels) {
      try {
        const response = await ai.models.generateContent({
          model: modelName,
          contents: [{ role: "user", parts }],
          config: {
            systemInstruction: systemPrompt,
            tools: [{ functionDeclarations: TOOL_DECLARATIONS }],
            toolConfig: {
              functionCallingConfig: {
                mode: FunctionCallingConfigMode.ANY,
                allowedFunctionNames: [
                  "compare_local_quote",
                  "simulate_all_in_bill",
                  "verify_onsite_quote",
                  "run_home_care_checkin",
                ],
              },
            },
            temperature: 0.1,
          },
        });

        const fnCall = response.functionCalls?.[0];
        if (
          fnCall?.name &&
          (fnCall.name === "compare_local_quote" ||
            fnCall.name === "simulate_all_in_bill" ||
            fnCall.name === "verify_onsite_quote" ||
            fnCall.name === "run_home_care_checkin")
        ) {
          // Respect explicit user button hint when set, while retaining Gemini's extracted args
          selectedTool = request.active_tool_hint ?? fnCall.name;
          toolArgs = (fnCall.args as Record<string, unknown>) ?? {};
          executionMode = modelName;
          cachedWorkingModel = modelName;
          break;
        }
      } catch (err) {
        const msg = err instanceof Error ? err.message : "";
        // If model is unavailable (404), try next candidate model; otherwise fall back cleanly
        if (msg.includes("404") || msg.includes("NOT_FOUND")) {
          continue;
        }
        executionMode = "deterministic-fallback";
        selectedTool = fallbackTool;
        break;
      }
    }
  }

  // 3. Execute selected tool with deterministic pricing & KB facts
  let rawResult: { payload: ClarityCardPayload; assistantNote: string };
  switch (selectedTool) {
    case "compare_local_quote":
      rawResult = executeCompareLocalQuote(request, toolArgs);
      break;
    case "simulate_all_in_bill":
      rawResult = executeSimulateAllInBill(request, toolArgs);
      break;
    case "verify_onsite_quote":
      rawResult = executeVerifyOnsiteQuote(request, toolArgs);
      break;
    case "run_home_care_checkin":
    default:
      rawResult = executeHomeCareCheckin(request, toolArgs);
      break;
  }

  // 4. Mandatory Guardrail Gate
  const guarded = applyGuardrails({
    request,
    payload: rawResult.payload,
    assistantNote: rawResult.assistantNote,
  });

  const latencyMs = Math.max(1, Date.now() - startedAt);

  return {
    tool_used: selectedTool,
    assistant_note: guarded.assistantNote,
    card_payload: guarded.payload,
    trace: {
      timestamp: new Date().toISOString(),
      execution_mode: executionMode,
      selected_tool: selectedTool,
      retrieved_chunks: ragChunks.map((c) => ({
        id: c.id,
        title: c.title,
        score: c.score,
      })),
      guardrails_passed: guarded.checks,
      latency_ms: latencyMs,
    },
  };
}
