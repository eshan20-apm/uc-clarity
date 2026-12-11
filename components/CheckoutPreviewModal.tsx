"use client";

import React from "react";
import { X, ShieldCheck, CheckCircle2 } from "lucide-react";
import {
  calculateCartTotals,
  formatINR,
  getServiceById,
} from "@/lib/pricing";
import { useApp } from "@/components/AppContext";

export function CheckoutPreviewModal({
  open,
  onClose,
}: {
  open: boolean;
  onClose: () => void;
}) {
  const { cart, city, clearCart } = useApp();
  if (!open) return null;

  const { baseTotal, gstTotal, allInTotal } = calculateCartTotals(cart);

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Simulated Checkout Summary"
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/50 p-0 sm:p-4"
    >
      <div className="w-full max-w-[430px] bg-white rounded-t-3xl sm:rounded-3xl p-5 shadow-2xl border border-[#E5E7EB]">
        <div className="flex items-center justify-between pb-3 border-b border-[#E5E7EB]">
          <div>
            <span className="text-[10px] uppercase tracking-wider font-semibold text-[#0D9488]">
              Simulated Order Preview
            </span>
            <h2 className="text-base font-bold text-[#111111]">
              Booking Summary ({city})
            </h2>
          </div>
          <button
            type="button"
            aria-label="Close summary"
            onClick={onClose}
            className="p-1.5 rounded-full bg-[#F5F5F7] text-[#111111] hover:bg-[#E5E7EB] cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="py-4 space-y-2.5">
          {cart.map((item) => {
            const svc = getServiceById(item.serviceId);
            return (
              <div
                key={item.serviceId}
                className="flex items-center justify-between text-sm"
              >
                <div className="text-[#111111]">
                  <span className="font-medium">{svc.name}</span>
                  <span className="text-xs text-[#52525B] ml-1.5">
                    × {item.quantity}
                  </span>
                </div>
                <span className="font-medium text-[#111111]">
                  {formatINR(svc.base_price * item.quantity)}
                </span>
              </div>
            );
          })}

          <div className="pt-3 border-t border-[#E5E7EB] space-y-1.5 text-xs text-[#52525B]">
            <div className="flex justify-between">
              <span>Service Base Total</span>
              <span>{formatINR(baseTotal)}</span>
            </div>
            <div className="flex justify-between">
              <span>Taxes &amp; Fee (18% GST)</span>
              <span>{formatINR(gstTotal)}</span>
            </div>
            <div className="flex justify-between text-sm font-bold text-[#111111] pt-1.5 border-t border-dashed border-[#E5E7EB]">
              <span>All-In Payable Total</span>
              <span>{formatINR(allInTotal)}</span>
            </div>
          </div>
        </div>

        <div className="rounded-xl bg-[#F5F5F7] p-3 flex items-start gap-2.5 text-xs text-[#52525B]">
          <ShieldCheck className="w-4 h-4 text-[#0D9488] shrink-0 mt-0.5" />
          <span>
            Prototype Notice: This is an informational order summary only. No real
            payment, slot lock, or account action is performed.
          </span>
        </div>

        <div className="mt-4 flex gap-2">
          <button
            type="button"
            onClick={onClose}
            className="flex-1 py-2.5 rounded-xl border border-[#E5E7EB] text-xs font-semibold text-[#111111] hover:bg-[#F5F5F7] cursor-pointer"
          >
            Keep Browsing
          </button>
          <button
            type="button"
            onClick={() => {
              clearCart();
              onClose();
            }}
            className="flex-1 py-2.5 rounded-xl bg-[#111111] text-white text-xs font-semibold inline-flex items-center justify-center gap-1.5 hover:bg-[#27272A] cursor-pointer"
          >
            <CheckCircle2 className="w-3.5 h-3.5" />
            <span>Done Preview</span>
          </button>
        </div>
      </div>
    </div>
  );
}
