"use client";

import React, { createContext, useContext, useEffect, useState } from "react";
import { getCategoryMeta } from "@/lib/categories";
import { calculateCartTotals, getRateCardById, getServiceById } from "@/lib/pricing";
import { DEFAULT_CITY, SEED_BOOKINGS } from "@/lib/seed";
import {
  loadBookings,
  loadCart,
  loadCity,
  loadLastTrace,
  loadSelectedSlot,
  saveBookings,
  saveCart,
  saveCity,
  saveLastTrace,
  saveSelectedSlot,
} from "@/lib/storage";
import type {
  AgentTrace,
  BookingRecord,
  CartItem,
  CategoryId,
  City,
  ScreenName,
  SelectedBookingSlot,
  ToolName,
  WorkTimelineEvent,
} from "@/lib/types";

export interface ClarityLaunchConfig {
  screen: ScreenName;
  category: CategoryId;
  toolHint?: ToolName;
  serviceId?: string;
  bookingId?: string;
  addonId?: string;
  quotedAmount?: number;
  prefillMessage?: string;
  autoTrigger?: boolean;
}

interface AppContextValue {
  hydrated: boolean;
  city: City;
  setCity: (city: City) => void;
  cart: CartItem[];
  addToCart: (serviceId: string) => void;
  decrementCart: (serviceId: string) => void;
  clearCart: () => void;
  selectedSlot: SelectedBookingSlot | null;
  setSelectedSlot: (slot: SelectedBookingSlot | null) => void;
  bookings: BookingRecord[];
  createSimulatedBooking: (params: {
    slotLabel: string;
    paymentMethod: string;
    technicianName?: string;
  }) => string | null;
  advanceBookingWorkStage: (bookingId: string) => void;
  resolveMidJobAlert: (
    bookingId: string,
    decision: "approved" | "declined"
  ) => void;
  recordCheckinResult: (
    bookingId: string,
    condition: string,
    note: string
  ) => void;
  traceOpen: boolean;
  setTraceOpen: (open: boolean) => void;
  lastTrace: AgentTrace | null;
  setLastTrace: (trace: AgentTrace) => void;
  clarityConfig: ClarityLaunchConfig | null;
  openClarity: (config: ClarityLaunchConfig) => void;
  closeClarity: () => void;
}

const AppContext = createContext<AppContextValue | null>(null);

function nowTimeLabel(): string {
  return new Date().toLocaleTimeString("en-IN", {
    hour: "2-digit",
    minute: "2-digit",
  });
}

function getAlertAddonForBooking(serviceId: string, category: CategoryId): {
  addonId: string;
  quotedAmount: number;
} {
  if (serviceId === "plumber_tap_leak") {
    const rc = getRateCardById("plumbing_pipeline_replacement");
    return { addonId: rc.id, quotedAmount: rc.standard_price };
  }
  if (category === "ac_appliance" || category === "native_ac") {
    const rc = getRateCardById("ac_gas_refill");
    return { addonId: rc.id, quotedAmount: rc.standard_price };
  }
  const addonId = getCategoryMeta(category).defaultAddonId;
  const rc = getRateCardById(addonId);
  return { addonId: rc.id, quotedAmount: rc.standard_price };
}

export function AppProvider({ children }: { children: React.ReactNode }) {
  const [hydrated, setHydrated] = useState(false);
  const [city, setCityState] = useState<City>(DEFAULT_CITY);
  const [cart, setCart] = useState<CartItem[]>([]);
  const [selectedSlot, setSelectedSlotState] =
    useState<SelectedBookingSlot | null>(null);
  const [bookings, setBookings] = useState<BookingRecord[]>(SEED_BOOKINGS);
  const [traceOpen, setTraceOpen] = useState(false); // off by default
  const [lastTrace, setLastTraceState] = useState<AgentTrace | null>(null);
  const [clarityConfig, setClarityConfig] =
    useState<ClarityLaunchConfig | null>(null);

  useEffect(() => {
    setCityState(loadCity());
    setCart(loadCart());
    setSelectedSlotState(loadSelectedSlot());
    setBookings(loadBookings());
    setLastTraceState(loadLastTrace());
    setHydrated(true);
  }, []);

  const setSelectedSlot = (slot: SelectedBookingSlot | null) => {
    setSelectedSlotState(slot);
    saveSelectedSlot(slot);
  };

  const setCity = (nextCity: City) => {
    setCityState(nextCity);
    saveCity(nextCity);
  };

  const addToCart = (serviceId: string) => {
    setCart((prev) => {
      const idx = prev.findIndex((i) => i.serviceId === serviceId);
      const next =
        idx >= 0
          ? prev.map((item, i) =>
              i === idx ? { ...item, quantity: item.quantity + 1 } : item
            )
          : [...prev, { serviceId, quantity: 1 }];
      saveCart(next);
      return next;
    });
  };

  const decrementCart = (serviceId: string) => {
    setCart((prev) => {
      const next = prev
        .map((item) =>
          item.serviceId === serviceId
            ? { ...item, quantity: item.quantity - 1 }
            : item
        )
        .filter((item) => item.quantity > 0);
      saveCart(next);
      return next;
    });
  };

  const clearCart = () => {
    setCart([]);
    saveCart([]);
  };

  const createSimulatedBooking = (params: {
    slotLabel: string;
    paymentMethod: string;
    technicianName?: string;
  }): string | null => {
    if (cart.length === 0) return null;
    const primarySvc = getServiceById(cart[0].serviceId);
    const { baseTotal, itemCount } = calculateCartTotals(cart);
    const title =
      itemCount > 1
        ? `${primarySvc.name} (+${itemCount - 1} more)`
        : primarySvc.name;
    const newId = `bk_${Date.now()}`;
    const timeStr = nowTimeLabel();
    const assignedPro =
      params.technicianName && params.technicianName !== "Best Available"
        ? params.technicianName
        : "Vikram S.";

    const newBooking: BookingRecord = {
      id: newId,
      title,
      serviceId: primarySvc.id,
      category: primarySvc.category,
      status: "on_site",
      workStage: "assigned",
      slotLabel: params.slotLabel,
      paymentMethod: params.paymentMethod,
      technicianName: assignedPro,
      basePricePaid: baseTotal,
      timeline: [
        {
          id: `ev_${Date.now()}_1`,
          timeLabel: timeStr,
          title: "Booking confirmed (Simulated)",
          detail: `${title} scheduled for ${params.slotLabel} via ${params.paymentMethod}.`,
          type: "info",
        },
        {
          id: `ev_${Date.now()}_2`,
          timeLabel: timeStr,
          title: `Pro ${assignedPro} assigned & en route`,
          detail:
            "Carrying UC rate-card tools & diagnostic kit. Live updates will appear here.",
          type: "info",
        },
      ],
      midJobAlert: null,
    };

    setBookings((prev) => {
      const next = [newBooking, ...prev];
      saveBookings(next);
      return next;
    });
    clearCart();
    setSelectedSlot(null);
    return newId;
  };

  const advanceBookingWorkStage = (bookingId: string) => {
    const timeStr = nowTimeLabel();
    setBookings((prev) => {
      const next = prev.map((bk) => {
        if (bk.id !== bookingId) return bk;
        const current = bk.workStage ?? "inspecting";
        const events = [...(bk.timeline ?? [])];

        if (current === "booked" || current === "assigned") {
          const alertSpec = getAlertAddonForBooking(bk.serviceId, bk.category);
          const rc = getRateCardById(alertSpec.addonId);
          const alertEvent: WorkTimelineEvent = {
            id: `ev_${Date.now()}`,
            timeLabel: timeStr,
            title: "On-site inspection update: Additional work flagged",
            detail: `${bk.technicianName ?? "Pro"} checked the setup and flagged ${rc.label} (quoted ₹${alertSpec.quotedAmount.toLocaleString("en-IN")}). Review urgency, rate card, and proof below.`,
            type: "alert",
          };
          return {
            ...bk,
            workStage: "inspecting" as const,
            timeline: [...events, alertEvent],
            midJobAlert: bk.midJobAlert ?? {
              addonId: alertSpec.addonId,
              quotedAmount: alertSpec.quotedAmount,
              status: "pending",
              detectedAt: timeStr,
            },
          };
        }

        if (current === "inspecting") {
          const progressEvent: WorkTimelineEvent = {
            id: `ev_${Date.now()}`,
            timeLabel: timeStr,
            title: "Core service work in progress",
            detail: "Technician is executing the main checklist and testing output quality.",
            type: "info",
          };
          return {
            ...bk,
            workStage: "in_progress" as const,
            timeline: [...events, progressEvent],
          };
        }

        if (current === "in_progress") {
          const doneEvent: WorkTimelineEvent = {
            id: `ev_${Date.now()}`,
            timeLabel: timeStr,
            title: "Service completed & quality checked",
            detail: "All post-service tests passed. Home-care check-in scheduled for Day 45.",
            type: "completed",
          };
          return {
            ...bk,
            status: "completed" as const,
            workStage: "completed" as const,
            completedDaysAgo: 0,
            timeline: [...events, doneEvent],
          };
        }

        return bk;
      });
      saveBookings(next);
      return next;
    });
  };

  const resolveMidJobAlert = (
    bookingId: string,
    decision: "approved" | "declined"
  ) => {
    const timeStr = nowTimeLabel();
    setBookings((prev) => {
      const next = prev.map((bk) => {
        if (bk.id !== bookingId || !bk.midJobAlert) return bk;
        const rc = getRateCardById(bk.midJobAlert.addonId);
        const approvedAmount =
          decision === "approved"
            ? Math.min(bk.midJobAlert.quotedAmount, rc.standard_price)
            : 0;

        const event: WorkTimelineEvent =
          decision === "approved"
            ? {
                id: `ev_${Date.now()}`,
                timeLabel: timeStr,
                title: `Approved at UC rate card: ${rc.label}`,
                detail: `Customer verified proof and approved ₹${approvedAmount.toLocaleString("en-IN")} + 18% GST.`,
                type: "approved",
              }
            : {
                id: `ev_${Date.now()}`,
                timeLabel: timeStr,
                title: `Declined extra work: ${rc.label}`,
                detail: "Continuing with base booked service only (zero extra charge).",
                type: "declined",
              };

        return {
          ...bk,
          workStage: "in_progress" as const,
          basePricePaid: bk.basePricePaid + approvedAmount,
          midJobAlert: { ...bk.midJobAlert, status: decision },
          timeline: [...(bk.timeline ?? []), event],
        };
      });
      saveBookings(next);
      return next;
    });
  };

  const recordCheckinResult = (
    bookingId: string,
    condition: string,
    note: string
  ) => {
    setBookings((prev) => {
      const next = prev.map((bk) =>
        bk.id === bookingId
          ? {
              ...bk,
              lastCheckinCondition: condition,
              lastCheckinNote: note,
            }
          : bk
      );
      saveBookings(next);
      return next;
    });
  };

  const setLastTrace = (trace: AgentTrace) => {
    setLastTraceState(trace);
    saveLastTrace(trace);
  };

  const openClarity = (config: ClarityLaunchConfig) => {
    setClarityConfig(config);
  };

  const closeClarity = () => {
    setClarityConfig(null);
  };

  return (
    <AppContext.Provider
      value={{
        hydrated,
        city,
        setCity,
        cart,
        addToCart,
        decrementCart,
        clearCart,
        selectedSlot,
        setSelectedSlot,
        bookings,
        createSimulatedBooking,
        advanceBookingWorkStage,
        resolveMidJobAlert,
        recordCheckinResult,
        traceOpen,
        setTraceOpen,
        lastTrace,
        setLastTrace,
        clarityConfig,
        openClarity,
        closeClarity,
      }}
    >
      {children}
    </AppContext.Provider>
  );
}

export function useApp(): AppContextValue {
  const ctx = useContext(AppContext);
  if (!ctx) {
    throw new Error("useApp must be used inside AppProvider");
  }
  return ctx;
}
