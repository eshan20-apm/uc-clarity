"use client";

import React, { Suspense, useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import Link from "next/link";
import { CATEGORIES, CATEGORY_MAP, getCategoryMeta } from "@/lib/categories";
import { calculateCartTotals, getServicesByCategory } from "@/lib/pricing";
import { useApp } from "@/components/AppContext";
import { ServiceCard } from "@/components/ServiceCard";
import { CartBar } from "@/components/CartBar";
import { CheckoutPreviewModal } from "@/components/CheckoutPreviewModal";
import { ClarityFloatingPill } from "@/components/ClarityFloatingPill";
import type { CategoryId } from "@/lib/types";

function isCategoryId(val: string | null): val is CategoryId {
  return Boolean(val && val in CATEGORY_MAP);
}

function ServicesContent() {
  const searchParams = useSearchParams();
  const categoryParam = searchParams.get("category");
  const highlightParam = searchParams.get("highlight");

  const initialCat: CategoryId = isCategoryId(categoryParam)
    ? categoryParam
    : "ac_appliance";

  const [activeCategory, setActiveCategory] = useState<CategoryId>(initialCat);
  const [checkoutOpen, setCheckoutOpen] = useState(false);

  const { cart } = useApp();
  const { itemCount } = calculateCartTotals(cart);

  useEffect(() => {
    if (isCategoryId(categoryParam)) {
      setActiveCategory(categoryParam);
    }
  }, [categoryParam]);

  useEffect(() => {
    if (highlightParam) {
      const el = document.getElementById(`service-${highlightParam}`);
      if (el) {
        el.scrollIntoView({ behavior: "smooth", block: "center" });
      }
    }
  }, [highlightParam, activeCategory]);

  const activeMeta = getCategoryMeta(activeCategory);
  const services = getServicesByCategory(activeCategory);

  return (
    <div className="min-h-[calc(100vh-120px)] flex flex-col justify-between">
      <div className="px-4 py-4 space-y-4">
        {/* Top Back + Active Category Title */}
        <div className="flex items-center gap-2">
          <Link
            href="/"
            aria-label="Back to Home"
            className="p-2 rounded-full bg-[#F5F5F7] border border-[#E5E7EB] text-[#111111] hover:bg-[#E5E7EB]/60 shrink-0"
          >
            <ArrowLeft className="w-4 h-4" />
          </Link>
          <div className="min-w-0">
            <h1 className="text-base font-bold text-[#111111] truncate">
              {activeMeta.name}
            </h1>
            <p className="text-[11px] text-[#52525B]">
              Transparent rate cards · 18% GST shown in cart
            </p>
          </div>
        </div>

        {/* Scrollable Category Pills (All 9 Categories) */}
        <div className="flex gap-2 overflow-x-auto pb-1 -mx-4 px-4">
          {CATEGORIES.map((cat) => (
            <button
              key={cat.id}
              type="button"
              onClick={() => setActiveCategory(cat.id)}
              className={`px-3 py-1.5 rounded-full text-xs font-medium border transition cursor-pointer shrink-0 ${
                activeCategory === cat.id
                  ? "bg-[#111111] text-white border-[#111111]"
                  : "bg-[#F5F5F7] text-[#52525B] border-[#E5E7EB] hover:border-[#111111]/30"
              }`}
            >
              {cat.shortName}
            </button>
          ))}
        </div>

        {/* Service Cards */}
        <div className="space-y-3 pb-16">
          {services.map((svc) => (
            <ServiceCard
              key={svc.id}
              service={svc}
              highlighted={highlightParam === svc.id}
            />
          ))}
        </div>
      </div>

      {/* Floating Clarity Pill cleanly positioned ABOVE CartBar */}
      <ClarityFloatingPill
        screen="services"
        category={activeCategory}
        toolHint="simulate_all_in_bill"
        hasCartBar={itemCount > 0}
      />

      {/* Sticky Cart Bar */}
      <CartBar
        activeCategory={activeCategory}
        onOpenCheckout={() => setCheckoutOpen(true)}
      />

      <CheckoutPreviewModal
        open={checkoutOpen}
        onClose={() => setCheckoutOpen(false)}
      />
    </div>
  );
}

export default function ServicesPage() {
  return (
    <Suspense
      fallback={
        <div className="px-4 py-6 text-xs text-[#52525B]">
          Loading services...
        </div>
      }
    >
      <ServicesContent />
    </Suspense>
  );
}
