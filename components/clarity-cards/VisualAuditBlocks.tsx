"use client";

import React, { useState } from "react";
import {
  Check,
  CheckCircle2,
  ClipboardCheck,
  Clock3,
  Gauge,
  ShieldCheck,
  XCircle,
} from "lucide-react";
import { calculatePriceBreakdown, formatINR } from "@/lib/pricing";

export function UrgencyMeter({
  level,
}: {
  level?: "do_now" | "verify_first" | "can_wait";
}) {
  const steps: Array<{
    key: "can_wait" | "verify_first" | "do_now";
    label: string;
    activeBar: string;
    activeText: string;
  }> = [
    {
      key: "can_wait",
      label: "Can Wait",
      activeBar: "bg-[#0D9488]",
      activeText: "text-[#0D9488] font-bold",
    },
    {
      key: "verify_first",
      label: "Verify First",
      activeBar: "bg-amber-500",
      activeText: "text-amber-800 font-bold",
    },
    {
      key: "do_now",
      label: "Do Now",
      activeBar: "bg-red-500",
      activeText: "text-red-700 font-bold",
    },
  ];

  const activeKey = level ?? "verify_first";

  return (
    <div className="rounded-xl bg-white border border-[#E5E7EB] p-2.5 space-y-1.5">
      <div className="flex items-center justify-between text-[10px]">
        <span className="font-bold uppercase tracking-wider text-[#52525B] inline-flex items-center gap-1">
          <Clock3 className="w-3 h-3 text-[#4F46E5]" />
          Urgency Meter
        </span>
        <span
          className={
            steps.find((s) => s.key === activeKey)?.activeText ??
            "text-[#111111]"
          }
        >
          {steps.find((s) => s.key === activeKey)?.label}
        </span>
      </div>

      <div className="grid grid-cols-3 gap-1.5">
        {steps.map((s) => {
          const isCurrent = s.key === activeKey;
          return (
            <div key={s.key} className="space-y-1">
              <div
                className={`h-2 rounded-full transition-all ${
                  isCurrent ? s.activeBar : "bg-[#E5E7EB]"
                }`}
              />
              <p
                className={`text-[9px] text-center ${
                  isCurrent ? s.activeText : "text-[#71717A]"
                }`}
              >
                {s.label}
              </p>
            </div>
          );
        })}
      </div>
    </div>
  );
}

export function PriceGaugeBar({
  cityLabel,
  localAvg,
  localMin,
  localMax,
  quotedAmount,
  minPrice,
  maxPrice,
  rateStatus,
  flagLabel,
}: {
  cityLabel: string;
  localAvg: number;
  localMin?: number;
  localMax?: number;
  quotedAmount: number;
  minPrice: number;
  maxPrice: number;
  standardPrice?: number;
  rateStatus: "within_range" | "above_range" | "below_range";
  flagLabel: string;
}) {
  const quotedBreak = calculatePriceBreakdown(quotedAmount);

  // Visual scale spanning from 0.7 * min to max(max * 1.45, localAvg * 1.1, quoted * 1.1)
  const scaleMin = Math.max(0, Math.round(minPrice * 0.7));
  const scaleMax = Math.max(
    Math.round(maxPrice * 1.45),
    Math.round(localAvg * 1.1),
    Math.round(quotedAmount * 1.1)
  );
  const span = Math.max(1, scaleMax - scaleMin);

  const toPct = (val: number) =>
    Math.min(95, Math.max(5, ((val - scaleMin) / span) * 100));

  const zoneLeftPct = toPct(minPrice);
  const zoneRightPct = toPct(maxPrice);
  const zoneWidthPct = Math.max(10, zoneRightPct - zoneLeftPct);
  const quotePct = toPct(quotedAmount);
  const localPct = toPct(localAvg);

  const isHigh = rateStatus === "above_range";

  return (
    <div className="rounded-xl bg-white border border-[#E5E7EB] p-3 space-y-3">
      {/* Side-by-side KPI Tiles: Local Area Avg vs UC Pro Quote */}
      <div className="grid grid-cols-2 gap-2">
        <div className="rounded-xl p-2.5 border bg-amber-50 border-amber-200">
          <span className="text-[10px] font-semibold text-amber-900 block">
            Local Vendor Avg ({cityLabel})
          </span>
          <span className="text-sm font-extrabold text-[#111111]">
            {formatINR(localAvg)}
          </span>
          <span className="text-[10px] text-[#52525B] block">
            {localMin && localMax
              ? `Area range ${formatINR(localMin)}–${formatINR(localMax)} · No warranty`
              : "Unstandardized cash quote"}
          </span>
        </div>

        <div
          className={`rounded-xl p-2.5 border ${
            isHigh
              ? "bg-amber-50/60 border-amber-300"
              : "bg-[#0D9488]/10 border-[#0D9488]/35"
          }`}
        >
          <span className="text-[10px] font-semibold text-[#0D9488] block">
            UC Pro Quoted
          </span>
          <span className="text-sm font-extrabold text-[#111111]">
            {formatINR(quotedBreak.base)}
          </span>
          <span className="text-[10px] text-[#52525B] block">
            {formatINR(quotedBreak.allIn)} incl. 18% GST · Std {formatINR(minPrice)}–{formatINR(maxPrice)}
          </span>
        </div>
      </div>

      {/* Visual Range Track */}
      <div className="space-y-1.5 pt-1">
        <div className="relative h-6 flex items-center">
          <div className="w-full h-2.5 rounded-full bg-[#F5F5F7] border border-[#E5E7EB] relative overflow-hidden">
            {/* Green UC Standard Fair Zone */}
            <div
              style={{ left: `${zoneLeftPct}%`, width: `${zoneWidthPct}%` }}
              className="absolute top-0 bottom-0 bg-[#0D9488]/45 rounded-full"
            />
          </div>

          {/* UC Pro Quote Pin */}
          <div
            style={{ left: `${quotePct}%` }}
            className="absolute -translate-x-1/2 flex flex-col items-center"
            title={`UC Pro Quoted: ${formatINR(quotedAmount)}`}
          >
            <span
              className={`w-4 h-4 rounded-full border-2 border-white shadow ${
                isHigh ? "bg-red-500" : "bg-[#0D9488]"
              }`}
            />
          </div>

          {/* Local Vendor Area Average Pin */}
          <div
            style={{ left: `${localPct}%` }}
            className="absolute -translate-x-1/2 flex flex-col items-center"
            title={`Local Vendor Avg (${cityLabel}): ${formatINR(localAvg)}`}
          >
            <span className="w-3.5 h-3.5 rounded-full border-2 border-white shadow bg-amber-500" />
          </div>
        </div>

        <div className="flex items-center justify-between text-[10px] text-[#52525B] gap-2">
          <span className="inline-flex items-center gap-1">
            <span className="w-2 h-2 rounded-full bg-[#0D9488]" />
            <span>UC Pro ({formatINR(quotedAmount)})</span>
          </span>
          <span className="inline-flex items-center gap-1">
            <span className="w-2 h-2 rounded-full bg-amber-500" />
            <span>Local Avg ({formatINR(localAvg)})</span>
          </span>
        </div>
      </div>

      <div
        className={`rounded-lg px-2.5 py-1.5 text-[10px] font-semibold flex items-center gap-1.5 ${
          isHigh
            ? "bg-amber-50 text-amber-900 border border-amber-200"
            : "bg-[#0D9488]/10 text-[#0D9488]"
        }`}
      >
        <Gauge className="w-3.5 h-3.5 shrink-0" />
        <span>{flagLabel}</span>
      </div>
    </div>
  );
}

export function InteractiveProofChecklist({
  steps,
}: {
  steps: string[];
}) {
  const [checked, setChecked] = useState<boolean[]>(() =>
    steps.map(() => false)
  );

  const doneCount = checked.filter(Boolean).length;

  return (
    <div className="rounded-xl bg-white border border-[#E5E7EB] p-3 space-y-2">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-1.5 text-[11px] font-bold text-[#111111]">
          <ClipboardCheck className="w-3.5 h-3.5 text-[#4F46E5]" />
          <span>2-Step Proof Checklist (Tap to Tick)</span>
        </div>
        <span
          className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${
            doneCount === steps.length
              ? "bg-[#0D9488]/15 text-[#0D9488]"
              : "bg-[#F5F5F7] text-[#52525B]"
          }`}
        >
          {doneCount}/{steps.length} Checked
        </span>
      </div>

      <div className="space-y-1.5">
        {steps.map((step, idx) => {
          const isTicked = Boolean(checked[idx]);
          return (
            <button
              key={idx}
              type="button"
              onClick={() =>
                setChecked((prev) => prev.map((v, i) => (i === idx ? !v : v)))
              }
              className={`w-full text-left rounded-xl border p-2.5 text-[11px] flex items-start gap-2.5 transition cursor-pointer ${
                isTicked
                  ? "bg-[#0D9488]/10 border-[#0D9488]/40 text-[#111111]"
                  : "bg-[#F5F5F7]/70 border-[#E5E7EB] text-[#111111] hover:border-[#4F46E5]/40"
              }`}
            >
              <span
                className={`w-5 h-5 rounded-md flex items-center justify-center shrink-0 mt-0.5 border ${
                  isTicked
                    ? "bg-[#0D9488] border-[#0D9488] text-white"
                    : "bg-white border-[#D4D4D8] text-[#52525B]"
                }`}
              >
                {isTicked ? (
                  <Check className="w-3 h-3" />
                ) : (
                  <span className="text-[10px] font-bold">{idx + 1}</span>
                )}
              </span>
              <span className={isTicked ? "line-through text-[#52525B]" : ""}>
                {step}
              </span>
            </button>
          );
        })}
      </div>
    </div>
  );
}

export function VisualVendorComparison({
  localRisk,
}: {
  localRisk: string;
}) {
  return (
    <div className="rounded-xl bg-white border border-[#E5E7EB] p-3 space-y-2">
      <div className="grid grid-cols-2 gap-2 text-[11px]">
        <div className="rounded-xl bg-[#4F46E5]/8 border border-[#4F46E5]/20 p-2.5 space-y-1.5">
          <div className="flex items-center gap-1 font-bold text-[#4F46E5] text-[10px] uppercase tracking-wide">
            <ShieldCheck className="w-3.5 h-3.5" />
            <span>Urban Company</span>
          </div>
          <ul className="space-y-1 text-[10px] text-[#111111]">
            <li className="flex items-center gap-1">
              <CheckCircle2 className="w-3 h-3 text-[#0D9488] shrink-0" />
              <span>Fixed rate-card cap</span>
            </li>
            <li className="flex items-center gap-1">
              <CheckCircle2 className="w-3 h-3 text-[#0D9488] shrink-0" />
              <span>Genuine parts + warranty</span>
            </li>
          </ul>
        </div>

        <div className="rounded-xl bg-[#F5F5F7] border border-[#E5E7EB] p-2.5 space-y-1.5">
          <div className="flex items-center gap-1 font-bold text-[#52525B] text-[10px] uppercase tracking-wide">
            <XCircle className="w-3.5 h-3.5 text-amber-600" />
            <span>Local Vendor</span>
          </div>
          <p className="text-[10px] text-[#52525B] leading-snug">{localRisk}</p>
        </div>
      </div>
    </div>
  );
}
