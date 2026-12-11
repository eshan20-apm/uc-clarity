"use client";

import React from "react";
import { Clock, Star, Plus, Minus, Sparkles } from "lucide-react";
import { formatINR } from "@/lib/pricing";
import { useApp } from "@/components/AppContext";
import type { ServiceItem } from "@/lib/types";

export function ServiceCard({
  service,
  highlighted = false,
}: {
  service: ServiceItem;
  highlighted?: boolean;
}) {
  const { cart, addToCart, decrementCart, openClarity } = useApp();
  const qty = cart.find((i) => i.serviceId === service.id)?.quantity ?? 0;

  return (
    <div
      id={`service-${service.id}`}
      className={`rounded-2xl bg-[#FFFFFF] border p-4 transition-all ${
        highlighted
          ? "border-[#4F46E5] ring-2 ring-[#4F46E5]/15"
          : "border-[#E5E7EB]"
      }`}
    >
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-1.5 text-[11px] text-[#52525B] mb-1">
            <span className="inline-flex items-center gap-0.5 font-semibold text-[#111111]">
              <Star className="w-3 h-3 fill-[#111111] text-[#111111]" />
              {service.rating}
            </span>
            <span>({service.reviews_label})</span>
          </div>

          <h3 className="text-[15px] font-semibold text-[#111111] leading-snug">
            {service.name}
          </h3>

          <div className="flex items-center gap-2.5 mt-1 text-xs text-[#52525B]">
            <span className="font-semibold text-[#111111] text-sm">
              Starts at {formatINR(service.base_price)}
            </span>
            <span className="inline-flex items-center gap-1">
              <Clock className="w-3 h-3" />
              {service.duration_mins} mins
            </span>
          </div>
        </div>

        {/* Zero-Friction Add / Quantity Stepper */}
        <div className="shrink-0 pt-1">
          {qty === 0 ? (
            <button
              type="button"
              onClick={() => addToCart(service.id)}
              className="px-4 py-1.5 rounded-lg bg-[#111111] text-white text-xs font-semibold hover:bg-[#27272A] active:scale-[0.98] transition cursor-pointer"
            >
              Add
            </button>
          ) : (
            <div className="inline-flex items-center rounded-lg border border-[#111111] bg-[#111111] text-white overflow-hidden">
              <button
                type="button"
                aria-label={`Remove one ${service.name}`}
                onClick={() => decrementCart(service.id)}
                className="px-2 py-1.5 hover:bg-[#27272A] cursor-pointer"
              >
                <Minus className="w-3.5 h-3.5" />
              </button>
              <span className="px-2.5 text-xs font-semibold">{qty}</span>
              <button
                type="button"
                aria-label={`Add one more ${service.name}`}
                onClick={() => addToCart(service.id)}
                className="px-2 py-1.5 hover:bg-[#27272A] cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
              </button>
            </div>
          )}
        </div>
      </div>

      {/* Inclusion Bullets */}
      <ul className="mt-3 pt-3 border-t border-[#F5F5F7] space-y-1">
        {service.inclusions.map((inc, idx) => (
          <li key={idx} className="text-xs text-[#52525B] flex items-start gap-2">
            <span className="mt-1.5 w-1 h-1 rounded-full bg-[#71717A] shrink-0" />
            <span>{inc}</span>
          </li>
        ))}
      </ul>

      {/* Quiet inline UC Clarity entry link */}
      <div className="mt-3 pt-2 flex items-center justify-between">
        <button
          type="button"
          onClick={() =>
            openClarity({
              screen: "services",
              category: service.category,
              serviceId: service.id,
              toolHint: "simulate_all_in_bill",
            })
          }
          className="inline-flex items-center gap-1 text-[11px] font-medium text-[#4F46E5] hover:text-[#4338CA] cursor-pointer"
        >
          <Sparkles className="w-3 h-3" />
          <span>Estimate real bill / Compare quote</span>
        </button>
      </div>
    </div>
  );
}
