/**
 * The customer's energy profile from their power bill, and what it does to the
 * savings and payback of the system they were quoted. The proposal itself is
 * never changed: the portals show these figures beside it.
 *
 * Both columns use the same savings model as the proposal (estimateSavings and
 * the 25-year series), the same system and the same price, so the only
 * difference is the bill.
 */
import { TARIFF_DEFAULTS, estimateSavings, type SavingsEstimate } from "@/lib/proposal/proposalPricing";
import { nominalNetSavings, paybackFromBenefits } from "@/lib/proposal/savingsProjection";
import type { BillFigures } from "@/lib/power-bills/client";

/** What the job was quoted on, from the backend (`system` on the bill response). */
export type QuotedSystem = {
  /** "quote" when priced from the customer's current quote, "design" from the saved design. */
  source: "quote" | "design";
  quoteNumber: number | null;
  arrayKw: number;
  batteryKwh: number;
  /** What the customer pays, $. */
  price: number | null;
  batteryMode: "self-consumption" | "export";
  batteryOnly: boolean;
  /** The design's assumptions before the bill. */
  assumed: { monthlyBill: number | null; gridRatePerKwh: number | null };
};

export type ProfileFigures = {
  dailyKwh: number;
  yearlyKwh: number;
  ratePerKwh: number;
  supplyPerDay: number | null;
  monthlyBill: number;
  yearlySavings: number;
  newMonthlyBill: number;
  paybackYears: number | null;
  net25: number | null;
  selfUsedPct: number;
};

function figures(e: SavingsEstimate, rate: number, supply: number | null, price: number | null, monthlyBill: number): ProfileFigures {
  return {
    dailyKwh: e.consumptionKwh / 365,
    yearlyKwh: e.consumptionKwh,
    ratePerKwh: rate,
    supplyPerDay: supply,
    monthlyBill,
    yearlySavings: e.yearlySavings,
    newMonthlyBill: e.newBill,
    paybackYears: paybackFromBenefits(price, e.benefits),
    net25: nominalNetSavings(e.benefits, price),
    selfUsedPct: e.consumptionKwh > 0 ? Math.min(100, ((e.selfUsedKwh + e.batteryKwh) / e.consumptionKwh) * 100) : 0,
  };
}

/** True when the bill holds enough to work out a profile: daily use and a usage rate. */
export function billHasProfile(bill: BillFigures | null | undefined): boolean {
  return !!bill && typeof bill.dailyKwh === "number" && bill.dailyKwh > 0 && typeof bill.peakRate === "number" && bill.peakRate > 0;
}

/**
 * Savings and payback on the customer's real use (from the bill) and on the
 * design's assumptions, for the same system and price. Null without a profile
 * or a system.
 */
export function energyProfile(bill: BillFigures, system: QuotedSystem): { bill: ProfileFigures; assumed: ProfileFigures | null } | null {
  if (!billHasProfile(bill) || !(system.arrayKw > 0 || system.batteryKwh > 0)) return null;
  const rate = (bill.peakRate as number) / 100;
  const supply = typeof bill.supplyCharge === "number" && bill.supplyCharge > 0 ? bill.supplyCharge / 100 : null;
  const yearlyKwh = (bill.dailyKwh as number) * 365;
  // The bill as it is today, from its total and days; otherwise use and supply at the bill's rates.
  const monthlyBill = bill.totalAmount && bill.billDays
    ? (bill.totalAmount / bill.billDays) * 30.42
    : (yearlyKwh * rate + (supply ?? 0) * 365) / 12;
  const common = { mode: system.batteryMode, batteryOnly: system.batteryOnly };
  const fromBill = estimateSavings(monthlyBill, system.arrayKw, system.batteryKwh, {
    ...common, usagePerKwh: rate, annualConsumptionKwh: yearlyKwh, ...(supply ? { supplyPerDay: supply } : {}),
  });
  const out = { bill: figures(fromBill, rate, supply, system.price, monthlyBill), assumed: null as ProfileFigures | null };
  const a = system.assumed;
  if (a.monthlyBill && a.monthlyBill > 0) {
    const aRate = a.gridRatePerKwh && a.gridRatePerKwh > 0 ? a.gridRatePerKwh : TARIFF_DEFAULTS.usagePerKwh;
    const est = estimateSavings(a.monthlyBill, system.arrayKw, system.batteryKwh, { ...common, usagePerKwh: aRate });
    out.assumed = figures(est, aRate, TARIFF_DEFAULTS.supplyPerDay, system.price, a.monthlyBill);
  }
  return out;
}
