"use client";

import React, { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowLeft,
  Calendar,
  CheckCircle2,
  ChevronRight,
  Clock,
  Sparkles,
  Star,
  UserCheck,
} from "lucide-react";
import { calculateCartTotals, formatINR, getServiceById } from "@/lib/pricing";
import { PROFESSIONAL_OPTIONS, TIME_SLOTS } from "@/lib/seed";
import { useApp } from "@/components/AppContext";

interface DayOption {
  dayIndex: number;
  topLabel: string;
  dateLabel: string;
  fullLabel: string;
}

function buildUpcomingDays(): DayOption[] {
  const days: DayOption[] = [];
  const base = new Date();
  for (let i = 0; i < 4; i++) {
    const d = new Date(base);
    d.setDate(base.getDate() + i);
    const weekday =
      i === 0
        ? "Today"
        : i === 1
          ? "Tomorrow"
          : d.toLocaleDateString("en-IN", { weekday: "short" });
    const dateNum = d.toLocaleDateString("en-IN", {
      day: "numeric",
      month: "short",
    });
    days.push({
      dayIndex: i,
      topLabel: weekday,
      dateLabel: dateNum,
      fullLabel: i === 0 ? `Today (${dateNum})` : `${weekday}, ${dateNum}`,
    });
  }
  return days;
}

export default function SlotsPage() {
  const router = useRouter();
  const { hydrated, cart, selectedSlot, setSelectedSlot } = useApp();

  const days = useMemo(() => buildUpcomingDays(), []);
  const primaryCategory = cart[0]
    ? getServiceById(cart[0].serviceId).category
    : "ac_appliance";

  // Put "Best Available" first, then past pros matching this category, then remaining past pros
  const orderedPros = useMemo(() => {
    const best = PROFESSIONAL_OPTIONS.filter((p) => p.isBestAvailable);
    const matched = PROFESSIONAL_OPTIONS.filter(
      (p) => !p.isBestAvailable && p.categories.includes(primaryCategory)
    );
    const others = PROFESSIONAL_OPTIONS.filter(
      (p) => !p.isBestAvailable && !p.categories.includes(primaryCategory)
    );
    return [...best, ...matched, ...others];
  }, [primaryCategory]);

  const [selectedProId, setSelectedProId] = useState<string>(
    selectedSlot?.professionalId ?? "best_available"
  );
  const [selectedDayIndex, setSelectedDayIndex] = useState<number>(
    selectedSlot?.dayIndex ?? 0
  );
  const [selectedTime, setSelectedTime] = useState<string>(
    selectedSlot?.timeLabel ?? "10:30 AM"
  );

  const activePro =
    orderedPros.find((p) => p.id === selectedProId) ?? orderedPros[0];
  const unavailableSlots = useMemo(
    () => activePro.unavailableSlotsByDayIndex[selectedDayIndex] ?? [],
    [activePro, selectedDayIndex]
  );

  const openSlots = useMemo(
    () => TIME_SLOTS.filter((t) => !unavailableSlots.includes(t)),
    [unavailableSlots]
  );

  // If user switches to a pro/day where previously chosen slot is busy, snap to first open slot
  useEffect(() => {
    if (unavailableSlots.includes(selectedTime)) {
      setSelectedTime(openSlots[0] ?? "");
    }
  }, [unavailableSlots, selectedTime, openSlots]);

  const { itemCount, allInTotal } = calculateCartTotals(cart);

  function handleContinue() {
    if (!selectedTime) return;
    const dayObj = days[selectedDayIndex] ?? days[0];
    setSelectedSlot({
      dayIndex: selectedDayIndex,
      dateLabel: dayObj.fullLabel,
      timeLabel: selectedTime,
      professionalId: activePro.id,
      professionalName: activePro.name,
    });
    router.push("/checkout");
  }

  if (!hydrated) {
    return (
      <div className="px-4 py-6 text-xs text-[#52525B]">
        Loading available slots...
      </div>
    );
  }

  if (itemCount === 0) {
    return (
      <div className="px-4 py-8 space-y-4 text-center">
        <h1 className="text-base font-bold text-[#111111]">
          Add a service first
        </h1>
        <p className="text-xs text-[#52525B]">
          Select any service to choose your preferred professional and time
          slot.
        </p>
        <Link
          href="/services"
          className="inline-flex items-center justify-center px-4 py-2.5 rounded-xl bg-[#111111] text-white text-xs font-semibold"
        >
          Browse Services
        </Link>
      </div>
    );
  }

  return (
    <div className="px-4 py-4 space-y-5 pb-12">
      {/* Header */}
      <div className="flex items-center gap-2.5">
        <Link
          href="/services"
          aria-label="Back to Services"
          className="p-2 rounded-full bg-[#F5F5F7] border border-[#E5E7EB] text-[#111111] hover:bg-[#E5E7EB]/60"
        >
          <ArrowLeft className="w-4 h-4" />
        </Link>
        <div>
          <h1 className="text-base font-bold text-[#111111]">
            Choose Professional &amp; Slot
          </h1>
          <p className="text-[11px] text-[#52525B]">
            {itemCount} {itemCount === 1 ? "service" : "services"} ·{" "}
            {formatINR(allInTotal)} incl. GST
          </p>
        </div>
      </div>

      {/* 1. Select Professional (Top Section) */}
      <section className="space-y-2.5">
        <div className="flex items-center justify-between">
          <h2 className="text-xs font-bold uppercase tracking-wider text-[#52525B]">
            1. Select Professional
          </h2>
          <span className="text-[10px] text-[#0D9488] font-medium">
            Slots adapt to pro bandwidth
          </span>
        </div>

        <div className="space-y-2">
          {orderedPros.map((pro) => {
            const isSelected = pro.id === activePro.id;
            const proBusy =
              pro.unavailableSlotsByDayIndex[selectedDayIndex] ?? [];
            const proOpenCount = TIME_SLOTS.length - proBusy.length;

            return (
              <button
                key={pro.id}
                type="button"
                onClick={() => setSelectedProId(pro.id)}
                className={`w-full text-left rounded-2xl border p-3 transition cursor-pointer flex items-center justify-between gap-3 ${
                  isSelected
                    ? "bg-[#111111] text-white border-[#111111] shadow-sm"
                    : "bg-[#F5F5F7] text-[#111111] border-[#E5E7EB] hover:border-[#111111]/40"
                }`}
              >
                <div className="flex items-start gap-2.5 min-w-0">
                  <div
                    className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${
                      isSelected
                        ? "bg-white/15 text-white"
                        : "bg-white border border-[#E5E7EB] text-[#111111]"
                    }`}
                  >
                    {pro.isBestAvailable ? (
                      <Sparkles className="w-4 h-4" />
                    ) : (
                      <UserCheck className="w-4 h-4" />
                    )}
                  </div>
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5 flex-wrap">
                      <span className="text-xs font-bold">{pro.name}</span>
                      {!pro.isBestAvailable && (
                        <span
                          className={`text-[9px] font-semibold px-1.5 py-0.5 rounded-full ${
                            isSelected
                              ? "bg-teal-400/20 text-teal-200"
                              : "bg-[#0D9488]/10 text-[#0D9488]"
                          }`}
                        >
                          Past Pro
                        </span>
                      )}
                      <span
                        className={`inline-flex items-center gap-0.5 text-[10px] font-semibold ${
                          isSelected ? "text-zinc-200" : "text-[#52525B]"
                        }`}
                      >
                        <Star className="w-3 h-3 fill-current" />
                        {pro.rating}
                      </span>
                    </div>
                    <p
                      className={`text-[11px] mt-0.5 truncate ${
                        isSelected ? "text-zinc-300" : "text-[#52525B]"
                      }`}
                    >
                      {pro.experienceLabel}
                    </p>
                  </div>
                </div>

                <span
                  className={`shrink-0 text-[10px] font-semibold px-2 py-1 rounded-lg ${
                    isSelected
                      ? "bg-white/15 text-white"
                      : "bg-white border border-[#E5E7EB] text-[#111111]"
                  }`}
                >
                  {proOpenCount} open
                </span>
              </button>
            );
          })}
        </div>
      </section>

      {/* 2. Date Selector (Small Date Boxes) */}
      <section className="space-y-2.5">
        <div className="flex items-center gap-1.5">
          <Calendar className="w-3.5 h-3.5 text-[#4F46E5]" />
          <h2 className="text-xs font-bold uppercase tracking-wider text-[#52525B]">
            2. Select Date
          </h2>
        </div>

        <div className="grid grid-cols-4 gap-2">
          {days.map((d) => {
            const active = d.dayIndex === selectedDayIndex;
            return (
              <button
                key={d.dayIndex}
                type="button"
                onClick={() => setSelectedDayIndex(d.dayIndex)}
                className={`rounded-xl border py-2.5 px-1.5 text-center transition cursor-pointer ${
                  active
                    ? "bg-[#111111] text-white border-[#111111]"
                    : "bg-white text-[#111111] border-[#E5E7EB] hover:border-[#111111]/40"
                }`}
              >
                <span
                  className={`block text-[10px] font-medium ${
                    active ? "text-zinc-300" : "text-[#52525B]"
                  }`}
                >
                  {d.topLabel}
                </span>
                <span className="block text-xs font-bold mt-0.5">
                  {d.dateLabel}
                </span>
              </button>
            );
          })}
        </div>
      </section>

      {/* 3. Time Slots (Small Boxes Grid Adapting to Selected Pro) */}
      <section className="space-y-2.5">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-1.5">
            <Clock className="w-3.5 h-3.5 text-[#0D9488]" />
            <h2 className="text-xs font-bold uppercase tracking-wider text-[#52525B]">
              3. Available Time Slots
            </h2>
          </div>
          <span className="text-[11px] font-medium text-[#4F46E5]">
            {activePro.name}: {openSlots.length} left
          </span>
        </div>

        <div className="grid grid-cols-3 gap-2">
          {TIME_SLOTS.map((slot) => {
            const isBusy = unavailableSlots.includes(slot);
            const isChosen = !isBusy && selectedTime === slot;

            return (
              <button
                key={slot}
                type="button"
                disabled={isBusy}
                onClick={() => setSelectedTime(slot)}
                className={`rounded-xl border py-2.5 px-2 text-center transition ${
                  isBusy
                    ? "bg-[#F5F5F7] text-[#A1A1AA] border-[#E5E7EB] cursor-not-allowed"
                    : isChosen
                      ? "bg-[#111111] text-white border-[#111111] font-bold cursor-pointer shadow-sm"
                      : "bg-white text-[#111111] border-[#E5E7EB] hover:border-[#111111]/50 cursor-pointer"
                }`}
              >
                <span
                  className={`block text-xs ${
                    isBusy ? "line-through" : "font-semibold"
                  }`}
                >
                  {slot}
                </span>
                <span
                  className={`block text-[9px] mt-0.5 ${
                    isBusy
                      ? "text-[#A1A1AA]"
                      : isChosen
                        ? "text-teal-300"
                        : "text-[#0D9488]"
                  }`}
                >
                  {isBusy ? "Busy" : isChosen ? "Selected" : "Available"}
                </span>
              </button>
            );
          })}
        </div>
      </section>

      {/* Selected Summary & Continue CTA */}
      <div className="rounded-2xl bg-[#F5F5F7] border border-[#E5E7EB] p-3.5 space-y-3">
        <div className="flex items-center gap-2 text-xs text-[#111111]">
          <CheckCircle2 className="w-4 h-4 text-[#0D9488] shrink-0" />
          <span>
            <strong>{activePro.name}</strong> ·{" "}
            {days[selectedDayIndex]?.fullLabel} at{" "}
            <strong>{selectedTime || "No slot selected"}</strong>
          </span>
        </div>

        <button
          type="button"
          disabled={!selectedTime}
          onClick={handleContinue}
          className="w-full py-3 px-4 rounded-xl bg-[#111111] text-white text-sm font-bold flex items-center justify-center gap-1.5 hover:bg-[#27272A] disabled:opacity-40 cursor-pointer transition"
        >
          <span>Continue to Payment</span>
          <ChevronRight className="w-4 h-4" />
        </button>
      </div>
    </div>
  );
}
