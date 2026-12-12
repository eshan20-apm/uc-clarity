import knowledgeBase from "@/data/knowledge_base.json";
import type { CategoryId, City, RateCardItem, ServiceItem } from "@/lib/types";

export const GST_RATE = knowledgeBase.metadata.gst_rate; // 0.18

const CITY_LOCAL_FACTORS: Record<City, number> = {
  Kolkata: 1.18,
  Gurugram: 1.28,
  Bengaluru: 1.35,
};

export function getLocalVendorAreaAverage(
  addonId: string,
  city: City
): {
  avgPrice: number;
  minEstimate: number;
  maxEstimate: number;
} {
  const rc = getRateCardById(addonId);
  const factor = CITY_LOCAL_FACTORS[city] ?? 1.3;
  // Deterministic city-area local vendor average rounded to nearest ₹50
  const baseRef = Math.max(rc.standard_price, rc.max_price);
  const avgPrice = Math.round((baseRef * factor) / 50) * 50;
  const minEstimate = Math.round((avgPrice * 0.9) / 50) * 50;
  const maxEstimate = Math.round((avgPrice * 1.1) / 50) * 50;
  return { avgPrice, minEstimate, maxEstimate };
}

export const SERVICES: ServiceItem[] = knowledgeBase.services as ServiceItem[];
export const RATE_CARDS: RateCardItem[] = knowledgeBase.rate_cards as RateCardItem[];
export const COMPETITOR_BASELINES = knowledgeBase.metadata
  .competitor_baseline_profiles as Record<
  CategoryId,
  {
    typical_equipment: string;
    typical_warranty: string;
    gst_and_billing: string;
    hidden_risk: string;
  }
>;

export function calculateGst(baseAmount: number): number {
  if (!Number.isFinite(baseAmount) || baseAmount <= 0) return 0;
  return Math.round(baseAmount * GST_RATE);
}

export function calculatePriceBreakdown(baseAmount: number): {
  base: number;
  gst: number;
  allIn: number;
} {
  const safeBase = Math.max(0, Math.round(baseAmount));
  const gst = calculateGst(safeBase);
  return {
    base: safeBase,
    gst,
    allIn: safeBase + gst,
  };
}

export function getServiceById(serviceId?: string): ServiceItem {
  const found = SERVICES.find((s) => s.id === serviceId);
  return found ?? SERVICES[0];
}

export function getServicesByCategory(category: CategoryId): ServiceItem[] {
  return SERVICES.filter((s) => s.category === category);
}

export function getRateCardById(addonId?: string): RateCardItem {
  const found = RATE_CARDS.find((r) => r.id === addonId);
  return found ?? RATE_CARDS[0];
}

export function calculateCartTotals(
  items: { serviceId: string; quantity: number }[]
): {
  itemCount: number;
  baseTotal: number;
  gstTotal: number;
  allInTotal: number;
} {
  let itemCount = 0;
  let baseTotal = 0;

  for (const item of items) {
    if (item.quantity <= 0) continue;
    const svc = SERVICES.find((s) => s.id === item.serviceId);
    if (!svc) continue;
    itemCount += item.quantity;
    baseTotal += svc.base_price * item.quantity;
  }

  const gstTotal = calculateGst(baseTotal);
  return {
    itemCount,
    baseTotal,
    gstTotal,
    allInTotal: baseTotal + gstTotal,
  };
}

export function evaluateRateCardQuote(
  addonId: string,
  quotedAmount: number
): {
  rateCard: RateCardItem;
  status: "within_range" | "above_range" | "below_range";
  flagLabel: string;
  minWithGst: number;
  maxWithGst: number;
} {
  const rateCard = getRateCardById(addonId);
  const minWithGst = calculatePriceBreakdown(rateCard.min_price).allIn;
  const maxWithGst = calculatePriceBreakdown(rateCard.max_price).allIn;

  // Compare against base rate-card range and GST-inclusive ceiling
  if (quotedAmount > maxWithGst) {
    return {
      rateCard,
      status: "above_range",
      flagLabel: `High vs. Standard Rate Card (₹${rateCard.min_price.toLocaleString("en-IN")}–₹${rateCard.max_price.toLocaleString("en-IN")} + GST)`,
      minWithGst,
      maxWithGst,
    };
  }
  if (quotedAmount > rateCard.max_price) {
    return {
      rateCard,
      status: "above_range",
      flagLabel: `Check if GST is included — base range is ₹${rateCard.min_price.toLocaleString("en-IN")}–₹${rateCard.max_price.toLocaleString("en-IN")}`,
      minWithGst,
      maxWithGst,
    };
  }
  if (quotedAmount < rateCard.min_price) {
    return {
      rateCard,
      status: "below_range",
      flagLabel: `Below full-refill rate card (verify partial vs. full scope)`,
      minWithGst,
      maxWithGst,
    };
  }

  return {
    rateCard,
    status: "within_range",
    flagLabel: `Within UC Standard Rate Card (₹${rateCard.min_price.toLocaleString("en-IN")}–₹${rateCard.max_price.toLocaleString("en-IN")} + GST)`,
    minWithGst,
    maxWithGst,
  };
}

export function formatINR(amount: number): string {
  return `₹${Math.round(amount).toLocaleString("en-IN")}`;
}
