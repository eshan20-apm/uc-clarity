export type City = "Kolkata" | "Bengaluru" | "Gurugram";

export type CategoryId =
  | "ac_appliance"
  | "kitchen_bath_cleaning"
  | "womens_salon_spa"
  | "mens_salon_spa"
  | "painting_waterproofing"
  | "electrician_plumber_carpenter"
  | "native_water_purifier"
  | "native_smart_lock"
  | "native_ac";

export type ScreenName = "home" | "services" | "bookings";

export type ToolName =
  | "respond_and_qualify"
  | "compare_local_quote"
  | "simulate_all_in_bill"
  | "verify_onsite_quote"
  | "run_home_care_checkin";

export interface AddonProbability {
  label: string;
  percent: number;
  addon_id: string | null;
}

export interface ServiceItem {
  id: string;
  category: CategoryId;
  name: string;
  short_name: string;
  duration_mins: number;
  base_price: number;
  rating: string;
  reviews_label: string;
  inclusions: string[];
  uc_equipment: string;
  warranty_text: string;
  addon_probabilities: AddonProbability[];
}

export interface RateCardItem {
  id: string;
  category: CategoryId;
  label: string;
  min_price: number;
  max_price: number;
  standard_price: number;
  unit: string;
  urgency_level?: "do_now" | "verify_first" | "can_wait";
  can_it_wait_note?: string;
  what_is_happening?: string;
  proof_checklist: string[];
  diagnostic_questions: { id: string; prompt: string }[];
}

export interface RagChunk {
  id: string;
  category: CategoryId;
  workflow: ToolName;
  tags: string[];
  title: string;
  content: string;
  free_tip?: string;
}

export interface CartItem {
  serviceId: string;
  quantity: number;
}

export interface WorkTimelineEvent {
  id: string;
  timeLabel: string;
  title: string;
  detail: string;
  type: "info" | "alert" | "approved" | "declined" | "completed";
}

export interface MidJobAlert {
  addonId: string;
  quotedAmount: number;
  status: "pending" | "approved" | "declined";
  detectedAt: string;
}

export interface BookingRecord {
  id: string;
  title: string;
  serviceId: string;
  category: CategoryId;
  status: "on_site" | "completed";
  workStage?: "booked" | "assigned" | "inspecting" | "in_progress" | "completed";
  slotLabel?: string;
  paymentMethod?: string;
  technicianName?: string;
  completedDaysAgo?: number;
  basePricePaid: number;
  timeline?: WorkTimelineEvent[];
  midJobAlert?: MidJobAlert | null;
  lastCheckinCondition?: string;
  lastCheckinNote?: string;
}

export interface ProfessionalOption {
  id: string;
  name: string;
  isBestAvailable?: boolean;
  rating: string;
  experienceLabel: string;
  categories: CategoryId[];
  unavailableSlotsByDayIndex: Record<number, string[]>;
}

export interface SelectedBookingSlot {
  dayIndex: number;
  dateLabel: string;
  timeLabel: string;
  professionalId: string;
  professionalName: string;
}

export interface ClarityStructuredInputs {
  service_id?: string;
  local_quote_amount?: number;
  unit_type?: string;
  symptom?: string;
  last_serviced?: string;
  addon_id?: string;
  quoted_amount?: number;
  cooled_initially?: boolean | null;
  psi_gauge_shown?: boolean | null;
  booking_id?: string;
  condition_status?:
    | "cooling_great"
    | "weak_airflow"
    | "water_dripping"
    | "still_spotless"
    | "light_grease"
    | "heavy_buildup";
  human_confirmed_issue?: boolean | null;
}

export interface ChatHistoryTurn {
  role: "user" | "assistant";
  text: string;
}

export interface MediaAttachment {
  kind: "image" | "video_frame";
  mimeType: string;
  dataUrl: string;
  label?: string;
}

export interface BookingContextSummary {
  id: string;
  title: string;
  serviceId: string;
  category: CategoryId;
  status: "on_site" | "completed";
  completedDaysAgo?: number;
  technicianName?: string;
}

export interface AudioAttachment {
  mimeType: string;
  dataUrl: string;
}

export interface ClarityAgentRequest {
  current_screen: ScreenName;
  active_category: CategoryId;
  city: City;
  user_message: string;
  messages?: ChatHistoryTurn[];
  bookings_context?: BookingContextSummary[];
  media_attachments?: MediaAttachment[];
  audio_attachment?: AudioAttachment | null;
  preferred_voice_language?: string;
  active_tool_hint?: ToolName;
  structured_inputs?: ClarityStructuredInputs;
  optional_image_base64?: string | null;
}

export interface ConversationalAssistantPayload {
  kind: "respond_and_qualify";
  visual_condition: "clean" | "mild_surface" | "needs_attention" | "not_applicable";
  visual_assessment: string | null;
  past_service_context: string | null;
  service_required: boolean;
  requires_human_confirmation: boolean;
  qualifying_questions: string[];
  free_upkeep_tip: string | null;
  recommended_service: {
    service_id: string;
    name: string;
    category: CategoryId;
    base_price: number;
    gst_amount: number;
    all_in_total: number;
    duration_mins: number;
  } | null;
}

export interface QuoteComparatorPayload {
  kind: "compare_local_quote";
  service_id: string;
  service_name: string;
  local_quote_amount: number | null;
  uc_base_price: number;
  uc_gst_amount: number;
  uc_all_in_price: number;
  comparison_rows: {
    dimension: string;
    uc_value: string;
    local_value: string;
  }[];
  factual_takeaway: string;
}

export interface BillSimulatorPayload {
  kind: "simulate_all_in_bill";
  service_id: string;
  service_name: string;
  unit_type: string;
  symptom: string;
  last_serviced: string;
  base_price: number;
  gst_amount: number;
  all_in_total: number;
  requires_human_confirmation?: boolean;
  human_confirmation_prompt?: string | null;
  probabilities: {
    label: string;
    percent: number;
    estimated_range_label: string;
  }[];
}

export interface FairQuoteVerifierPayload {
  kind: "verify_onsite_quote";
  city?: City;
  addon_id: string;
  addon_label: string;
  quoted_amount: number;
  local_vendor_avg?: number;
  local_vendor_min?: number;
  local_vendor_max?: number;
  rate_card_min: number;
  rate_card_max: number;
  rate_card_min_with_gst: number;
  rate_card_max_with_gst: number;
  rate_status: "within_range" | "above_range" | "below_range";
  rate_flag_label: string;
  urgency_level: "do_now" | "verify_first" | "can_wait";
  can_it_wait_note: string;
  proof_checklist: string[];
  guidance_badge: "Ask Pro for Proof First" | "Approve with Confidence";
  guidance_reason: string;
  diagnostic_summary: string[];
}

export interface HomeCareCheckinPayload {
  kind: "run_home_care_checkin";
  booking_id: string;
  category: CategoryId;
  condition_status: string;
  requires_human_confirmation: boolean;
  visual_observation: string | null;
  human_confirmation_prompt: string | null;
  status_badge: string;
  free_upkeep_tip: string | null;
  recommended_service: {
    service_id: string;
    name: string;
    base_price: number;
    gst_amount: number;
    all_in_total: number;
  } | null;
}

export type ClarityCardPayload =
  | ConversationalAssistantPayload
  | QuoteComparatorPayload
  | BillSimulatorPayload
  | FairQuoteVerifierPayload
  | HomeCareCheckinPayload;

export interface GuardrailChecks {
  zero_hallucinated_prices: boolean;
  non_pushy_check: boolean;
  photo_human_confirm: boolean;
  no_competitor_or_discount: boolean;
}

export interface AgentTrace {
  timestamp: string;
  execution_mode:
    | "gemini-2.5-flash"
    | "gemini-3.5-flash-lite"
    | "deterministic-fallback";
  selected_tool: ToolName;
  retrieved_chunks: {
    id: string;
    title: string;
    score: number;
  }[];
  guardrails_passed: GuardrailChecks;
  latency_ms: number;
}

export interface ClarityAgentResponse {
  tool_used: ToolName;
  assistant_note: string;
  detected_language?: string | null;
  transcribed_query?: string | null;
  card_payload: ClarityCardPayload;
  trace: AgentTrace;
}
