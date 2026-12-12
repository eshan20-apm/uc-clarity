"use client";

import React from "react";
import { ShieldAlert, CheckCircle2 } from "lucide-react";
import { getLocalVendorAreaAverage } from "@/lib/pricing";
import { useApp } from "@/components/AppContext";
import {
  InteractiveProofChecklist,
  PriceGaugeBar,
  UrgencyMeter,
} from "@/components/clarity-cards/VisualAuditBlocks";
import type { FairQuoteVerifierPayload } from "@/lib/types";

export function FairQuoteVerifierCard({
  payload,
}: {
  payload: FairQuoteVerifierPayload;
}) {
  const { city } = useApp();
  const isAskProof = payload.guidance_badge === "Ask Pro for Proof First";
  const midStandard = Math.round(
    (payload.rate_card_min + payload.rate_card_max) / 2
  );
  const fallbackLocal = getLocalVendorAreaAverage(payload.addon_id, city);
  const localAvg = payload.local_vendor_avg ?? fallbackLocal.avgPrice;
  const localMin = payload.local_vendor_min ?? fallbackLocal.minEstimate;
  const localMax = payload.local_vendor_max ?? fallbackLocal.maxEstimate;
  const cityLabel = payload.city ?? city;

  return (
    <div className="rounded-2xl bg-[#F5F5F7] border border-[#E5E7EB] p-3.5 space-y-3">
      {/* Guidance Header */}
      <div className="flex items-start justify-between gap-2">
        <div>
          <span className="text-[10px] font-semibold uppercase tracking-wider text-[#52525B]">
            On-Site Rate Card Audit
          </span>
          <h4 className="text-xs font-bold text-[#111111] mt-0.5">
            {payload.addon_label}
          </h4>
        </div>

        <span
          className={`shrink-0 inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[10px] font-bold ${
            isAskProof
              ? "bg-amber-100 text-amber-900 border border-amber-300"
              : "bg-[#0D9488]/15 text-[#0D9488] border border-[#0D9488]/30"
          }`}
        >
          {isAskProof ? (
            <ShieldAlert className="w-3 h-3" />
          ) : (
            <CheckCircle2 className="w-3 h-3" />
          )}
          {payload.guidance_badge}
        </span>
      </div>

      {/* Visual Price Gauge & KPIs */}
      <PriceGaugeBar
        cityLabel={cityLabel}
        localAvg={localAvg}
        localMin={localMin}
        localMax={localMax}
        quotedAmount={payload.quoted_amount}
        minPrice={payload.rate_card_min}
        maxPrice={payload.rate_card_max}
        standardPrice={midStandard}
        rateStatus={payload.rate_status}
        flagLabel={payload.rate_flag_label}
      />

      {/* Visual Urgency Meter */}
      <UrgencyMeter level={payload.urgency_level} />

      {/* Can It Wait? Callout */}
      {payload.can_it_wait_note && (
        <div className="rounded-xl bg-white border border-[#E5E7EB] p-2.5 text-[11px] space-y-0.5">
          <span className="font-bold text-[#111111] block">Can This Wait?</span>
          <span className="text-[#52525B]">{payload.can_it_wait_note}</span>
        </div>
      )}

      {/* Diagnostic Takeaways */}
      {payload.diagnostic_summary.length > 0 && (
        <div className="space-y-1 text-[11px] text-[#111111] bg-white rounded-xl border border-[#E5E7EB] p-2.5">
          {payload.diagnostic_summary.map((line, i) => (
            <p key={i}>• {line}</p>
          ))}
        </div>
      )}

      {/* Interactive 2-Step Proof Checklist */}
      <InteractiveProofChecklist steps={payload.proof_checklist} />

      <p className="text-[11px] text-[#52525B] leading-snug">
        {payload.guidance_reason}
      </p>
    </div>
  );
}
