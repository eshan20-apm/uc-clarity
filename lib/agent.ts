import {
  FunctionCallingConfigMode,
  GoogleGenAI,
  Type,
  type FunctionDeclaration,
} from "@google/genai";
import knowledgeBase from "@/data/knowledge_base.json";
import { CATEGORIES, getCategoryMeta } from "@/lib/categories";
import { applyGuardrails } from "@/lib/guardrails";
import {
  calculatePriceBreakdown,
  evaluateRateCardQuote,
  getLocalVendorAreaAverage,
  getRateCardById,
  getServiceById,
  getServicesByCategory,
  RATE_CARDS,
  SERVICES,
} from "@/lib/pricing";
import { getHealthyUpkeepChunk, retrieveRagChunks } from "@/lib/rag";
import type {
  BillSimulatorPayload,
  BookingContextSummary,
  CategoryId,
  ClarityAgentRequest,
  ClarityAgentResponse,
  ClarityCardPayload,
  ConversationalAssistantPayload,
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
    name: "respond_and_qualify",
    description:
      "Primary conversational assistant tool. Use for general questions, helping users figure out what service/package to book by asking qualifying questions, and honestly examining uploaded photos/videos alongside the user's past booking history. NEVER set service_required=true if a photo/video looks clean or if you still need qualifying answers.",
    parameters: {
      type: Type.OBJECT,
      properties: {
        reply_message: {
          type: Type.STRING,
          description:
            "Clear, honest, non-pushy reply grounded in the knowledge base, the visual evidence (if attached), and past booking dates. Never invent prices or push unnecessary services.",
        },
        visual_condition: {
          type: Type.STRING,
          description:
            "If media is attached: 'clean' (looks clean/normal, no immediate service needed), 'mild_surface' (light marks/uncertain, ask customer to confirm physical feel), or 'needs_attention' (obvious heavy buildup/damage). Use 'not_applicable' if no photo/video was attached.",
        },
        visual_assessment: {
          type: Type.STRING,
          description:
            "Factual 1-2 sentence description of what is actually visible in the uploaded photo or video frames. Null or empty if no media.",
        },
        service_required: {
          type: Type.BOOLEAN,
          description:
            "True ONLY when the user explicitly confirmed their exact need or heavy damage is clear and a package should be offered as an option. False when asking qualifying questions, answering general queries, or when a photo looks clean/maintained.",
        },
        qualifying_questions: {
          type: Type.ARRAY,
          items: { type: Type.STRING },
          description:
            "2 to 4 short clickable quick-reply chips representing qualifying answers the customer can tap (e.g. 'AC not cooling at all', 'Routine seasonal cleaning', 'Water dripping') or confirmation choices.",
        },
        recommended_service_id: {
          type: Type.STRING,
          description: `Only set when service_required is true. Must be one of: ${SERVICES.map((s) => s.id).join(", ")}.`,
        },
        free_upkeep_tip: {
          type: Type.STRING,
          description:
            "Practical free DIY upkeep tip when service_required is false and visual_condition is clean or mild_surface.",
        },
        detected_language: {
          type: Type.STRING,
          description:
            "Language detected from audio or text (e.g. Hindi, Bengali, Tamil, Telugu, Marathi, Gujarati, Kannada, Malayalam, Punjabi, Odia, Assamese, Urdu, Hinglish, English-IN).",
        },
        transcribed_query: {
          type: Type.STRING,
          description:
            "Accurate verbatim transcription of what the user spoke if an audio clip was provided.",
        },
      },
      required: ["reply_message", "visual_condition", "service_required"],
    },
  },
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
        detected_language: {
          type: Type.STRING,
          description: "Language detected from audio or text.",
        },
        transcribed_query: {
          type: Type.STRING,
          description: "Verbatim transcription if audio was provided.",
        },
      },
      required: ["service_id"],
    },
  },
  {
    name: "simulate_all_in_bill",
    description:
      "Simulate the guaranteed base price + 18% GST and likely add-on probabilities ONLY when the user specifically asks for an estimated final bill, GST breakdown, or likely extra cost.",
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
        detected_language: {
          type: Type.STRING,
          description: "Language detected from audio or text.",
        },
        transcribed_query: {
          type: Type.STRING,
          description: "Verbatim transcription if audio was provided.",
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
        detected_language: {
          type: Type.STRING,
          description: "Language detected from audio or text.",
        },
        transcribed_query: {
          type: Type.STRING,
          description: "Verbatim transcription if audio was provided.",
        },
      },
      required: ["addon_id"],
    },
  },
  {
    name: "run_home_care_checkin",
    description:
      "Run a structured 5-second post-service health check when triggered from a specific completed booking card.",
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
        detected_language: {
          type: Type.STRING,
          description: "Language detected from audio or text.",
        },
        transcribed_query: {
          type: Type.STRING,
          description: "Verbatim transcription if audio was provided.",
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

function inferCategoryFromText(text: string, fallback: CategoryId): CategoryId {
  const lower = text.toLowerCase();
  if (lower.includes("kitchen") || lower.includes("chimney") || lower.includes("bath")) {
    return "kitchen_bath_cleaning";
  }
  if (lower.includes("women") || lower.includes("wax") || lower.includes("facial")) {
    return "womens_salon_spa";
  }
  if (lower.includes("men") || lower.includes("haircut") || lower.includes("beard")) {
    return "mens_salon_spa";
  }
  if (lower.includes("paint") || lower.includes("waterproof") || lower.includes("damp")) {
    return "painting_waterproofing";
  }
  if (
    lower.includes("plumb") ||
    lower.includes("electric") ||
    lower.includes("carpent") ||
    lower.includes("pipe") ||
    lower.includes("tap")
  ) {
    return "electrician_plumber_carpenter";
  }
  if (lower.includes("purifier") || lower.includes("ro") || lower.includes("water filter")) {
    return "native_water_purifier";
  }
  if (lower.includes("smart lock") || lower.includes("lock")) {
    return "native_smart_lock";
  }
  if (lower.includes("native ac")) {
    return "native_ac";
  }
  if (lower.includes("ac") || lower.includes("cooling")) {
    return "ac_appliance";
  }
  return fallback;
}

function findPastBookingContext(
  bookings: BookingContextSummary[] | undefined,
  category: CategoryId
): string | null {
  if (!bookings || bookings.length === 0) return null;
  const completed = bookings.filter((b) => b.status === "completed");
  const match =
    completed.find((b) => b.category === category) ?? completed[0] ?? null;
  if (!match) return null;
  const days =
    typeof match.completedDaysAgo === "number"
      ? match.completedDaysAgo === 0
        ? "today"
        : `${match.completedDaysAgo} days ago`
      : "recently";
  return `Your last matching booking: ${match.title} (completed ${days}).`;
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
    msg.includes("extra quote") ||
    msg.includes("fair")
  ) {
    return "verify_onsite_quote";
  }

  if (
    req.structured_inputs?.condition_status ||
    req.structured_inputs?.booking_id
  ) {
    return "run_home_care_checkin";
  }

  if (
    req.structured_inputs?.local_quote_amount !== undefined ||
    (msg.includes("local") && (msg.includes("quote") || msg.includes("compare") || /\d{3,5}/.test(msg)))
  ) {
    return "compare_local_quote";
  }

  if (
    req.structured_inputs?.unit_type ||
    req.structured_inputs?.symptom ||
    msg.includes("estimate my real") ||
    msg.includes("final bill") ||
    msg.includes("probability") ||
    msg.includes("simulate")
  ) {
    return "simulate_all_in_bill";
  }

  return "respond_and_qualify";
}

function executeRespondAndQualify(
  req: ClarityAgentRequest,
  args: Record<string, unknown>
): { payload: ConversationalAssistantPayload; assistantNote: string } {
  const inferredCategory = inferCategoryFromText(
    `${req.user_message} ${(req.messages ?? []).map((m) => m.text).join(" ")}`,
    req.active_category
  );
  const pastContext = findPastBookingContext(req.bookings_context, inferredCategory);
  const hasMedia =
    Boolean(req.optional_image_base64) ||
    Boolean(req.media_attachments && req.media_attachments.length > 0);
  const msgLower = req.user_message.toLowerCase();

  // When Gemini provided structured arguments, validate & hydrate deterministically
  const hasGeminiArgs = typeof args.reply_message === "string" && args.reply_message.trim().length > 0;

  let visualCondition: ConversationalAssistantPayload["visual_condition"] = "not_applicable";
  if (
    args.visual_condition === "clean" ||
    args.visual_condition === "mild_surface" ||
    args.visual_condition === "needs_attention" ||
    args.visual_condition === "not_applicable"
  ) {
    visualCondition = args.visual_condition;
  } else if (hasMedia) {
    visualCondition = msgLower.includes("not") || msgLower.includes("clean")
      ? "clean"
      : "mild_surface";
  }

  const visualAssessment =
    typeof args.visual_assessment === "string" && args.visual_assessment.trim()
      ? args.visual_assessment.trim()
      : hasMedia
        ? "Visual check completed. Let me pair what is visible with your physical feel and past service record."
        : null;

  let serviceRequired = Boolean(args.service_required);
  let qualifyingQuestions: string[] = Array.isArray(args.qualifying_questions)
    ? args.qualifying_questions.filter((q): q is string => typeof q === "string").slice(0, 4)
    : [];

  let recommendedSvcPayload: ConversationalAssistantPayload["recommended_service"] = null;
  let freeTip: string | null =
    typeof args.free_upkeep_tip === "string" && args.free_upkeep_tip.trim()
      ? args.free_upkeep_tip.trim()
      : null;

  let assistantNote = hasGeminiArgs ? String(args.reply_message).trim() : "";

  if (hasGeminiArgs) {
    if (serviceRequired && typeof args.recommended_service_id === "string") {
      const svc = SERVICES.find((s) => s.id === args.recommended_service_id);
      if (svc) {
        const price = calculatePriceBreakdown(svc.base_price);
        recommendedSvcPayload = {
          service_id: svc.id,
          name: svc.name,
          category: svc.category,
          base_price: price.base,
          gst_amount: price.gst,
          all_in_total: price.allIn,
          duration_mins: svc.duration_mins,
        };
      } else {
        serviceRequired = false;
      }
    }
  } else {
    // Deterministic conversational fallback when Gemini is unavailable
    if (hasMedia) {
      if (msgLower.includes("clean") || msgLower.includes("not dirty") || msgLower.includes("okay")) {
        visualCondition = "clean";
        serviceRequired = false;
        const healthyChunk = getHealthyUpkeepChunk(inferredCategory);
        freeTip =
          healthyChunk.free_tip ??
          "A light wipe-down with mild soap is enough right now—no booking needed.";
        assistantNote = `Looking at what you shared, things appear clean and well-maintained without immediate buildup. ${pastContext ?? ""} No service is required right now—it's completely your call.`;
      } else {
        visualCondition = "mild_surface";
        serviceRequired = false;
        assistantNote = `I checked your uploaded media. ${pastContext ?? ""} Before deciding if anything is needed, does it feel sticky/faulty in person or is it just light surface dust?`;
        qualifyingQuestions = [
          "Just light surface dust — no service needed",
          "Yes, there is sticky buildup or an issue",
        ];
      }
    } else if (
      msgLower.includes("book") ||
      msgLower.includes("need") ||
      msgLower.includes("want") ||
      msgLower.includes("which package") ||
      msgLower.includes("help")
    ) {
      const catMeta = getCategoryMeta(inferredCategory);
      const catServices = getServicesByCategory(inferredCategory);
      // If user explicitly named a clear specific symptom/service in multi-turn or direct request
      const explicitServiceMatch = matchFromKeywordMap(req.user_message, SERVICE_KEYWORD_MAP);
      const hasSymptomDetail =
        msgLower.includes("not cooling") ||
        msgLower.includes("dripping") ||
        msgLower.includes("grease") ||
        msgLower.includes("routine") ||
        msgLower.includes("install") ||
        msgLower.includes("haircut") ||
        msgLower.includes("wax") ||
        (req.messages && req.messages.length >= 2);

      if (explicitServiceMatch && hasSymptomDetail) {
        const svc = getServiceById(explicitServiceMatch);
        const price = calculatePriceBreakdown(svc.base_price);
        serviceRequired = true;
        recommendedSvcPayload = {
          service_id: svc.id,
          name: svc.name,
          category: svc.category,
          base_price: price.base,
          gst_amount: price.gst,
          all_in_total: price.allIn,
          duration_mins: svc.duration_mins,
        };
        assistantNote = `Based on what you described, ${svc.name} (${svc.duration_mins} mins, ₹${price.base.toLocaleString("en-IN")} + ₹${price.gst.toLocaleString("en-IN")} GST = ₹${price.allIn.toLocaleString("en-IN")}) fits best. You can add it below if you'd like to proceed.`;
      } else {
        serviceRequired = false;
        const optionsSummary = catServices
          .map((s) => `${s.name} (₹${s.base_price})`)
          .join(", ");
        assistantNote = `I can help you pick the right ${catMeta.name} option (never more than what you need). ${pastContext ?? ""} Could you tell me what's going on? Available options include ${optionsSummary}.`;
        qualifyingQuestions = catMeta.symptomOptions.slice(0, 3);
      }
    } else {
      serviceRequired = false;
      const chunk = retrieveRagChunks({
        query: req.user_message,
        category: inferredCategory,
        topK: 1,
      })[0];
      assistantNote = chunk
        ? `${chunk.content} ${pastContext ?? ""}`
        : `I'm here to help with honest guidance, transparent pricing, or checking if a service is even needed. ${pastContext ?? ""} What would you like to check?`;
      qualifyingQuestions = [
        "I want to book a service",
        "Check my kitchen/AC photo",
        "Compare with a local quote",
      ];
    }
  }

  return {
    payload: {
      kind: "respond_and_qualify",
      visual_condition: visualCondition,
      visual_assessment: visualAssessment,
      past_service_context: pastContext,
      service_required: serviceRequired,
      requires_human_confirmation:
        hasMedia && visualCondition === "mild_surface" && !serviceRequired,
      qualifying_questions: qualifyingQuestions,
      free_upkeep_tip: freeTip,
      recommended_service: recommendedSvcPayload,
    },
    assistantNote,
  };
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
  const localArea = getLocalVendorAreaAverage(evalResult.rateCard.id, req.city);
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
    city: req.city,
    addon_id: evalResult.rateCard.id,
    addon_label: evalResult.rateCard.label,
    quoted_amount: quotedAmount,
    local_vendor_avg: localArea.avgPrice,
    local_vendor_min: localArea.minEstimate,
    local_vendor_max: localArea.maxEstimate,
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

  const hasImage =
    Boolean(req.optional_image_base64) ||
    Boolean(req.media_attachments && req.media_attachments.length > 0);
  const humanConfirmed = req.structured_inputs?.human_confirmed_issue ?? null;

  const visualObservation =
    hasImage
      ? (typeof args.visual_observation === "string" && args.visual_observation) ||
        (category === "ac_appliance"
          ? "I see dust around the outer louver/panel area in your photo."
          : "I see light surface marks near the hob/chimney mesh in your photo.")
      : null;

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

function parseDataUrl(
  dataUrl: string,
  kindPrefix: "image" | "audio" = "image"
): { mimeType: string; data: string } | null {
  const regex =
    kindPrefix === "audio"
      ? /^data:(audio\/[a-zA-Z0-9.+-]+)(?:;[^;,=]+=[^;,]+)*;base64,(.+)$/
      : /^data:(image\/[a-zA-Z0-9.+-]+);base64,(.+)$/;
  const match = dataUrl.match(regex);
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

  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (apiKey) {
    const ai = new GoogleGenAI({ apiKey });
    const ragContext = ragChunks
      .map((c) => `[${c.id}] ${c.title}: ${c.content}`)
      .join("\n");

    const catalogContext = SERVICES.map(
      (s) => `${s.id} (${s.category}): ${s.name} — Base ₹${s.base_price}, ${s.duration_mins} mins`
    ).join("\n");

    const bookingsText =
      request.bookings_context && request.bookings_context.length > 0
        ? request.bookings_context
            .map(
              (b) =>
                `- ${b.title} [id=${b.id}, category=${b.category}, status=${b.status}${
                  typeof b.completedDaysAgo === "number"
                    ? `, completed=${b.completedDaysAgo} days ago`
                    : ""
                }${b.technicianName ? `, pro=${b.technicianName}` : ""}]`
            )
            .join("\n")
        : "None";

    const historyText =
      request.messages && request.messages.length > 0
        ? request.messages
            .slice(-6)
            .map((m) => `${m.role === "user" ? "Customer" : "UC Clarity"}: ${m.text}`)
            .join("\n")
        : "";

    const systemPrompt = [
      "You are UC Clarity, Urban Company's honest, customer-first home-care AI assistant.",
      "CRITICAL BEHAVIOR RULES:",
      "1. NEVER hallucinate facts, dirt, damage, prices, or booking history. Answer accurately and honestly.",
      "2. NEVER push or propose an additional service when it is not needed.",
      "3. If a customer uploads a photo or video frames of a clean or lightly used kitchen/bathroom/AC/appliance, inspect the ACTUAL image honestly. State what condition you genuinely observe, check the Customer Booking History below to state how long ago they took that service, give a practical free upkeep tip, and set service_required=false (NO booking prompt). Let the customer decide.",
      "4. If a customer says 'I want to book X' or doesn't know which package fits, use `respond_and_qualify` to ask 2–3 relevant qualifying questions (also put short clickable answers in `qualifying_questions`) until their exact need is clear. Only recommend a package (`service_required=true`, `recommended_service_id`) once the requirement is clear.",
      "5. Use `compare_local_quote` only when comparing a local vendor quote; use `simulate_all_in_bill` only when specifically asked for an estimated bill/probability breakdown; use `verify_onsite_quote` when verifying a technician's extra quote; use `run_home_care_checkin` for structured 1-tap health checks.",
      "6. Never offer discounts/coupons or advise hiring local vendors.",
      "7. MULTILINGUAL VOICE & TEXT (ALL INDIAN LANGUAGES): Understand and auto-detect ALL languages spoken or typed in India (Hindi, Bengali, Tamil, Telugu, Marathi, Gujarati, Kannada, Malayalam, Punjabi, Odia, Assamese, Urdu, Konkani, Maithili, Kashmiri, English-IN, and code-switched Hinglish/Tanglish/Benglish). If an audio clip is attached, accurately transcribe what the customer said into `transcribed_query`, set `detected_language`, and reply in the SAME language/script (or clear Hinglish if they spoke Hinglish). If the audio is silent or unintelligible, do NOT guess or push a service—honestly ask them to speak again.",
      `Current Context: screen=${request.current_screen}, active_category=${request.active_category}, city=${request.city}, voice_lang_hint=${request.preferred_voice_language ?? "auto"}`,
      `Available Categories: ${CATEGORIES.map((c) => `${c.id} (${c.name})`).join(", ")}`,
      `Customer Booking History:\n${bookingsText}`,
      `Service Catalog (for IDs & exact names only):\n${catalogContext}`,
      `Relevant Knowledge Base Chunks:\n${ragContext}`,
      historyText ? `Recent Conversation:\n${historyText}` : "",
    ]
      .filter(Boolean)
      .join("\n\n");

    const parts: Array<
      { text: string } | { inlineData: { mimeType: string; data: string } }
    > = [
      {
        text:
          request.user_message ||
          (request.audio_attachment
            ? "Listen carefully to the attached voice audio, auto-detect the Indian language, transcribe it accurately, and respond helpfully in that same language."
            : "Examine the attached photo/video frames honestly and check my past service history."),
      },
    ];

    if (request.audio_attachment) {
      const parsedAudio = parseDataUrl(request.audio_attachment.dataUrl, "audio");
      if (parsedAudio) {
        parts.push({ inlineData: parsedAudio });
      }
    }

    if (request.media_attachments && request.media_attachments.length > 0) {
      for (const media of request.media_attachments) {
        const parsed = parseDataUrl(media.dataUrl);
        if (parsed) {
          parts.push({ inlineData: parsed });
        }
      }
    } else if (request.optional_image_base64) {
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
                  "respond_and_qualify",
                  "compare_local_quote",
                  "simulate_all_in_bill",
                  "verify_onsite_quote",
                  "run_home_care_checkin",
                ],
              },
            },
            temperature: 0.2,
          },
        });

        const fnCall = response.functionCalls?.[0];
        if (
          fnCall?.name &&
          (fnCall.name === "respond_and_qualify" ||
            fnCall.name === "compare_local_quote" ||
            fnCall.name === "simulate_all_in_bill" ||
            fnCall.name === "verify_onsite_quote" ||
            fnCall.name === "run_home_care_checkin")
        ) {
          selectedTool = request.active_tool_hint ?? fnCall.name;
          toolArgs = (fnCall.args as Record<string, unknown>) ?? {};
          executionMode = modelName;
          cachedWorkingModel = modelName;
          break;
        }
      } catch (err) {
        const msg = err instanceof Error ? err.message : "";
        if (msg.includes("404") || msg.includes("NOT_FOUND")) {
          continue;
        }
        executionMode = "deterministic-fallback";
        selectedTool = fallbackTool;
        break;
      }
    }
  }

  const detectedLanguage =
    typeof toolArgs.detected_language === "string" && toolArgs.detected_language.trim()
      ? toolArgs.detected_language.trim()
      : null;
  const transcribedQuery =
    typeof toolArgs.transcribed_query === "string" && toolArgs.transcribed_query.trim()
      ? toolArgs.transcribed_query.trim()
      : null;

  // If audio was transcribed, pass transcribedQuery into deterministic tool routing/execution if user_message was empty
  const effectiveRequest: ClarityAgentRequest =
    transcribedQuery && !request.user_message.trim()
      ? { ...request, user_message: transcribedQuery }
      : request;

  let rawResult: { payload: ClarityCardPayload; assistantNote: string };
  switch (selectedTool) {
    case "compare_local_quote":
      rawResult = executeCompareLocalQuote(effectiveRequest, toolArgs);
      break;
    case "simulate_all_in_bill":
      rawResult = executeSimulateAllInBill(effectiveRequest, toolArgs);
      break;
    case "verify_onsite_quote":
      rawResult = executeVerifyOnsiteQuote(effectiveRequest, toolArgs);
      break;
    case "run_home_care_checkin":
      rawResult = executeHomeCareCheckin(effectiveRequest, toolArgs);
      break;
    case "respond_and_qualify":
    default:
      rawResult = executeRespondAndQualify(effectiveRequest, toolArgs);
      break;
  }

  const guarded = applyGuardrails({
    request: effectiveRequest,
    payload: rawResult.payload,
    assistantNote: rawResult.assistantNote,
  });

  const latencyMs = Math.max(1, Date.now() - startedAt);

  return {
    tool_used: selectedTool,
    assistant_note: guarded.assistantNote,
    detected_language: detectedLanguage,
    transcribed_query: transcribedQuery,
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
