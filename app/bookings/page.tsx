"use client";

import React, { Suspense } from "react";
import { useSearchParams } from "next/navigation";
import { CheckCircle2, Sparkles, Clock } from "lucide-react";
import { formatINR } from "@/lib/pricing";
import { useApp } from "@/components/AppContext";
import { LiveWorkTracker } from "@/components/LiveWorkTracker";
import { ClarityFloatingPill } from "@/components/ClarityFloatingPill";

function BookingsContent() {
  const searchParams = useSearchParams();
  const trackId = searchParams.get("track");
  const { bookings, openClarity } = useApp();

  const activeBookings = bookings.filter((b) => b.status === "on_site");
  const completedBookings = bookings.filter((b) => b.status === "completed");

  return (
    <div className="px-4 py-5 space-y-6">
      <div>
        <h1 className="text-lg font-bold text-[#111111]">
          Bookings &amp; Live Tracker
        </h1>
        <p className="text-xs text-[#52525B]">
          Track active work in real time, verify unexpected extras, or run a
          5-second home-care check.
        </p>
      </div>

      {/* Active / Ongoing Bookings with Live Tracker */}
      <section className="space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="text-xs font-bold uppercase tracking-wider text-[#52525B]">
            Active Visits ({activeBookings.length})
          </h2>
        </div>

        <div className="space-y-4">
          {activeBookings.map((bk) => (
            <LiveWorkTracker
              key={bk.id}
              booking={bk}
              highlighted={trackId === bk.id}
            />
          ))}
        </div>
      </section>

      {/* Completed Bookings ("My Home Care") */}
      <section className="space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="text-xs font-bold uppercase tracking-wider text-[#52525B]">
            My Home Care (Completed)
          </h2>
          <span className="text-[11px] text-[#0D9488] font-medium">
            Days 45–60 Check-Ins
          </span>
        </div>

        <div className="space-y-3">
          {completedBookings.map((bk) => (
            <div
              key={bk.id}
              className="rounded-2xl bg-[#F5F5F7] border border-[#E5E7EB] p-4 space-y-3"
            >
              <div className="flex items-start justify-between gap-2">
                <div>
                  <span className="inline-flex items-center gap-1 text-[11px] font-medium text-[#52525B]">
                    <Clock className="w-3 h-3" />
                    {bk.completedDaysAgo === 0
                      ? "Completed today"
                      : `Completed ${bk.completedDaysAgo} days ago`}
                  </span>
                  <h3 className="text-sm font-bold text-[#111111] mt-1">
                    {bk.title}
                  </h3>
                  <p className="text-[11px] text-[#52525B] mt-0.5">
                    Paid {formatINR(bk.basePricePaid)} + GST
                  </p>
                </div>
              </div>

              {bk.lastCheckinNote && (
                <div className="rounded-xl bg-white border border-[#E5E7EB] p-2.5 text-[11px] text-[#0D9488] font-medium flex items-center gap-1.5">
                  <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                  <span>Last check-in: {bk.lastCheckinNote}</span>
                </div>
              )}

              <button
                type="button"
                onClick={() =>
                  openClarity({
                    screen: "bookings",
                    category: bk.category,
                    bookingId: bk.id,
                    toolHint: "run_home_care_checkin",
                  })
                }
                className="w-full py-2 px-3 rounded-xl bg-white border border-[#4F46E5]/30 text-[#4F46E5] text-xs font-semibold flex items-center justify-center gap-1.5 hover:bg-[#4F46E5]/5 transition cursor-pointer"
              >
                <Sparkles className="w-3.5 h-3.5" />
                <span>5-Second Health Check</span>
              </button>
            </div>
          ))}
        </div>
      </section>

      <ClarityFloatingPill
        screen="bookings"
        category="ac_appliance"
        toolHint="verify_onsite_quote"
      />
    </div>
  );
}

export default function BookingsPage() {
  return (
    <Suspense
      fallback={
        <div className="px-4 py-6 text-xs text-[#52525B]">
          Loading bookings...
        </div>
      }
    >
      <BookingsContent />
    </Suspense>
  );
}
