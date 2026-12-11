"use client";

import React from "react";
import { MapPin, Sparkles, Activity, Home as HomeIcon, CalendarCheck2 } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { CITIES } from "@/lib/seed";
import { useApp } from "@/components/AppContext";
import { AgentTraceDrawer } from "@/components/AgentTraceDrawer";
import { ClaritySheet } from "@/components/ClaritySheet";
import type { City } from "@/lib/types";

export function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const { city, setCity, traceOpen, setTraceOpen, lastTrace } = useApp();

  const isBookings = pathname.startsWith("/bookings");
  const isHome = pathname === "/";

  return (
    <div className="min-h-screen bg-[#FFFFFF] max-w-[430px] mx-auto shadow-xl relative flex flex-col border-x border-[#E5E7EB]">
      {/* Sticky Top Header */}
      <header className="sticky top-0 z-30 bg-[#FFFFFF]/95 backdrop-blur-sm border-b border-[#E5E7EB] px-4 py-3">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            <Link href="/" className="flex items-center gap-1.5 shrink-0">
              <span className="inline-flex items-center justify-center w-7 h-7 rounded-lg bg-[#111111] text-white text-xs font-bold tracking-tight">
                UC
              </span>
            </Link>
            <div className="flex items-center gap-1 text-xs text-[#111111] bg-[#F5F5F7] border border-[#E5E7EB] rounded-full px-2.5 py-1">
              <MapPin className="w-3.5 h-3.5 text-[#111111] shrink-0" />
              <select
                aria-label="Select City"
                value={city}
                onChange={(e) => setCity(e.target.value as City)}
                className="bg-transparent font-medium text-xs text-[#111111] focus:outline-none cursor-pointer pr-1"
              >
                {CITIES.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <button
            type="button"
            onClick={() => setTraceOpen(!traceOpen)}
            aria-expanded={traceOpen}
            className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-medium border transition-colors cursor-pointer ${
              traceOpen
                ? "bg-[#4F46E5] text-white border-[#4F46E5]"
                : "bg-[#F5F5F7] text-[#3F3F46] border-[#E5E7EB] hover:border-[#4F46E5]/50"
            }`}
          >
            <Activity className="w-3 h-3" />
            <span>Agent Trace</span>
            {lastTrace && !traceOpen && (
              <span className="w-1.5 h-1.5 rounded-full bg-[#0D9488]" />
            )}
          </button>
        </div>

        {/* Collapsible Agent Trace Drawer */}
        {traceOpen && <AgentTraceDrawer />}
      </header>

      {/* Main Scrollable Content */}
      <main className="flex-1 pb-24">{children}</main>

      {/* Contextual UC Clarity Overlay */}
      <ClaritySheet />

      {/* Sticky Bottom Navigation Bar */}
      <nav
        aria-label="Primary Navigation"
        className="sticky bottom-0 z-30 bg-[#FFFFFF] border-t border-[#E5E7EB] px-6 py-2 flex items-center justify-around"
      >
        <Link
          href="/"
          className={`flex flex-col items-center gap-0.5 py-1 px-4 rounded-lg transition-colors ${
            isHome
              ? "text-[#111111] font-semibold"
              : "text-[#71717A] hover:text-[#111111]"
          }`}
        >
          <HomeIcon className="w-5 h-5" />
          <span className="text-[11px]">Home</span>
        </Link>

        <Link
          href="/services"
          className={`flex flex-col items-center gap-0.5 py-1 px-4 rounded-lg transition-colors ${
            pathname.startsWith("/services")
              ? "text-[#111111] font-semibold"
              : "text-[#71717A] hover:text-[#111111]"
          }`}
        >
          <Sparkles className="w-5 h-5" />
          <span className="text-[11px]">Services</span>
        </Link>

        <Link
          href="/bookings"
          className={`flex flex-col items-center gap-0.5 py-1 px-4 rounded-lg transition-colors ${
            isBookings
              ? "text-[#111111] font-semibold"
              : "text-[#71717A] hover:text-[#111111]"
          }`}
        >
          <CalendarCheck2 className="w-5 h-5" />
          <span className="text-[11px]">Bookings</span>
        </Link>
      </nav>
    </div>
  );
}
