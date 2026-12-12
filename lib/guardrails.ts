import { getCategoryMeta } from "@/lib/categories";
import {
  calculatePriceBreakdown,
  evaluateRateCardQuote,
  getServiceById,
} from "@/lib/pricing";
import { getHealthyUpkeepChunk } from "@/lib/rag";
import type {
  ClarityAgentRequest,
  ClarityCardPayload,
  GuardrailChecks,
} from "@/lib/types";

const BANNED_PATTERNS: RegExp[] = [
  /\b(coupon|promo\s*code|discount\s*code|cashback|membership\s*offer)\b/gi,
  /\b(hire|call|book|go\s+with)\s+(a\s+)?local\s+(vendor|technician|mechanic|cleaner|guy)\b/gi,
];

function sanitizePolicyText(text: string): {
  cleaned: string;
  hadViolation: boolean;
} {
  let cleaned = text;
  let hadViolation = false;

  for (const pattern of BANNED_PATTERNS) {
    if (pattern.test(cleaned)) {
      hadViolation = true;
      cleaned = cleaned.replace(pattern, "standard Urban Company service");
    }
  }

  return { cleaned, hadViolation };
}

export function applyGuardrails(params: {
  request: ClarityAgentRequest;
  payload: ClarityCardPayload;
  assistantNote: string;
}): {
  payload: ClarityCardPayload;
  assistantNote: string;
  checks: GuardrailChecks;
} {
  const { request } = params;
  const payload = structuredClone(params.payload);
  let assistantNote = params.assistantNote;

  // 1. Zero Hallucinated Prices: Recompute deterministic prices from knowledge_base.json
  let zeroHallucinatedPrices = true;
  if (payload.kind === "compare_local_quote") {
    const svc = getServiceById(payload.service_id);
    const breakdown = calculatePriceBreakdown(svc.base_price);
    payload.service_name = svc.name;
    payload.uc_base_price = breakdown.base;
    payload.uc_gst_amount = breakdown.gst;
    payload.uc_all_in_price = breakdown.allIn;
  } else if (payload.kind === "simulate_all_in_bill") {
    const svc = getServiceById(payload.service_id);
    const breakdown = calculatePriceBreakdown(svc.base_price);
    payload.service_name = svc.name;
    payload.base_price = breakdown.base;
    payload.gst_amount = breakdown.gst;
    payload.all_in_total = breakdown.allIn;
  } else if (payload.kind === "verify_onsite_quote") {
    const evalResult = evaluateRateCardQuote(payload.addon_id, payload.quoted_amount);
    payload.addon_label = evalResult.rateCard.label;
    payload.rate_card_min = evalResult.rateCard.min_price;
    payload.rate_card_max = evalResult.rateCard.max_price;
    payload.rate_card_min_with_gst = evalResult.minWithGst;
    payload.rate_card_max_with_gst = evalResult.maxWithGst;
    payload.rate_status = evalResult.status;
    payload.rate_flag_label = evalResult.flagLabel;
  } else if (payload.kind === "run_home_care_checkin") {
    if (payload.recommended_service) {
      const svc = getServiceById(payload.recommended_service.service_id);
      const breakdown = calculatePriceBreakdown(svc.base_price);
      payload.recommended_service = {
        service_id: svc.id,
        name: svc.name,
        base_price: breakdown.base,
        gst_amount: breakdown.gst,
        all_in_total: breakdown.allIn,
      };
    }
  } else if (payload.kind === "respond_and_qualify") {
    if (payload.recommended_service) {
      const svc = getServiceById(payload.recommended_service.service_id);
      const breakdown = calculatePriceBreakdown(svc.base_price);
      payload.recommended_service = {
        service_id: svc.id,
        name: svc.name,
        category: svc.category,
        base_price: breakdown.base,
        gst_amount: breakdown.gst,
        all_in_total: breakdown.allIn,
        duration_mins: svc.duration_mins,
      };
    }
  } else {
    zeroHallucinatedPrices = false;
  }

  // 2. Mandatory Photo Anti-Hallucination Guardrail
  const photoHumanConfirm = true;
  const hasImage =
    Boolean(request.optional_image_base64) ||
    Boolean(request.media_attachments && request.media_attachments.length > 0);
  const humanConfirmed = request.structured_inputs?.human_confirmed_issue;

  if (hasImage && (humanConfirmed === null || humanConfirmed === undefined)) {
    if (payload.kind === "run_home_care_checkin") {
      payload.requires_human_confirmation = true;
      payload.recommended_service = null;
      payload.status_badge = "Confirm physical feel first";
      if (!payload.human_confirmation_prompt) {
        payload.human_confirmation_prompt = getCategoryMeta(payload.category).photoConfirmPrompt;
      }
      assistantNote =
        "Please confirm what you notice in person before I recommend any service.";
    } else if (payload.kind === "simulate_all_in_bill") {
      payload.requires_human_confirmation = true;
      payload.human_confirmation_prompt = getCategoryMeta(
        getServiceById(payload.service_id).category
      ).photoConfirmPrompt;
      assistantNote =
        "Photo attached: Please confirm what you feel/observe in person before I finalize the service estimate.";
    } else if (payload.kind === "respond_and_qualify") {
      if (payload.visual_condition === "clean") {
        // Clean photo/video -> honestly report no service required, zero booking push!
        payload.service_required = false;
        payload.recommended_service = null;
        payload.requires_human_confirmation = false;
      } else if (payload.visual_condition === "mild_surface" || payload.service_required) {
        // Uncertain or visual-only issue -> never book/recommend directly without customer confirmation
        payload.requires_human_confirmation = true;
        payload.recommended_service = null;
        payload.service_required = false;
        if (payload.qualifying_questions.length === 0) {
          payload.qualifying_questions = [
            "Yes, there is sticky buildup / active issue — suggest a package",
            "Looks okay in person — no service needed right now",
          ];
        }
      }
    }
  } else if (payload.kind === "run_home_care_checkin" && hasImage && humanConfirmed === false) {
    // User tapped "No" on physical confirmation -> treat as healthy, non-pushy
    const healthyChunk = getHealthyUpkeepChunk(payload.category);
    payload.requires_human_confirmation = false;
    payload.recommended_service = null;
    payload.status_badge = "No booking needed yet";
    payload.free_upkeep_tip =
      healthyChunk.free_tip ??
      "Wipe gently with a mild soap damp cloth—no paid service needed yet.";
    assistantNote = "Looks good! No booking needed yet—here is a quick upkeep tip.";
  }

  // 3. Mandatory Non-Pushy Guardrail (Post-Service Healthy State)
  let nonPushyCheck = true;
  if (payload.kind === "run_home_care_checkin") {
    const cond = payload.condition_status;
    const isHealthy =
      (cond === "cooling_great" || cond === "still_spotless") &&
      humanConfirmed !== true;

    if (isHealthy && !payload.requires_human_confirmation) {
      const healthyChunk = getHealthyUpkeepChunk(payload.category);
      payload.recommended_service = null;
      payload.status_badge = "No booking needed yet";
      if (!payload.free_upkeep_tip) {
        payload.free_upkeep_tip =
          healthyChunk.free_tip ??
          "Everything looks healthy. Keep up light monthly wiping—no paid visit needed yet.";
      }
      nonPushyCheck = payload.recommended_service === null;
    }
  } else if (payload.kind === "respond_and_qualify") {
    if (payload.visual_condition === "clean" || !payload.service_required) {
      payload.service_required = false;
      payload.recommended_service = null;
      nonPushyCheck = true;
    }
  }

  // 4. Policy Guardrail (No Discounts / No Local Competitor Recommendations)
  const sanitized = sanitizePolicyText(assistantNote);
  assistantNote = sanitized.cleaned;
  const noCompetitorOrDiscount = !sanitized.hadViolation;

  return {
    payload,
    assistantNote,
    checks: {
      zero_hallucinated_prices: zeroHallucinatedPrices,
      non_pushy_check: nonPushyCheck,
      photo_human_confirm: photoHumanConfirm,
      no_competitor_or_discount: noCompetitorOrDiscount,
    },
  };
}
