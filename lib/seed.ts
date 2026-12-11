import type { BookingRecord, City } from "@/lib/types";

export const DEFAULT_CITY: City = "Bengaluru";

export const CITIES: City[] = ["Kolkata", "Bengaluru", "Gurugram"];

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
          "Technician flagged low cooling pressure and quoted ₹3,500 for AC Gas Refill.",
        type: "alert",
      },
    ],
    midJobAlert: {
      addonId: "ac_gas_refill",
      quotedAmount: 3500,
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
    completedDaysAgo: 60,
    basePricePaid: 599,
  },
];
