"use client";

import React from "react";
import { ReceiptIndianRupee, Eye } from "lucide-react";
import { formatINR } from "@/lib/pricing";
import type { BillSimulatorPayload } from "@/lib/types";

const BAR_COLORS = ["bg-[#0D9488]", "bg-[#4F46E5]", "bg-amber-500"];

export function BillSimulatorCard({
  payload,
  onConfirmPhotoSymptom,
}: {
  payload: BillSimulatorPayload;
  onConfirmPhotoSymptom?: (confirmed: boolean) => void;
}) {
  if (payload.requires_human_confirmation) {
    return (
      <div className="rounded-2xl bg-[#F5F5F7] border border-[#4F46E5]/30 p-3.5 space-y-3">
        <div className="flex items-center gap-1.5 text-xs font-bold text-[#4F46E5]">
          <Eye className="w-4 h-4" />
          <span>Confirm Physical Condition First</span>
        </div>
        <p className="text-xs font-semibold text-[#111111]">
          {payload.human_confirmation_prompt}
        </p>
        <div className="grid grid-cols-2 gap-2">
          <button
            type="button"
            onClick={() => onConfirmPhotoSymptom?.(true)}
            className="py-2 px-3 rounded-xl bg-[#111111] text-white text-xs font-semibold hover:bg-[#27272A] cursor-pointer"
          >
            Yes, issue present
          </button>
          <button
            type="button"
            onClick={() => onConfirmPhotoSymptom?.(false)}
            className="py-2 px-3 rounded-xl bg-white border border-[#E5E7EB] text-[#111111] text-xs font-semibold hover:bg-zinc-50 cursor-pointer"
          >
            No, routine upkeep only
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="rounded-2xl bg-[#F5F5F7] border border-[#E5E7EB] p-3.5 space-y-3">
      <div className="flex items-start justify-between gap-2">
        <div className="flex items-center gap-1.5">
          <ReceiptIndianRupee className="w-4 h-4 text-[#0D9488]" />
          <div>
            <h4 className="text-xs font-bold text-[#111111]">
              Zero-Surprise Bill · {payload.service_name}
            </h4>
            <p className="text-[10px] text-[#52525B]">
              {payload.unit_type} · {payload.symptom} · {payload.last_serviced}
            </p>
          </div>
        </div>
      </div>

      {/* Deterministic Price Breakdown */}
      <div className="rounded-xl bg-white border border-[#E5E7EB] p-3 space-y-1.5 text-xs">
        <div className="flex justify-between text-[#52525B]">
          <span>Guaranteed Base Service</span>
          <span className="font-medium text-[#111111]">
            {formatINR(payload.base_price)}
          </span>
        </div>
        <div className="flex justify-between text-[#52525B]">
          <span>Statutory GST (18%)</span>
          <span className="font-medium text-[#111111]">
            {formatINR(payload.gst_amount)}
          </span>
        </div>
        <div className="flex justify-between text-sm font-bold text-[#111111] pt-1.5 border-t border-dashed border-[#E5E7EB]">
          <span>Guaranteed All-In Total</span>
          <span className="text-[#0D9488]">
            {formatINR(payload.all_in_total)}
          </span>
        </div>
      </div>

      {/* Likely Add-On Probability Bar */}
      <div className="space-y-2">
        <div className="flex items-center justify-between text-[11px]">
          <span className="font-semibold text-[#111111]">
            Likely Add-On Probability
          </span>
          <span className="text-[10px] text-[#52525B]">
            From UC Rate Cards
          </span>
        </div>

        {/* Stacked Visual Bar */}
        <div className="h-2.5 w-full rounded-full overflow-hidden flex bg-[#E5E7EB]">
          {payload.probabilities.map((p, idx) => (
            <div
              key={p.label}
              style={{ width: `${p.percent}%` }}
              className={BAR_COLORS[idx % BAR_COLORS.length]}
              title={`${p.percent}% ${p.label}`}
            />
          ))}
        </div>

        <div className="space-y-1.5">
          {payload.probabilities.map((p, idx) => (
            <div
              key={p.label}
              className="flex items-center justify-between gap-2 text-[11px]"
            >
              <div className="flex items-center gap-1.5 min-w-0">
                <span
                  className={`w-2 h-2 rounded-full shrink-0 ${
                    BAR_COLORS[idx % BAR_COLORS.length]
                  }`}
                />
                <span className="font-medium text-[#111111] truncate">
                  {p.percent}% {p.label}
                </span>
              </div>
              <span className="text-[10px] text-[#52525B] shrink-0">
                {p.estimated_range_label}
              </span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
