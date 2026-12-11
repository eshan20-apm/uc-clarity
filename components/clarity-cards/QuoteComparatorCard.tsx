"use client";

import React from "react";
import { Scale, CheckCircle2 } from "lucide-react";
import { formatINR } from "@/lib/pricing";
import type { QuoteComparatorPayload } from "@/lib/types";

export function QuoteComparatorCard({
  payload,
}: {
  payload: QuoteComparatorPayload;
}) {
  return (
    <div className="rounded-2xl bg-[#F5F5F7] border border-[#E5E7EB] p-3.5 space-y-3">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-1.5">
          <Scale className="w-4 h-4 text-[#4F46E5]" />
          <h4 className="text-xs font-bold text-[#111111]">
            Side-by-Side Comparison · {payload.service_name}
          </h4>
        </div>
        {payload.local_quote_amount !== null && (
          <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-white border border-[#E5E7EB] text-[#111111]">
            Local Quote: {formatINR(payload.local_quote_amount)}
          </span>
        )}
      </div>

      {/* Comparison Table */}
      <div className="rounded-xl bg-white border border-[#E5E7EB] overflow-hidden divide-y divide-[#E5E7EB]">
        <div className="grid grid-cols-3 bg-[#F5F5F7]/70 px-3 py-1.5 text-[10px] font-bold uppercase tracking-wide text-[#52525B]">
          <span>Dimension</span>
          <span className="text-[#4F46E5]">Urban Company</span>
          <span>Typical Local</span>
        </div>

        {payload.comparison_rows.map((row) => (
          <div
            key={row.dimension}
            className="grid grid-cols-3 gap-2 px-3 py-2 text-[11px] leading-snug"
          >
            <span className="font-semibold text-[#111111]">
              {row.dimension}
            </span>
            <span className="text-[#111111] font-medium">{row.uc_value}</span>
            <span className="text-[#52525B]">{row.local_value}</span>
          </div>
        ))}
      </div>

      <div className="rounded-xl bg-[#4F46E5]/8 border border-[#4F46E5]/20 p-2.5 flex items-start gap-2 text-[11px] text-[#111111]">
        <CheckCircle2 className="w-3.5 h-3.5 text-[#4F46E5] shrink-0 mt-0.5" />
        <span>{payload.factual_takeaway}</span>
      </div>
    </div>
  );
}
