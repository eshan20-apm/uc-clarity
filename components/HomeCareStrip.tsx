"use client";

import React, { useState } from "react";
import { Sparkles, CheckCircle2, ArrowRight } from "lucide-react";
import { useApp } from "@/components/AppContext";

export function HomeCareStrip() {
  const { bookings, openClarity } = useApp();
  const [previewActive, setPreviewActive] = useState(true);

  const completedBookings = bookings
    .filter((b) => b.status === "completed")
    .slice(0, 2);

  return (
    <section className="space-y-3">
      <div className="flex items-center justify-between gap-2">
        <div>
          <h2 className="text-sm font-bold text-[#111111]">
            My Home Care
          </h2>
          <p className="text-[11px] text-[#52525B]">
            Upkeep check-ins tailored to your recent visits
          </p>
        </div>

        <button
          type="button"
          onClick={() => setPreviewActive((prev) => !prev)}
          className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-medium border transition-colors cursor-pointer shrink-0 ${
            previewActive
              ? "bg-[#4F46E5]/10 text-[#4F46E5] border-[#4F46E5]/30"
              : "bg-[#F5F5F7] text-[#52525B] border-[#E5E7EB]"
          }`}
        >
          <Sparkles className="w-3 h-3" />
          <span>Demo: Preview 45-Day Check-In</span>
        </button>
      </div>

      {previewActive ? (
        <div className="space-y-2.5">
          {completedBookings.map((bk) => (
            <div
              key={bk.id}
              className="rounded-2xl bg-[#F5F5F7] border border-[#E5E7EB] p-3.5"
            >
              <div className="flex items-start justify-between gap-2">
                <div>
                  <span className="inline-block text-[10px] font-semibold uppercase tracking-wide text-[#0D9488] bg-[#0D9488]/10 px-2 py-0.5 rounded-full">
                    Completed {bk.completedDaysAgo} days ago
                  </span>
                  <h3 className="text-sm font-semibold text-[#111111] mt-1.5">
                    {bk.title}
                  </h3>
                  {bk.lastCheckinNote ? (
                    <p className="text-[11px] text-[#0D9488] mt-1 flex items-center gap-1 font-medium">
                      <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                      <span>{bk.lastCheckinNote}</span>
                    </p>
                  ) : (
                    <p className="text-[11px] text-[#52525B] mt-1">
                      {bk.category === "kitchen_bath_cleaning"
                        ? "Day-45 grease & chimney check — only book if buildup exists."
                        : "Day-60 cooling & filter check — includes free upkeep tip."}
                    </p>
                  )}
                </div>

                <button
                  type="button"
                  onClick={() =>
                    openClarity({
                      screen: "home",
                      category: bk.category,
                      bookingId: bk.id,
                      toolHint: "run_home_care_checkin",
                    })
                  }
                  className="shrink-0 inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-[#4F46E5] text-white text-[11px] font-semibold hover:bg-[#4338CA] transition cursor-pointer"
                >
                  <span>Check-In</span>
                  <ArrowRight className="w-3 h-3" />
                </button>
              </div>
            </div>
          ))}
        </div>
      ) : (
        <div className="rounded-2xl bg-[#F5F5F7] border border-[#E5E7EB] p-3.5 text-xs text-[#52525B]">
          Toggle <strong>Demo: Preview 45-Day Check-In</strong> above to test
          post-service upkeep cards on Home.
        </div>
      )}
    </section>
  );
}
