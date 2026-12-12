"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowLeft,
  CalendarClock,
  CheckCircle2,
  CreditCard,
  MapPin,
  Minus,
  Plus,
  ShieldCheck,
  Smartphone,
  Wallet,
} from "lucide-react";
import { calculateCartTotals, formatINR, getServiceById } from "@/lib/pricing";
import { useApp } from "@/components/AppContext";

const SLOTS = [
  "Today, 2:00 PM – 3:00 PM",
  "Today, 5:00 PM – 6:00 PM",
  "Tomorrow, 10:00 AM – 11:00 AM",
];

const PAYMENT_METHODS = [
  { id: "UPI (GPay / PhonePe)", label: "UPI (GPay / PhonePe)", icon: Smartphone },
  { id: "Credit / Debit Card", label: "Credit / Debit Card", icon: CreditCard },
  { id: "Pay After Service", label: "Pay After Service (Cash/UPI)", icon: Wallet },
];

export default function CheckoutPage() {
  const router = useRouter();
  const {
    hydrated,
    city,
    cart,
    selectedSlot,
    addToCart,
    decrementCart,
    createSimulatedBooking,
  } = useApp();

  const [paymentMethod, setPaymentMethod] = useState(PAYMENT_METHODS[0].id);

  const { itemCount, baseTotal, gstTotal, allInTotal } =
    calculateCartTotals(cart);

  const chosenSlotLabel = selectedSlot
    ? `${selectedSlot.dateLabel}, ${selectedSlot.timeLabel}`
    : SLOTS[0];
  const chosenProName = selectedSlot?.professionalName ?? "Best Available";

  function handleConfirmBooking() {
    const newId = createSimulatedBooking({
      slotLabel: chosenSlotLabel,
      paymentMethod,
      technicianName: chosenProName,
    });
    if (newId) {
      router.push(`/bookings?track=${newId}`);
    }
  }

  if (!hydrated) {
    return (
      <div className="px-4 py-6 text-xs text-[#52525B]">
        Loading checkout...
      </div>
    );
  }

  if (itemCount === 0) {
    return (
      <div className="px-4 py-8 space-y-4 text-center">
        <h1 className="text-base font-bold text-[#111111]">
          Your cart is empty
        </h1>
        <p className="text-xs text-[#52525B]">
          Add any service to review the 18% GST breakdown and simulated booking
          checkout.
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
    <div className="px-4 py-4 space-y-5 pb-10">
      {/* Header */}
      <div className="flex items-center gap-2.5">
        <Link
          href="/slots"
          aria-label="Back to Slot Selection"
          className="p-2 rounded-full bg-[#F5F5F7] border border-[#E5E7EB] text-[#111111] hover:bg-[#E5E7EB]/60"
        >
          <ArrowLeft className="w-4 h-4" />
        </Link>
        <div>
          <h1 className="text-base font-bold text-[#111111]">
            Checkout &amp; Payment
          </h1>
          <p className="text-[11px] text-[#52525B]">
            Simulated order &amp; live tracking preview
          </p>
        </div>
      </div>

      {/* Address & Slot */}
      <section className="rounded-2xl bg-[#F5F5F7] border border-[#E5E7EB] p-3.5 space-y-3">
        <div className="flex items-start gap-2">
          <MapPin className="w-4 h-4 text-[#111111] shrink-0 mt-0.5" />
          <div className="text-xs">
            <p className="font-semibold text-[#111111]">Home · {city}</p>
            <p className="text-[11px] text-[#52525B]">
              Settled Household Address (Prototype Demo)
            </p>
          </div>
        </div>

        <div className="pt-2 border-t border-[#E5E7EB] flex items-center justify-between gap-2">
          <div className="space-y-0.5">
            <div className="flex items-center gap-1.5 text-[11px] font-semibold text-[#111111]">
              <CalendarClock className="w-3.5 h-3.5 text-[#4F46E5]" />
              <span>{chosenSlotLabel}</span>
            </div>
            <p className="text-[11px] text-[#52525B]">
              Professional: <strong className="text-[#111111]">{chosenProName}</strong>
            </p>
          </div>
          <Link
            href="/slots"
            className="px-2.5 py-1 rounded-lg bg-white border border-[#E5E7EB] text-[11px] font-semibold text-[#4F46E5] hover:border-[#4F46E5]/50 shrink-0"
          >
            Change
          </Link>
        </div>
      </section>

      {/* Selected Services */}
      <section className="rounded-2xl bg-white border border-[#E5E7EB] p-4 space-y-3">
        <h2 className="text-xs font-bold uppercase tracking-wider text-[#52525B]">
          Selected Services ({itemCount})
        </h2>

        <div className="space-y-3 divide-y divide-[#F5F5F7]">
          {cart.map((item) => {
            const svc = getServiceById(item.serviceId);
            return (
              <div
                key={item.serviceId}
                className="pt-2 first:pt-0 flex items-center justify-between gap-2"
              >
                <div className="min-w-0">
                  <p className="text-xs font-semibold text-[#111111] truncate">
                    {svc.name}
                  </p>
                  <p className="text-[11px] text-[#52525B]">
                    {formatINR(svc.base_price)} × {item.quantity}
                  </p>
                </div>

                <div className="flex items-center gap-2.5 shrink-0">
                  <div className="inline-flex items-center rounded-lg border border-[#E5E7EB] bg-[#F5F5F7]">
                    <button
                      type="button"
                      aria-label={`Remove ${svc.name}`}
                      onClick={() => decrementCart(svc.id)}
                      className="px-2 py-1 text-[#111111] cursor-pointer"
                    >
                      <Minus className="w-3 h-3" />
                    </button>
                    <span className="px-2 text-xs font-semibold">
                      {item.quantity}
                    </span>
                    <button
                      type="button"
                      aria-label={`Add ${svc.name}`}
                      onClick={() => addToCart(svc.id)}
                      className="px-2 py-1 text-[#111111] cursor-pointer"
                    >
                      <Plus className="w-3 h-3" />
                    </button>
                  </div>
                  <span className="text-xs font-bold text-[#111111] w-14 text-right">
                    {formatINR(svc.base_price * item.quantity)}
                  </span>
                </div>
              </div>
            );
          })}
        </div>

        {/* Exact Deterministic 18% GST Breakdown */}
        <div className="pt-3 border-t border-[#E5E7EB] space-y-1.5 text-xs text-[#52525B]">
          <div className="flex justify-between">
            <span>Service Base Total</span>
            <span className="font-medium text-[#111111]">
              {formatINR(baseTotal)}
            </span>
          </div>
          <div className="flex justify-between">
            <span>Taxes &amp; Fee (18% GST)</span>
            <span className="font-medium text-[#111111]">
              {formatINR(gstTotal)}
            </span>
          </div>
          <div className="flex justify-between text-sm font-bold text-[#111111] pt-2 border-t border-dashed border-[#E5E7EB]">
            <span>All-In Payable Total</span>
            <span>{formatINR(allInTotal)}</span>
          </div>
        </div>
      </section>

      {/* Simulated Payment Methods */}
      <section className="rounded-2xl bg-white border border-[#E5E7EB] p-4 space-y-2.5">
        <h2 className="text-xs font-bold uppercase tracking-wider text-[#52525B]">
          Payment Method (Simulated)
        </h2>

        <div className="space-y-2">
          {PAYMENT_METHODS.map((pm) => {
            const Icon = pm.icon;
            const active = paymentMethod === pm.id;
            return (
              <button
                key={pm.id}
                type="button"
                onClick={() => setPaymentMethod(pm.id)}
                className={`w-full flex items-center justify-between px-3 py-2.5 rounded-xl border text-xs font-medium cursor-pointer transition ${
                  active
                    ? "border-[#111111] bg-[#F5F5F7] text-[#111111]"
                    : "border-[#E5E7EB] bg-white text-[#52525B]"
                }`}
              >
                <span className="flex items-center gap-2">
                  <Icon className="w-4 h-4 text-[#111111]" />
                  <span>{pm.label}</span>
                </span>
                <span
                  className={`w-4 h-4 rounded-full border flex items-center justify-center ${
                    active ? "border-[#111111] bg-[#111111]" : "border-[#D4D4D8]"
                  }`}
                >
                  {active && <span className="w-1.5 h-1.5 rounded-full bg-white" />}
                </span>
              </button>
            );
          })}
        </div>
      </section>

      {/* Prototype Guardrail Notice */}
      <div className="rounded-xl bg-[#F5F5F7] p-3 flex items-start gap-2.5 text-[11px] text-[#52525B]">
        <ShieldCheck className="w-4 h-4 text-[#0D9488] shrink-0 mt-0.5" />
        <span>
          Simulated checkout for prototype demo only — no real money is charged.
          Confirming creates a trackable live booking in <strong>Bookings</strong>.
        </span>
      </div>

      {/* Confirm CTA */}
      <button
        type="button"
        onClick={handleConfirmBooking}
        className="w-full py-3 px-4 rounded-2xl bg-[#111111] text-white text-sm font-bold flex items-center justify-center gap-2 hover:bg-[#27272A] active:scale-[0.99] transition cursor-pointer shadow-md"
      >
        <CheckCircle2 className="w-4 h-4" />
        <span>Pay {formatINR(allInTotal)} &amp; Track Booking</span>
      </button>
    </div>
  );
}
