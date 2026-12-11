import type { CategoryId } from "@/lib/types";

export interface CategoryMeta {
  id: CategoryId;
  name: string;
  shortName: string;
  tagline: string;
  unitOptions: string[];
  symptomOptions: string[];
  defaultTargetedServiceId: string;
  defaultAddonId: string;
  photoConfirmPrompt: string;
}

export const CATEGORIES: CategoryMeta[] = [
  {
    id: "ac_appliance",
    name: "AC & Appliance Repair",
    shortName: "AC & Repair",
    tagline: "Foam-Jet · Cooling Check",
    unitOptions: ["Split AC (1.5 Ton)", "Window AC", "Inverter Split AC"],
    symptomOptions: ["Routine servicing", "Low cooling", "Water dripping"],
    defaultTargetedServiceId: "ac_cooling_check",
    defaultAddonId: "ac_gas_refill",
    photoConfirmPrompt:
      "I see the unit photo — is cooling weak or water dripping indoors right now?",
  },
  {
    id: "kitchen_bath_cleaning",
    name: "Kitchen & Bathroom Deep Cleaning",
    shortName: "Kitchen & Bath",
    tagline: "Kitchen · Chimney · Bath",
    unitOptions: ["Modular Kitchen", "2-Bathroom Home", "Chimney + 4-Burner Hob"],
    symptomOptions: ["Deep degreasing", "Light grease", "Hard-water stains"],
    defaultTargetedServiceId: "chimney_regular",
    defaultAddonId: "chimney_deep_degrease",
    photoConfirmPrompt:
      "I see light surface marks — is there sticky grease or hard-water buildup to the touch?",
  },
  {
    id: "womens_salon_spa",
    name: "Women's Salon & Spa",
    shortName: "Women's Salon",
    tagline: "Waxing · Facial · Spa",
    unitOptions: ["At-Home Comfort Setup", "Full Arms + Legs", "Stress-Relief Spa"],
    symptomOptions: ["Routine grooming", "Sensitive skin prep", "Deep relaxation"],
    defaultTargetedServiceId: "womens_glow_facial",
    defaultAddonId: "salon_serum_upgrade",
    photoConfirmPrompt:
      "I see the skin/hair photo — is there dryness or sensitivity you want to confirm before choosing a kit?",
  },
  {
    id: "mens_salon_spa",
    name: "Men's Salon & Spa",
    shortName: "Men's Salon",
    tagline: "Haircut · Beard · Massage",
    unitOptions: ["Haircut + Beard Zone", "Full Grooming", "Head & Shoulder Spa"],
    symptomOptions: ["Routine trim", "Sun tan / dullness", "Neck & back stiffness"],
    defaultTargetedServiceId: "mens_haircut_beard",
    defaultAddonId: "mens_detan_addon",
    photoConfirmPrompt:
      "I see the grooming photo — do you want a routine trim only or detan/scalp treatment too?",
  },
  {
    id: "painting_waterproofing",
    name: "Painting & Waterproofing",
    shortName: "Painting",
    tagline: "Wall Coat · Damp Proof",
    unitOptions: ["1 Bedroom (120 sq ft)", "Bathroom / Balcony Wall", "Living Room Wall"],
    symptomOptions: ["Fresh repaint", "Damp patches / peeling", "Hairline cracks"],
    defaultTargetedServiceId: "painting_damp_inspection",
    defaultAddonId: "waterproofing_polymer_coat",
    photoConfirmPrompt:
      "I see surface marks on the wall — does the plaster feel damp or chalky to the touch?",
  },
  {
    id: "electrician_plumber_carpenter",
    name: "Electrician, Plumber & Carpenter",
    shortName: "Handyman",
    tagline: "Switch · Tap · Hinge Fix",
    unitOptions: ["Electrical Point", "Bathroom / Sink Line", "Door / Wardrobe"],
    symptomOptions: ["Spark / tripping MCB", "Dripping tap / leak", "Loose hinge / lock"],
    defaultTargetedServiceId: "electrician_visit",
    defaultAddonId: "mcb_switch_module",
    photoConfirmPrompt:
      "I see the fixture photo — is it actively sparking, leaking water, or loose when moved?",
  },
  {
    id: "native_water_purifier",
    name: "Native Water Purifier",
    shortName: "Native RO",
    tagline: "RO Filter · TDS Check",
    unitOptions: ["Native M1 RO", "Native M2 Smart RO", "Under-Sink RO"],
    symptomOptions: ["Annual filter change", "Slow water flow", "High TDS alert"],
    defaultTargetedServiceId: "native_ro_service",
    defaultAddonId: "native_ro_membrane",
    photoConfirmPrompt:
      "I see the purifier indicator — is water taste off or flow noticeably slower at the tap?",
  },
  {
    id: "native_smart_lock",
    name: "Native Smart Lock",
    shortName: "Smart Lock",
    tagline: "Install · Calibration",
    unitOptions: ["Main Wooden Door", "Flush / Metal Door", "Native Lock Pro"],
    symptomOptions: ["New installation", "Latch misalignment", "Fingerprint / Wi-Fi sync"],
    defaultTargetedServiceId: "native_lock_check",
    defaultAddonId: "smart_lock_mortise_kit",
    photoConfirmPrompt:
      "I see the door frame photo — does the deadbolt rub against the strike plate when closing?",
  },
  {
    id: "native_ac",
    name: "Native AC",
    shortName: "Native AC",
    tagline: "Smart AC · App Care",
    unitOptions: ["Native Split AC 1.5T", "Native Inverter 1.0T", "Native Smart 2.0T"],
    symptomOptions: ["Seasonal smart service", "New AC installation", "App / airflow check"],
    defaultTargetedServiceId: "native_ac_foam_service",
    defaultAddonId: "native_ac_copper_kit",
    photoConfirmPrompt:
      "I see the Native AC display/unit — is cooling weak or showing a filter alert in the app?",
  },
];

export const CATEGORY_MAP: Record<CategoryId, CategoryMeta> = Object.fromEntries(
  CATEGORIES.map((c) => [c.id, c])
) as Record<CategoryId, CategoryMeta>;

export function getCategoryMeta(category: CategoryId): CategoryMeta {
  return CATEGORY_MAP[category] ?? CATEGORIES[0];
}
