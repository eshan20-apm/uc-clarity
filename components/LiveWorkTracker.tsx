"use client";

import React from "react";
import {
  AlertTriangle,
  BellRing,
  CheckCircle2,
  Info,
  Play,
  ShieldAlert,
  Sparkles,
  Wrench,
} from "lucide-react";
import {
  COMPETITOR_BASELINES,
  calculatePriceBreakdown,
  evaluateRateCardQuote,
  formatINR,
  getLocalVendorAreaAverage,
} from "@/lib/pricing";
import { useApp } from "@/components/AppContext";
import {
  InteractiveProofChecklist,
  PriceGaugeBar,
  UrgencyMeter,
  VisualVendorComparison,
} from "@/components/clarity-cards/VisualAuditBlocks";
import type { BookingRecord } from "@/lib/types";

const STAGES: Array<{
  key: NonNullable<BookingRecord["workStage"]>;
  label: string;
}> = [
  { key: "assigned", label: "Pro En Route" },
  { key: "inspecting", label: "Inspecting" },
  { key: "in_progress", label: "Working" },
  { key: "completed", label: "Done" },
];

function getStageIndex(stage?: BookingRecord["workStage"]): number {
  if (!stage || stage === "booked") return 0;
  const idx = STAGES.findIndex((s) => s.key === stage);
  return idx >= 0 ? idx : 1;
}

function getUrgencyDisplay(level?: "do_now" | "verify_first" | "can_wait"): {
  label: string;
  classes: string;
} {
  if (level === "do_now") {
    return {
      label: "Needs Attention Now",
      classes: "bg-red-100 text-red-800 border border-red-200",
    };
  }
  if (level === "can_wait") {
    return {
      label: "Can Wait / Optional Now",
      classes: "bg-[#0D9488]/15 text-[#0D9488] border border-[#0D9488]/30",
    };
  }
  return {
    label: "Verify Proof Before Deciding",
    classes: "bg-amber-100 text-amber-900 border border-amber-300",
  };
}

export function LiveWorkTracker({
  booking,
  highlighted = false,
}: {
  booking: BookingRecord;
  highlighted?: boolean;
}) {
  const {
    city,
    advanceBookingWorkStage,
    resolveMidJobAlert,
    openClarity,
  } = useApp();

  const stageIdx = getStageIndex(booking.workStage);
  const baseBreakdown = calculatePriceBreakdown(booking.basePricePaid);
  const alert = booking.midJobAlert;
  const alertEval = alert
    ? evaluateRateCardQuote(alert.addonId, alert.quotedAmount)
    : null;
  const localArea = alert
    ? getLocalVendorAreaAverage(alert.addonId, city)
    : null;
  const baseline = COMPETITOR_BASELINES[booking.category];

  return (
    <div
      className={`rounded-2xl bg-white border-2 p-4 shadow-sm space-y-4 ${
        highlighted ? "border-[#4F46E5]" : "border-[#111111]"
      }`}
    >
      {/* Booking Header */}
      <div className="flex items-start justify-between gap-2">
        <div>
          <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-[#0D9488] bg-[#0D9488]/10 px-2.5 py-0.5 rounded-full">
            <span className="w-1.5 h-1.5 rounded-full bg-[#0D9488] animate-pulse" />
            Live Tracking · {booking.technicianName ?? "UC Pro"}
          </span>
          <h3 className="text-base font-bold text-[#111111] mt-2">
            {booking.title}
          </h3>
          <p className="text-xs text-[#52525B] mt-0.5">
            {booking.slotLabel ? `${booking.slotLabel} · ` : ""}
            Base {formatINR(baseBreakdown.base)} + 18% GST{" "}
            {formatINR(baseBreakdown.gst)} ={" "}
            <strong className="text-[#111111]">
              {formatINR(baseBreakdown.allIn)}
            </strong>
          </p>
        </div>
        <div className="w-9 h-9 rounded-xl bg-[#F5F5F7] flex items-center justify-center text-[#111111] shrink-0">
          <Wrench className="w-4 h-4" />
        </div>
      </div>

      {/* Live 4-Stage Progress Bar */}
      <div className="space-y-1.5">
        <div className="grid grid-cols-4 gap-1.5">
          {STAGES.map((st, idx) => {
            const active = idx <= stageIdx;
            return (
              <div key={st.key} className="space-y-1">
                <div
                  className={`h-1.5 rounded-full transition-colors ${
                    active ? "bg-[#0D9488]" : "bg-[#E5E7EB]"
                  }`}
                />
                <p
                  className={`text-[10px] text-center truncate ${
                    active
                      ? "font-semibold text-[#111111]"
                      : "text-[#71717A]"
                  }`}
                >
                  {st.label}
                </p>
              </div>
            );
          })}
        </div>
      </div>

      {/* Live Work Notifications Timeline */}
      {booking.timeline && booking.timeline.length > 0 && (
        <div className="rounded-xl bg-[#F5F5F7] border border-[#E5E7EB] p-3 space-y-2.5">
          <div className="flex items-center justify-between">
            <span className="inline-flex items-center gap-1.5 text-[11px] font-bold text-[#111111]">
              <BellRing className="w-3.5 h-3.5 text-[#4F46E5]" />
              Live Work Updates
            </span>
            {booking.workStage !== "completed" && (
              <button
                type="button"
                onClick={() => advanceBookingWorkStage(booking.id)}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-white border border-[#E5E7EB] text-[10px] font-semibold text-[#4F46E5] hover:border-[#4F46E5]/50 cursor-pointer"
              >
                <Play className="w-2.5 h-2.5" />
                <span>Simulate Next Update</span>
              </button>
            )}
          </div>

          <div className="space-y-2">
            {booking.timeline.map((ev) => (
              <div
                key={ev.id}
                className={`rounded-lg p-2.5 border text-[11px] ${
                  ev.type === "alert"
                    ? "bg-amber-50 border-amber-200"
                    : ev.type === "approved"
                      ? "bg-[#0D9488]/10 border-[#0D9488]/30"
                      : "bg-white border-[#E5E7EB]"
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="font-semibold text-[#111111]">
                    {ev.title}
                  </span>
                  <span className="text-[10px] text-[#71717A] shrink-0">
                    {ev.timeLabel}
                  </span>
                </div>
                <p className="text-[#52525B] mt-0.5 leading-snug">{ev.detail}</p>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Proactive Mid-Job Additional Work Clarity Alert */}
      {alert && alertEval && (
        <div className="rounded-2xl border-2 border-amber-300 bg-amber-50/50 p-3.5 space-y-3">
          <div className="flex items-start justify-between gap-2">
            <div className="flex items-start gap-2">
              <AlertTriangle className="w-4 h-4 text-amber-700 shrink-0 mt-0.5" />
              <div>
                <p className="text-[10px] font-bold uppercase tracking-wider text-amber-800">
                  Additional Work Clarity Alert · {alert.detectedAt}
                </p>
                <h4 className="text-xs font-bold text-[#111111] mt-0.5">
                  {alertEval.rateCard.label}
                </h4>
              </div>
            </div>

            <span
              className={`shrink-0 px-2 py-0.5 rounded-full text-[10px] font-bold ${
                getUrgencyDisplay(alertEval.rateCard.urgency_level).classes
              }`}
            >
              {getUrgencyDisplay(alertEval.rateCard.urgency_level).label}
            </span>
          </div>

          {/* 1. Visual Urgency Meter */}
          <UrgencyMeter level={alertEval.rateCard.urgency_level} />

          {/* 2. Side-by-Side Visual Issue & Wait Guidance */}
          <div className="grid grid-cols-1 gap-2">
            {alertEval.rateCard.what_is_happening && (
              <div className="rounded-xl bg-white border border-[#E5E7EB] p-2.5 flex items-start gap-2.5 text-[11px]">
                <span className="w-6 h-6 rounded-lg bg-[#4F46E5]/10 text-[#4F46E5] flex items-center justify-center shrink-0">
                  <Info className="w-3.5 h-3.5" />
                </span>
                <div>
                  <span className="font-bold text-[#111111] block">
                    Why This Happens
                  </span>
                  <span className="text-[#52525B] leading-snug">
                    {alertEval.rateCard.what_is_happening}
                  </span>
                </div>
              </div>
            )}

            <div className="rounded-xl bg-white border border-[#E5E7EB] p-2.5 flex items-start gap-2.5 text-[11px]">
              <span className="w-6 h-6 rounded-lg bg-amber-100 text-amber-800 flex items-center justify-center shrink-0">
                <ShieldAlert className="w-3.5 h-3.5" />
              </span>
              <div>
                <span className="font-bold text-[#111111] block">
                  Can This Wait?
                </span>
                <span className="text-[#52525B] leading-snug">
                  {alertEval.rateCard.can_it_wait_note ??
                    "Ask the technician to complete the physical proof check below before deciding."}
                </span>
              </div>
            </div>
          </div>

          {/* 3. Visual Price Gauge & Deterministic GST Breakdown */}
          {localArea && (
            <PriceGaugeBar
              cityLabel={city}
              localAvg={localArea.avgPrice}
              localMin={localArea.minEstimate}
              localMax={localArea.maxEstimate}
              quotedAmount={alert.quotedAmount}
              minPrice={alertEval.rateCard.min_price}
              maxPrice={alertEval.rateCard.max_price}
              standardPrice={alertEval.rateCard.standard_price}
              rateStatus={alertEval.status}
              flagLabel={alertEval.flagLabel}
            />
          )}

          {/* 4. Visual UC vs Local Vendor Risk Matrix */}
          <VisualVendorComparison localRisk={baseline.hidden_risk} />

          {/* 5. Interactive Tap-to-Tick 2-Step Proof Checklist */}
          <InteractiveProofChecklist
            steps={alertEval.rateCard.proof_checklist}
          />

          {/* 5. Decision Actions */}
          {alert.status === "pending" ? (
            <div className="space-y-2 pt-1">
              <button
                type="button"
                onClick={() =>
                  openClarity({
                    screen: "bookings",
                    category: booking.category,
                    bookingId: booking.id,
                    addonId: alert.addonId,
                    quotedAmount: alert.quotedAmount,
                    toolHint: "verify_onsite_quote",
                    prefillMessage: `Verify ${alertEval.rateCard.label} quoted at ₹${alert.quotedAmount}`,
                  })
                }
                className="w-full py-2 px-3 rounded-xl bg-[#4F46E5] text-white text-xs font-semibold flex items-center justify-center gap-1.5 hover:bg-[#4338CA] cursor-pointer"
              >
                <Sparkles className="w-3.5 h-3.5" />
                <span>Verify Proof Interactively with UC Clarity</span>
              </button>

              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => resolveMidJobAlert(booking.id, "approved")}
                  className="py-2 px-2.5 rounded-xl bg-[#111111] text-white text-[11px] font-semibold hover:bg-[#27272A] cursor-pointer"
                >
                  Approve ({formatINR(alertEval.rateCard.standard_price)} + GST)
                </button>
                <button
                  type="button"
                  onClick={() => resolveMidJobAlert(booking.id, "declined")}
                  className="py-2 px-2.5 rounded-xl bg-white border border-[#E5E7EB] text-[#111111] text-[11px] font-semibold hover:bg-zinc-50 cursor-pointer"
                >
                  Decline (Base Only)
                </button>
              </div>
            </div>
          ) : (
            <div className="rounded-xl bg-white border border-[#E5E7EB] px-3 py-2 flex items-center gap-2 text-xs font-semibold text-[#0D9488]">
              <CheckCircle2 className="w-4 h-4 shrink-0" />
              <span>
                {alert.status === "approved"
                  ? "Extra work verified & approved at UC standard rate card."
                  : "Extra work declined — continuing with base service only."}
              </span>
            </div>
          )}
        </div>
      )}

      {/* Fallback Verify CTA if no alert has fired yet */}
      {!alert && booking.workStage !== "completed" && (
        <div className="space-y-2">
          <div className="rounded-xl bg-[#F5F5F7] p-3 text-xs text-[#52525B] flex items-start gap-2">
            <ShieldAlert className="w-4 h-4 text-[#4F46E5] shrink-0 mt-0.5" />
            <span>
              Tap <strong>Simulate Next Update</strong> above to preview an
              on-site additional-work notification, or verify any verbal quote
              anytime.
            </span>
          </div>
          <button
            type="button"
            onClick={() =>
              openClarity({
                screen: "bookings",
                category: booking.category,
                bookingId: booking.id,
                toolHint: "verify_onsite_quote",
              })
            }
            className="w-full py-2.5 px-4 rounded-xl bg-[#4F46E5] text-white text-xs font-semibold flex items-center justify-center gap-1.5 hover:bg-[#4338CA] cursor-pointer"
          >
            <Sparkles className="w-3.5 h-3.5" />
            <span>Verify an extra quote</span>
          </button>
        </div>
      )}
    </div>
  );
}
