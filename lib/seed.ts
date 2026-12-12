import type { BookingRecord, City, ProfessionalOption } from "@/lib/types";

export const DEFAULT_CITY: City = "Bengaluru";

export const CITIES: City[] = ["Kolkata", "Bengaluru", "Gurugram"];

export const TIME_SLOTS: string[] = [
  "09:00 AM",
  "10:30 AM",
  "12:00 PM",
  "02:00 PM",
  "03:30 PM",
  "05:00 PM",
  "06:30 PM",
];

export const PROFESSIONAL_OPTIONS: ProfessionalOption[] = [
  {
    id: "best_available",
    name: "Best Available",
    isBestAvailable: true,
    rating: "4.85",
    experienceLabel: "Widest slot availability · Top-rated UC pro",
    categories: [
      "ac_appliance",
      "kitchen_bath_cleaning",
      "womens_salon_spa",
      "mens_salon_spa",
      "painting_waterproofing",
      "electrician_plumber_carpenter",
      "native_water_purifier",
      "native_smart_lock",
      "native_ac",
    ],
    unavailableSlotsByDayIndex: {
      0: ["09:00 AM"],
      1: [],
      2: [],
      3: [],
    },
  },
  {
    id: "pro_rajesh",
    name: "Rajesh K.",
    rating: "4.84",
    experienceLabel: "Split AC Foam-Jet · 60 days ago",
    categories: [
      "ac_appliance",
      "native_ac",
      "native_water_purifier",
      "electrician_plumber_carpenter",
    ],
    unavailableSlotsByDayIndex: {
      0: ["09:00 AM", "10:30 AM", "12:00 PM", "03:30 PM"],
      1: ["10:30 AM", "02:00 PM", "05:00 PM"],
      2: ["12:00 PM", "03:30 PM"],
      3: ["09:00 AM"],
    },
  },
  {
    id: "pro_arjun",
    name: "Arjun V.",
    rating: "4.88",
    experienceLabel: "Kitchen Deep Clean · 45 days ago",
    categories: [
      "kitchen_bath_cleaning",
      "painting_waterproofing",
      "electrician_plumber_carpenter",
      "native_smart_lock",
    ],
    unavailableSlotsByDayIndex: {
      0: ["09:00 AM", "12:00 PM", "02:00 PM", "05:00 PM", "06:30 PM"],
      1: ["09:00 AM", "03:30 PM"],
      2: ["10:30 AM", "02:00 PM"],
      3: ["12:00 PM"],
    },
  },
  {
    id: "pro_meera",
    name: "Meera N.",
    rating: "4.91",
    experienceLabel: "Salon & Home Care · 30 days ago",
    categories: ["womens_salon_spa", "mens_salon_spa", "kitchen_bath_cleaning"],
    unavailableSlotsByDayIndex: {
      0: ["10:30 AM", "12:00 PM", "02:00 PM", "03:30 PM"],
      1: ["12:00 PM", "05:00 PM"],
      2: ["09:00 AM", "06:30 PM"],
      3: ["02:00 PM"],
    },
  },
];

export const SEED_BOOKINGS: BookingRecord[] = [
  {
    id: "bk_active_ac_101",
    title: "Split AC Service & Repair",
    serviceId: "ac_foam_jet",
    category: "ac_appliance",
    status: "on_site",
    workStage: "inspecting",
    slotLabel: "Today, 11:30 AM",
    paymentMethod: "UPI (Simulated)",
    technicianName: "Rajesh K.",
    basePricePaid: 599,
    timeline: [
      {
        id: "ev_1",
        timeLabel: "11:25 AM",
        title: "Pro Rajesh K. checked in on-site",
        detail: "Verified waterproof AC jacket & jet-pump setup.",
        type: "info",
      },
      {
        id: "ev_2",
        timeLabel: "11:42 AM",
        title: "Inspection Alert: Extra work flagged",
        detail:
          "Technician flagged low cooling pressure and quoted ₹2,500 (within UC standard rate card) for AC Gas Refill.",
        type: "alert",
      },
    ],
    midJobAlert: {
      addonId: "ac_gas_refill",
      quotedAmount: 2500,
      status: "pending",
      detectedAt: "11:42 AM",
    },
  },
  {
    id: "bk_done_kitchen_45",
    title: "Complete Kitchen Deep Clean",
    serviceId: "kitchen_complete",
    category: "kitchen_bath_cleaning",
    status: "completed",
    workStage: "completed",
    technicianName: "Arjun V.",
    completedDaysAgo: 45,
    basePricePaid: 999,
  },
  {
    id: "bk_done_ac_60",
    title: "Split AC Foam-Jet Service",
    serviceId: "ac_foam_jet",
    category: "ac_appliance",
    status: "completed",
    workStage: "completed",
    technicianName: "Rajesh K.",
    completedDaysAgo: 60,
    basePricePaid: 599,
  },
];
