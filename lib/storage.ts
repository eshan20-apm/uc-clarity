"use client";

import { DEFAULT_CITY, SEED_BOOKINGS } from "@/lib/seed";
import type {
  AgentTrace,
  BookingRecord,
  CartItem,
  City,
  SelectedBookingSlot,
} from "@/lib/types";

const STORAGE_KEYS = {
  CITY: "uc_clarity_city_v1",
  CART: "uc_clarity_cart_v1",
  BOOKINGS: "uc_clarity_bookings_v1",
  LAST_TRACE: "uc_clarity_last_trace_v1",
  SELECTED_SLOT: "uc_clarity_selected_slot_v1",
};

export function loadCity(): City {
  if (typeof window === "undefined") return DEFAULT_CITY;
  const raw = window.localStorage.getItem(STORAGE_KEYS.CITY);
  if (raw === "Kolkata" || raw === "Bengaluru" || raw === "Gurugram") {
    return raw;
  }
  return DEFAULT_CITY;
}

export function saveCity(city: City): void {
  if (typeof window === "undefined") return;
  window.localStorage.setItem(STORAGE_KEYS.CITY, city);
}

export function loadCart(): CartItem[] {
  if (typeof window === "undefined") return [];
  try {
    // Clean up any legacy persistent cart so fresh visits never show pre-added items
    window.localStorage.removeItem(STORAGE_KEYS.CART);
    const raw = window.sessionStorage.getItem(STORAGE_KEYS.CART);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function saveCart(cart: CartItem[]): void {
  if (typeof window === "undefined") return;
  if (cart.length === 0) {
    window.sessionStorage.removeItem(STORAGE_KEYS.CART);
    return;
  }
  window.sessionStorage.setItem(STORAGE_KEYS.CART, JSON.stringify(cart));
}

export function loadBookings(): BookingRecord[] {
  if (typeof window === "undefined") return SEED_BOOKINGS;
  try {
    const raw = window.localStorage.getItem(STORAGE_KEYS.BOOKINGS);
    if (!raw) return SEED_BOOKINGS;
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed) || parsed.length === 0) return SEED_BOOKINGS;

    // Migrate legacy seeded bk_active_ac_101 quote (3500 -> standard UC 2500)
    return parsed.map((bk: BookingRecord) => {
      if (
        bk.id === "bk_active_ac_101" &&
        bk.midJobAlert?.addonId === "ac_gas_refill" &&
        bk.midJobAlert?.quotedAmount === 3500
      ) {
        return {
          ...bk,
          midJobAlert: { ...bk.midJobAlert, quotedAmount: 2500 },
          timeline: (bk.timeline ?? []).map((ev) =>
            ev.id === "ev_2"
              ? {
                  ...ev,
                  detail:
                    "Technician flagged low cooling pressure and quoted ₹2,500 (within UC standard rate card) for AC Gas Refill.",
                }
              : ev
          ),
        };
      }
      return bk;
    });
  } catch {
    return SEED_BOOKINGS;
  }
}

export function saveBookings(bookings: BookingRecord[]): void {
  if (typeof window === "undefined") return;
  window.localStorage.setItem(STORAGE_KEYS.BOOKINGS, JSON.stringify(bookings));
}

export function loadLastTrace(): AgentTrace | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.localStorage.getItem(STORAGE_KEYS.LAST_TRACE);
    if (!raw) return null;
    return JSON.parse(raw) as AgentTrace;
  } catch {
    return null;
  }
}

export function saveLastTrace(trace: AgentTrace | null): void {
  if (typeof window === "undefined") return;
  if (!trace) {
    window.localStorage.removeItem(STORAGE_KEYS.LAST_TRACE);
    return;
  }
  window.localStorage.setItem(STORAGE_KEYS.LAST_TRACE, JSON.stringify(trace));
}

export function loadSelectedSlot(): SelectedBookingSlot | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.localStorage.getItem(STORAGE_KEYS.SELECTED_SLOT);
    if (!raw) return null;
    return JSON.parse(raw) as SelectedBookingSlot;
  } catch {
    return null;
  }
}

export function saveSelectedSlot(slot: SelectedBookingSlot | null): void {
  if (typeof window === "undefined") return;
  if (!slot) {
    window.localStorage.removeItem(STORAGE_KEYS.SELECTED_SLOT);
    return;
  }
  window.localStorage.setItem(STORAGE_KEYS.SELECTED_SLOT, JSON.stringify(slot));
}
