"use client";

import React from "react";
import Link from "next/link";
import { ChevronRight, Sparkles } from "lucide-react";
import { calculateCartTotals, formatINR } from "@/lib/pricing";
import { useApp } from "@/components/AppContext";
import type { CategoryId } from "@/lib/types";

export function CartBar({
  activeCategory,
}: {
  activeCategory: CategoryId;
  onOpenCheckout?: () => void;
}) {
  const { cart, clearCart, openClarity } = useApp();
  const { itemCount, baseTotal, gstTotal, allInTotal } =
    calculateCartTotals(cart);

  if (itemCount === 0) return null;

  return (
    <div className="sticky bottom-[58px] z-20 px-3 pb-2 pointer-events-none">
      <div className="pointer-events-auto rounded-2xl bg-[#111111] text-white p-3.5 shadow-lg border border-white/10">
        <div className="flex items-center justify-between gap-2">
          <div>
            <div className="flex items-center gap-2">
              <span className="text-xs font-semibold bg-white/15 px-2 py-0.5 rounded-md">
                {itemCount} {itemCount === 1 ? "item" : "items"}
              </span>
              <span className="text-sm font-bold">{formatINR(allInTotal)}</span>
              <span className="text-[11px] text-zinc-300">all-in</span>
            </div>
            <p className="text-[11px] text-zinc-300 mt-1">
              Base {formatINR(baseTotal)} + 18% GST {formatINR(gstTotal)}
            </p>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={clearCart}
              className="text-[11px] text-zinc-300 hover:text-white underline underline-offset-2 cursor-pointer"
            >
              Clear
            </button>
            <Link
              href="/slots"
              className="inline-flex items-center gap-1 bg-white text-[#111111] px-3.5 py-2 rounded-xl text-xs font-bold hover:bg-zinc-100 active:scale-[0.98] transition"
            >
              <span>Select Slot</span>
              <ChevronRight className="w-3.5 h-3.5" />
            </Link>
          </div>
        </div>

        <div className="mt-2 pt-2 border-t border-white/10 flex items-center justify-between">
          <button
            type="button"
            onClick={() =>
              openClarity({
                screen: "services",
                category: activeCategory,
                serviceId: cart[0]?.serviceId,
                toolHint: "compare_local_quote",
              })
            }
            className="inline-flex items-center gap-1 text-[11px] font-medium text-teal-300 hover:text-teal-200 cursor-pointer"
          >
            <Sparkles className="w-3 h-3" />
            <span>Estimate real bill / Compare quote</span>
          </button>
          <span className="text-[10px] text-zinc-400">Zero hidden charges</span>
        </div>
      </div>
    </div>
  );
}
