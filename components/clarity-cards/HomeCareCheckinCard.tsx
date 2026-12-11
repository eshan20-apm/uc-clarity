"use client";

import React from "react";
import { CheckCircle2, Sparkles, ArrowRight, Eye } from "lucide-react";
import { useRouter } from "next/navigation";
import { formatINR } from "@/lib/pricing";
import { useApp } from "@/components/AppContext";
import type { HomeCareCheckinPayload } from "@/lib/types";

export function HomeCareCheckinCard({
  payload,
  onConfirmPhotoIssue,
}: {
  payload: HomeCareCheckinPayload;
  onConfirmPhotoIssue: (confirmed: boolean) => void;
}) {
  const router = useRouter();
  const { closeClarity } = useApp();

  // Case 1: Photo uploaded -> Mandatory 1-tap human confirmation before recommending
  if (payload.requires_human_confirmation) {
    return (
      <div className="rounded-2xl bg-[#F5F5F7] border border-[#4F46E5]/30 p-3.5 space-y-3">
        <div className="flex items-center gap-1.5 text-xs font-bold text-[#4F46E5]">
          <Eye className="w-4 h-4" />
          <span>Quick Human Confirmation Required</span>
        </div>

        {payload.visual_observation && (
          <p className="text-xs text-[#111111] bg-white rounded-xl border border-[#E5E7EB] p-2.5">
            {payload.visual_observation}
          </p>
        )}

        <p className="text-xs font-semibold text-[#111111]">
          {payload.human_confirmation_prompt}
        </p>

        <div className="grid grid-cols-2 gap-2">
          <button
            type="button"
            onClick={() => onConfirmPhotoIssue(true)}
            className="py-2 px-3 rounded-xl bg-[#111111] text-white text-xs font-semibold hover:bg-[#27272A] cursor-pointer"
          >
            Yes, feels sticky / faulty
          </button>
          <button
            type="button"
            onClick={() => onConfirmPhotoIssue(false)}
            className="py-2 px-3 rounded-xl bg-white border border-[#E5E7EB] text-[#111111] text-xs font-semibold hover:bg-zinc-50 cursor-pointer"
          >
            No, just surface look
          </button>
        </div>
      </div>
    );
  }

  // Case 2: Healthy -> Non-Pushy Guardrail (NO booking CTA!)
  if (!payload.recommended_service) {
    return (
      <div className="rounded-2xl bg-[#0D9488]/10 border border-[#0D9488]/30 p-4 space-y-2.5">
        <div className="flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 text-[#0D9488]" />
          <span className="text-xs font-bold text-[#0D9488]">
            {payload.status_badge}
          </span>
        </div>

        {payload.free_upkeep_tip && (
          <div className="rounded-xl bg-white border border-[#0D9488]/20 p-3 text-xs text-[#111111] leading-relaxed">
            <span className="font-semibold block text-[11px] text-[#0D9488] mb-0.5">
              Free Home-Care Tip
            </span>
            {payload.free_upkeep_tip}
          </div>
        )}
      </div>
    );
  }

  // Case 3: Issue confirmed -> Smallest targeted package + 1-tap jump
  const svc = payload.recommended_service;
  return (
    <div className="rounded-2xl bg-[#F5F5F7] border border-[#E5E7EB] p-3.5 space-y-3">
      <div className="flex items-center gap-1.5 text-xs font-bold text-[#4F46E5]">
        <Sparkles className="w-4 h-4" />
        <span>Smallest Targeted Service</span>
      </div>

      <div className="rounded-xl bg-white border border-[#E5E7EB] p-3 space-y-1.5">
        <div className="flex items-center justify-between">
          <h4 className="text-sm font-bold text-[#111111]">{svc.name}</h4>
          <span className="text-xs font-bold text-[#111111]">
            {formatINR(svc.base_price)} + GST
          </span>
        </div>
        <p className="text-[11px] text-[#52525B]">
          All-in with 18% GST ({formatINR(svc.gst_amount)}):{" "}
          <strong className="text-[#111111]">
            {formatINR(svc.all_in_total)}
          </strong>
        </p>
      </div>

      <button
        type="button"
        onClick={() => {
          closeClarity();
          router.push(
            `/services?category=${payload.category}&highlight=${svc.service_id}`
          );
        }}
        className="w-full py-2.5 px-4 rounded-xl bg-[#4F46E5] text-white text-xs font-semibold flex items-center justify-center gap-1.5 hover:bg-[#4338CA] cursor-pointer"
      >
        <span>Open {svc.name}</span>
        <ArrowRight className="w-3.5 h-3.5" />
      </button>
    </div>
  );
}
