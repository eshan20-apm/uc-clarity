"use client";

import React from "react";
import { ShieldAlert, CheckCircle2, ClipboardCheck } from "lucide-react";
import { formatINR } from "@/lib/pricing";
import type { FairQuoteVerifierPayload } from "@/lib/types";

export function FairQuoteVerifierCard({
  payload,
}: {
  payload: FairQuoteVerifierPayload;
}) {
  const isAskProof = payload.guidance_badge === "Ask Pro for Proof First";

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

      {/* Rate Card Comparison */}
      <div className="rounded-xl bg-white border border-[#E5E7EB] p-3 space-y-1.5 text-xs">
        <div className="flex justify-between">
          <span className="text-[#52525B]">Quoted Extra</span>
          <span className="font-bold text-[#111111]">
            {formatINR(payload.quoted_amount)}
          </span>
        </div>
        <div className="flex justify-between">
          <span className="text-[#52525B]">UC Standard Base Range</span>
          <span className="font-semibold text-[#111111]">
            {formatINR(payload.rate_card_min)}–{formatINR(payload.rate_card_max)}
          </span>
        </div>
        <div className="flex justify-between text-[11px] text-[#52525B]">
          <span>Incl. 18% GST Range</span>
          <span>
            {formatINR(payload.rate_card_min_with_gst)}–
            {formatINR(payload.rate_card_max_with_gst)}
          </span>
        </div>

        <div
          className={`mt-2 rounded-lg px-2.5 py-1.5 text-[11px] font-semibold ${
            payload.rate_status === "above_range"
              ? "bg-amber-50 text-amber-900 border border-amber-200"
              : "bg-[#0D9488]/10 text-[#0D9488]"
          }`}
        >
          {payload.rate_flag_label}
        </div>
      </div>

      {/* Can It Wait? / Urgency Callout */}
      {payload.can_it_wait_note && (
        <div className="rounded-xl bg-white border border-[#E5E7EB] p-2.5 text-[11px] space-y-0.5">
          <span className="font-bold text-[#111111] block">
            Urgency ({payload.urgency_level === "do_now" ? "Needs Attention Now" : payload.urgency_level === "can_wait" ? "Can Wait" : "Verify First"}):
          </span>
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

      {/* 2-Step Physical Proof Checklist */}
      <div className="space-y-1.5">
        <div className="flex items-center gap-1.5 text-[11px] font-bold text-[#111111]">
          <ClipboardCheck className="w-3.5 h-3.5 text-[#4F46E5]" />
          <span>2-Step Physical Proof Checklist</span>
        </div>
        <ol className="space-y-1.5">
          {payload.proof_checklist.map((step, idx) => (
            <li
              key={idx}
              className="rounded-xl bg-white border border-[#E5E7EB] p-2.5 text-[11px] text-[#111111] flex items-start gap-2"
            >
              <span className="w-4 h-4 rounded-full bg-[#4F46E5] text-white text-[10px] font-bold flex items-center justify-center shrink-0 mt-0.5">
                {idx + 1}
              </span>
              <span>{step}</span>
            </li>
          ))}
        </ol>
      </div>

      <p className="text-[11px] text-[#52525B] leading-snug">
        {payload.guidance_reason}
      </p>
    </div>
  );
}
