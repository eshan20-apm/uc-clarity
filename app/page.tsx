"use client";

import React, { useMemo, useState } from "react";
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
  Search,
  X,
  ChevronRight,
} from "lucide-react";
import { CATEGORIES, getCategoryMeta } from "@/lib/categories";
import { SERVICES, formatINR } from "@/lib/pricing";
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
  const [searchQuery, setSearchQuery] = useState("");

  const trimmedQuery = searchQuery.trim().toLowerCase();

  const matchingServices = useMemo(() => {
    if (!trimmedQuery) return [];
    return SERVICES.filter(
      (s) =>
        s.name.toLowerCase().includes(trimmedQuery) ||
        s.short_name.toLowerCase().includes(trimmedQuery) ||
        getCategoryMeta(s.category).name.toLowerCase().includes(trimmedQuery) ||
        s.inclusions.some((inc) => inc.toLowerCase().includes(trimmedQuery))
    ).slice(0, 6);
  }, [trimmedQuery]);

  return (
    <div className="px-4 py-4 space-y-5">
      {/* Live Service Search Bar */}
      <section className="relative">
        <div className="flex items-center gap-2 rounded-2xl bg-[#FFFFFF] border border-[#E5E7EB] px-3.5 py-2.5 shadow-xs focus-within:border-[#111111]">
          <Search className="w-4 h-4 text-[#52525B] shrink-0" />
          <input
            type="search"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search for a service (e.g. AC, waxing, plumber, Native)"
            aria-label="Search for a service"
            className="flex-1 bg-transparent text-xs text-[#111111] placeholder:text-[#71717A] focus:outline-none"
          />
          {searchQuery && (
            <button
              type="button"
              aria-label="Clear search"
              onClick={() => setSearchQuery("")}
              className="p-0.5 rounded-full text-[#52525B] hover:bg-[#F5F5F7] cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          )}
        </div>

        {/* Instant Search Results Dropdown */}
        {trimmedQuery && (
          <div className="mt-2 rounded-2xl bg-white border border-[#E5E7EB] shadow-lg overflow-hidden divide-y divide-[#F5F5F7]">
            {matchingServices.length > 0 ? (
              matchingServices.map((svc) => (
                <Link
                  key={svc.id}
                  href={`/services?category=${svc.category}&highlight=${svc.id}`}
                  onClick={() => setSearchQuery("")}
                  className="flex items-center justify-between gap-3 px-3.5 py-2.5 hover:bg-[#F5F5F7] transition"
                >
                  <div className="min-w-0">
                    <p className="text-xs font-semibold text-[#111111] truncate">
                      {svc.name}
                    </p>
                    <p className="text-[10px] text-[#52525B] truncate">
                      {getCategoryMeta(svc.category).shortName} ·{" "}
                      {svc.duration_mins} mins
                    </p>
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0">
                    <span className="text-xs font-bold text-[#111111]">
                      {formatINR(svc.base_price)}
                    </span>
                    <ChevronRight className="w-3.5 h-3.5 text-[#71717A]" />
                  </div>
                </Link>
              ))
            ) : (
              <div className="px-3.5 py-3 text-xs text-[#52525B]">
                No exact match for &ldquo;{searchQuery}&rdquo;. Try AC, Kitchen,
                Salon, Plumbing, or Native.
              </div>
            )}
          </div>
        )}
      </section>

      {/* My Home Care / Rebook Strip at the Top (Max 2 Past Services) */}
      <HomeCareStrip />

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
