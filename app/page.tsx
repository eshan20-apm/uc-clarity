"use client";

import React from "react";
import Link from "next/link";
import {
  Wind,
  UtensilsCrossed,
  Sparkles,
  Scissors,
  PaintRoller,
  Wrench,
  Droplets,
  Lock,
  Cpu,
  ShieldCheck,
} from "lucide-react";
import { CATEGORIES } from "@/lib/categories";
import { useApp } from "@/components/AppContext";
import { HomeCareStrip } from "@/components/HomeCareStrip";
import { ClarityFloatingPill } from "@/components/ClarityFloatingPill";
import type { CategoryId } from "@/lib/types";

const CATEGORY_ICONS: Record<CategoryId, React.ReactNode> = {
  ac_appliance: <Wind className="w-5 h-5" />,
  kitchen_bath_cleaning: <UtensilsCrossed className="w-5 h-5" />,
  womens_salon_spa: <Sparkles className="w-5 h-5" />,
  mens_salon_spa: <Scissors className="w-5 h-5" />,
  painting_waterproofing: <PaintRoller className="w-5 h-5" />,
  electrician_plumber_carpenter: <Wrench className="w-5 h-5" />,
  native_water_purifier: <Droplets className="w-5 h-5" />,
  native_smart_lock: <Lock className="w-5 h-5" />,
  native_ac: <Cpu className="w-5 h-5" />,
};

export default function HomePage() {
  const { city } = useApp();

  return (
    <div className="px-4 py-5 space-y-6">
      {/* Subtle Hero Header */}
      <section className="space-y-1.5">
        <p className="text-[11px] font-medium text-[#52525B] uppercase tracking-wider">
          Home Services in {city}
        </p>
        <h1 className="text-xl font-bold text-[#111111] tracking-tight">
          What does your home need today?
        </h1>
      </section>

      {/* All 9 Core + Native Categories */}
      <section className="space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="text-sm font-bold text-[#111111]">All Services</h2>
          <span className="text-[11px] text-[#52525B]">
            {CATEGORIES.length} categories
          </span>
        </div>

        <div className="grid grid-cols-3 gap-2.5">
          {CATEGORIES.map((cat) => {
            const isNative = cat.id.startsWith("native_");
            return (
              <Link
                key={cat.id}
                href={`/services?category=${cat.id}`}
                className="group rounded-2xl bg-[#F5F5F7] border border-[#E5E7EB] p-3 flex flex-col justify-between min-h-[112px] hover:border-[#111111]/40 transition relative"
              >
                {isNative && (
                  <span className="absolute top-2 right-2 text-[9px] font-bold uppercase tracking-wide px-1.5 py-0.5 rounded bg-[#111111] text-white">
                    Native
                  </span>
                )}
                <div className="w-9 h-9 rounded-xl bg-white border border-[#E5E7EB] flex items-center justify-center text-[#111111]">
                  {CATEGORY_ICONS[cat.id]}
                </div>
                <div className="mt-2.5">
                  <h3 className="text-[12px] font-semibold text-[#111111] leading-tight">
                    {cat.shortName}
                  </h3>
                  <p className="text-[10px] text-[#52525B] mt-0.5 leading-tight truncate">
                    {cat.tagline}
                  </p>
                </div>
              </Link>
            );
          })}
        </div>
      </section>

      {/* My Home Care / Rebook Strip (Replaces Generic Promo Banners) */}
      <HomeCareStrip />

      {/* Quiet Trust Strip */}
      <section className="rounded-2xl border border-[#E5E7EB] bg-white p-3.5 flex items-start gap-3">
        <ShieldCheck className="w-4 h-4 text-[#0D9488] shrink-0 mt-0.5" />
        <div className="text-[11px] text-[#52525B] leading-relaxed">
          <span className="font-semibold text-[#111111]">UC Clarity Promise:</span>{" "}
          Book directly with zero AI pop-ups. Tap <strong>UC Clarity</strong> anytime
          to verify a quote, simulate 18% GST, or run a 5-second health check.
        </div>
      </section>

      <ClarityFloatingPill
        screen="home"
        category="ac_appliance"
        toolHint="run_home_care_checkin"
      />
    </div>
  );
}
