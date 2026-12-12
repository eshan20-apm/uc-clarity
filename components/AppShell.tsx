"use client";

import React, { Suspense, useState } from "react";
import {
  MapPin,
  Sparkles,
  Activity,
  CalendarCheck2,
  Wallet,
  User,
  Cpu,
  Wrench,
  Droplets,
  ChevronDown,
  X,
} from "lucide-react";
import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";
import { CITIES } from "@/lib/seed";
import { useApp } from "@/components/AppContext";
import { AgentTraceDrawer } from "@/components/AgentTraceDrawer";
import { ClaritySheet } from "@/components/ClaritySheet";
import type { City } from "@/lib/types";

function BottomNavBar() {
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const activeCat = searchParams.get("category") ?? "";

  const isHome = pathname === "/";
  const isServices = pathname.startsWith("/services");
  const isBookings = pathname.startsWith("/bookings");

  const isBeauty =
    isServices &&
    (activeCat === "womens_salon_spa" || activeCat === "mens_salon_spa");
  const isNative = isServices && activeCat.startsWith("native_");
  const isCleaning = isServices && activeCat === "kitchen_bath_cleaning";
  const isRepairs =
    isServices &&
    (activeCat === "ac_appliance" ||
      activeCat === "painting_waterproofing" ||
      activeCat === "electrician_plumber_carpenter" ||
      !activeCat);

  const items = [
    {
      label: "UC",
      href: "/",
      active: isHome,
      icon: (active: boolean) => (
        <span
          className={`inline-flex items-center justify-center w-5 h-5 rounded-md text-[9px] font-extrabold tracking-tight border ${
            active
              ? "bg-[#111111] text-white border-[#111111]"
              : "bg-white text-[#52525B] border-[#D4D4D8]"
          }`}
        >
          UC
        </span>
      ),
    },
    {
      label: "Beauty",
      href: "/services?category=womens_salon_spa",
      active: isBeauty,
      icon: () => <Sparkles className="w-4 h-4" />,
    },
    {
      label: "Native",
      href: "/services?category=native_water_purifier",
      active: isNative,
      icon: () => <Cpu className="w-4 h-4" />,
    },
    {
      label: "Cleaning",
      href: "/services?category=kitchen_bath_cleaning",
      active: isCleaning,
      icon: () => <Droplets className="w-4 h-4" />,
    },
    {
      label: "Repairs",
      href: "/services?category=ac_appliance",
      active: isRepairs,
      icon: () => <Wrench className="w-4 h-4" />,
    },
    {
      label: "Bookings",
      href: "/bookings",
      active: isBookings,
      icon: () => <CalendarCheck2 className="w-4 h-4" />,
    },
  ];

  return (
    <nav
      aria-label="Primary Navigation"
      className="sticky bottom-0 z-30 bg-[#FFFFFF] border-t border-[#E5E7EB] px-1.5 py-1.5 grid grid-cols-6 items-center"
    >
      {items.map((item) => (
        <Link
          key={item.label}
          href={item.href}
          className={`flex flex-col items-center justify-center gap-0.5 py-1 rounded-lg transition-colors ${
            item.active
              ? "text-[#111111] font-bold"
              : "text-[#71717A] hover:text-[#111111] font-medium"
          }`}
        >
          {item.icon(item.active)}
          <span className="text-[10px] leading-tight">{item.label}</span>
        </Link>
      ))}
    </nav>
  );
}

export function AppShell({ children }: { children: React.ReactNode }) {
  const { city, setCity, traceOpen, setTraceOpen, lastTrace } = useApp();
  const [activePopover, setActivePopover] = useState<"wallet" | "profile" | null>(
    null
  );

  return (
    <div className="min-h-screen bg-[#FFFFFF] max-w-[430px] mx-auto shadow-xl relative flex flex-col border-x border-[#E5E7EB]">
      {/* Sticky Top Header */}
      <header className="sticky top-0 z-30 bg-[#FFFFFF]/95 backdrop-blur-sm border-b border-[#E5E7EB] px-4 py-2.5">
        <div className="flex items-center justify-between gap-2">
          {/* Left: Home Title + City Selector */}
          <div className="min-w-0">
            <Link
              href="/"
              className="text-base font-extrabold text-[#111111] tracking-tight block leading-none"
            >
              Home
            </Link>
            <div className="flex items-center gap-1 mt-1 text-xs text-[#52525B]">
              <MapPin className="w-3 h-3 text-[#111111] shrink-0" />
              <div className="relative inline-flex items-center">
                <select
                  aria-label="Select City"
                  value={city}
                  onChange={(e) => setCity(e.target.value as City)}
                  className="appearance-none bg-transparent font-medium text-[11px] text-[#52525B] focus:outline-none cursor-pointer pr-4"
                >
                  {CITIES.map((c) => (
                    <option key={c} value={c}>
                      {c}, India
                    </option>
                  ))}
                </select>
                <ChevronDown className="w-3 h-3 text-[#52525B] pointer-events-none absolute right-0" />
              </div>
            </div>
          </div>

          {/* Right: Trace Pill + Wallet (₹0) + Profile */}
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => setTraceOpen(!traceOpen)}
              aria-expanded={traceOpen}
              title="Toggle Agent Trace"
              className={`inline-flex items-center gap-1 px-2 py-1 rounded-full text-[10px] font-medium border transition-colors cursor-pointer ${
                traceOpen
                  ? "bg-[#4F46E5] text-white border-[#4F46E5]"
                  : "bg-[#F5F5F7] text-[#3F3F46] border-[#E5E7EB] hover:border-[#4F46E5]/50"
              }`}
            >
              <Activity className="w-3 h-3" />
              <span>Trace</span>
              {lastTrace && !traceOpen && (
                <span className="w-1.5 h-1.5 rounded-full bg-[#0D9488]" />
              )}
            </button>

            {/* Wallet Icon with ₹0 badge */}
            <button
              type="button"
              aria-label="UC Wallet Balance ₹0"
              onClick={() =>
                setActivePopover((p) => (p === "wallet" ? null : "wallet"))
              }
              className="relative w-9 h-9 rounded-full bg-[#F5F5F7] border border-[#E5E7EB] flex items-center justify-center text-[#4F46E5] hover:border-[#4F46E5]/40 cursor-pointer"
            >
              <Wallet className="w-4 h-4" />
              <span className="absolute -bottom-1 left-1/2 -translate-x-1/2 px-1.5 py-[1px] rounded-full bg-[#111111] text-white text-[9px] font-bold leading-none">
                ₹0
              </span>
            </button>

            {/* Profile Icon */}
            <button
              type="button"
              aria-label="Account Profile"
              onClick={() =>
                setActivePopover((p) => (p === "profile" ? null : "profile"))
              }
              className="w-9 h-9 rounded-full bg-[#F5F5F7] border border-[#E5E7EB] flex items-center justify-center text-[#111111] hover:border-[#111111]/40 cursor-pointer"
            >
              <User className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Wallet / Profile Popover */}
        {activePopover === "wallet" && (
          <div className="mt-2.5 rounded-2xl bg-[#F5F5F7] border border-[#E5E7EB] p-3 text-xs flex items-start justify-between gap-2">
            <div>
              <p className="font-bold text-[#111111]">UC Wallet · ₹0</p>
              <p className="text-[11px] text-[#52525B] mt-0.5">
                Standard pay-per-service mode (no promotional credits or hidden
                fees).
              </p>
            </div>
            <button
              type="button"
              aria-label="Close wallet info"
              onClick={() => setActivePopover(null)}
              className="p-1 rounded-full hover:bg-white cursor-pointer"
            >
              <X className="w-3.5 h-3.5 text-[#52525B]" />
            </button>
          </div>
        )}

        {activePopover === "profile" && (
          <div className="mt-2.5 rounded-2xl bg-[#F5F5F7] border border-[#E5E7EB] p-3 text-xs space-y-2">
            <div className="flex items-start justify-between gap-2">
              <div>
                <p className="font-bold text-[#111111]">Settled Household</p>
                <p className="text-[11px] text-[#52525B]">
                  Active City: {city} · Prototype Companion
                </p>
              </div>
              <button
                type="button"
                aria-label="Close profile info"
                onClick={() => setActivePopover(null)}
                className="p-1 rounded-full hover:bg-white cursor-pointer"
              >
                <X className="w-3.5 h-3.5 text-[#52525B]" />
              </button>
            </div>
            <div className="flex gap-2 pt-1">
              <Link
                href="/bookings"
                onClick={() => setActivePopover(null)}
                className="px-3 py-1.5 rounded-xl bg-white border border-[#E5E7EB] text-[11px] font-semibold text-[#111111]"
              >
                My Bookings
              </Link>
              <button
                type="button"
                onClick={() => {
                  setTraceOpen(!traceOpen);
                  setActivePopover(null);
                }}
                className="px-3 py-1.5 rounded-xl bg-white border border-[#E5E7EB] text-[11px] font-semibold text-[#4F46E5] cursor-pointer"
              >
                {traceOpen ? "Hide Agent Trace" : "Show Agent Trace"}
              </button>
            </div>
          </div>
        )}

        {/* Collapsible Agent Trace Drawer */}
        {traceOpen && <AgentTraceDrawer />}
      </header>

      {/* Main Scrollable Content */}
      <main className="flex-1 pb-24">{children}</main>

      {/* Contextual UC Clarity Overlay */}
      <ClaritySheet />

      {/* Sticky 6-Item Bottom Navigation Belt */}
      <Suspense
        fallback={
          <div className="sticky bottom-0 z-30 h-[52px] bg-white border-t border-[#E5E7EB]" />
        }
      >
        <BottomNavBar />
      </Suspense>
    </div>
  );
}
