/**
 * Prices a Designs-page proposal with the EasyLink pricing engine v2, which
 * runs in the backend (POST /api/pricing/proposal → /pricing/proposal) so the
 * trade price book never reaches the browser.
 *
 * The backend applies EasyLink's rules: supplier trade costs + margin + GST,
 * EasyLink installation rates, inverter sizing at 200% DC:AC with a hybrid
 * inverter or battery (133% string only), 10 kW per phase, built-in-inverter
 * battery packages, matching inverter brands, and solar + tiered battery STCs.
 *
 * Savings (`estimateSavings`) are the energy step's hourly simulation:
 * the same yield, the import rate typed on that step, and the same
 * self-consumption or export-optimized prices.
 *
 * Tariff defaults (NSW, Ausgrid area) — change in TARIFF_DEFAULTS:
 *  - the energy step's retail rate (about 37 c/kWh) and $1.10 a day supply;
 *  - IPART all-day solar feed-in benchmark: 3.4–6.5 c/kWh (5 c used).
 */
import {
  FIT_RATE_PER_KWH,
  GRID_RATE_PER_KWH,
  DAILY_SUPPLY_CHARGE,
  SOLAR_YIELD_KWH_PER_KW_YEAR,
  operatingBenefitAud,
  simulateYear,
  type BatteryMode,
} from "@/lib/designs/energySimulation";
import { PRICE_RISE_A_YEAR, PROJECTION_YEARS } from "@/lib/proposal/savingsProjection";
import { existingSystemKw, isBatteryOnly, type DesignExistingSystem, type DesignProposalState } from "@/lib/store/designProposalSlice";

export const TARIFF_DEFAULTS = {
  /** Usage price, $/kWh. Same default the energy step shows. */
  usagePerKwh: GRID_RATE_PER_KWH,
  /** Supply charge, $/day. */
  supplyPerDay: DAILY_SUPPLY_CHARGE,
  /** Feed-in tariff, $/kWh. Export-optimized mode uses the simulation's hourly prices instead. */
  feedInPerKwh: FIT_RATE_PER_KWH,
  /** CER zone for Sydney. Kept for STC pricing; generation uses the energy-step yield. */
  zone: 3,
};

export type SavingsOptions = {
  /** Import rate typed on the energy step, $/kWh. */
  usagePerKwh?: number;
  /** self-consumption, or the export-optimized hourly prices. */
  mode?: BatteryMode;
  /**
   * The panels are already on the roof. Savings are only what the new
   * battery changes: less import, less export. The existing array is not
   * credited again.
   */
  batteryOnly?: boolean;
  /**
   * Yearly use read off the customer's power bill (kWh). When set it is used
   * as is, instead of being worked back from the dollar bill.
   */
  annualConsumptionKwh?: number;
  /** Supply charge from the bill, $/day. */
  supplyPerDay?: number;
};

/** Products picked on the equipment step (catalogue product ids). */
export type ChosenProducts = {
  panelId?: string;
  inverterId?: string;
  batteries?: { id: string; qty: number }[];
};

/** Solar already on the roof as the pricing engine takes it (battery-only designs). */
export type EngineExistingSystem = {
  batteryOnly: true;
  pvKw: number;
  inverterKw: number;
  inverterType: DesignExistingSystem["inverterType"];
  inverterModel?: string;
};

/** The design's existing solar for the engine, when it keeps it and only adds a battery. */
export function engineExistingSystem(x: DesignExistingSystem | null | undefined): EngineExistingSystem | undefined {
  if (!isBatteryOnly(x)) return undefined;
  const model = [x.inverterBrand, x.inverterModel].map((t) => (t ?? "").trim()).filter(Boolean).join(" ");
  return {
    batteryOnly: true,
    pvKw: +existingSystemKw(x).toFixed(3),
    inverterKw: Math.max(0, x.inverterKwAc || 0),
    inverterType: x.inverterType,
    ...(model ? { inverterModel: model } : {}),
  };
}

export type ProposalPricingRequest = {
  panelCount: number;
  /** Solar already on the roof; the engine then prices a battery only (no panels). */
  existingSystem?: EngineExistingSystem;
  /** The customer's own products; the engine picks only what isn't here. */
  products?: ChosenProducts;
  /** The home's supply when the customer said (Energy step). */
  phase?: 1 | 3;
  panelTierId?: string;
  /** Usable kWh, or 0 for no battery. */
  batteryKwh?: number;
  installDate?: string;
  zone?: number;
  tiers?: string[];
  batteryOptionsKwh?: number[];
};

/** Customer prices only — the backend never returns costs or suppliers. */
export type ProposalQuote = {
  items: { item: string; qty: number }[];
  itemTotal: number;
  installTotal: number;
  priceBeforeStcs: number;
  stcCount: number;
  stcValue: number;
  stcLines: { label: string; count: number; value: number }[];
  net: number;
  arrayKw: number;
  phase: 1 | 3;
  panel: { model: string; w: number } | null;
  inverter: { model: string; kw: number; phase: 1 | 3 } | null;
  battery: { model: string; kwh: number; inverterBuiltIn: boolean } | null;
  blocks: string[];
  notes: string[];
  /** Battery priced by estimate (no single product that size in the price list). */
  estimated?: boolean;
};

export type ProposalPricingResponse = {
  selected: ProposalQuote;
  /** Which picked products were priced as picked (unmatched: not in the price list). */
  chosen?: { panel: boolean; inverter: boolean; battery: boolean; batteryKwh: number | null; unmatched: string[] } | null;
  /** Net price for each panel tier, same battery. */
  tierTotals: Record<string, number>;
  /** The panel behind each tier. */
  tierInfo: Record<string, { model: string; w: number }>;
  /**
   * Net price for each battery option (keyed by kWh), same tier: a product in
   * the price list where one fits, else an estimate from the nearest range.
   */
  batteryTotals: Record<string, number>;
  /** The product behind each battery option, and whether its price is an estimate. */
  batteryInfo?: Record<string, { model: string; kwh: number; estimated?: boolean }>;
  /** Largest home battery in the price list (usable kWh). */
  largestBatteryKwh?: number;
  installDate: string;
  zone: number;
};

/** Asks the backend for customer prices for a design. */
export async function fetchProposalPricing(
  req: ProposalPricingRequest,
  signal?: AbortSignal,
): Promise<ProposalPricingResponse> {
  const res = await fetch("/api/pricing/proposal", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(req),
    signal,
  });
  const payload = (await res.json().catch(() => null)) as { data?: ProposalPricingResponse; message?: string } | null;
  if (!res.ok || !payload?.data) {
    throw new Error(payload?.message || `Pricing failed (${res.status})`);
  }
  return payload.data;
}

/**
 * Prices each picked-battery option as that exact battery (one engine call
 * each, in parallel): option id → net price, or null when the engine blocks
 * it or the call fails. `base` is the design's own request.
 */
export async function priceBatteryPicks(
  base: ProposalPricingRequest,
  picks: { id: string; kwh: number; products: ChosenProducts }[],
  signal?: AbortSignal,
): Promise<Record<string, number | null>> {
  const entries = await Promise.all(
    picks.map(async (p): Promise<[string, number | null]> => {
      try {
        const res = await fetchProposalPricing(
          { ...base, products: p.products, batteryKwh: p.kwh, tiers: undefined, batteryOptionsKwh: [] },
          signal,
        );
        const q = res.selected;
        return [p.id, q && !q.blocks?.length && Number.isFinite(q.net) ? q.net : null];
      } catch {
        return [p.id, null];
      }
    }),
  );
  return Object.fromEntries(entries);
}

export type SavingsEstimate = {
  consumptionKwh: number;
  generationKwh: number;
  /** Solar used in the hour it was made. */
  selfUsedKwh: number;
  /** Battery energy delivered to the house. */
  batteryKwh: number;
  exportedKwh: number;
  /** Monthly, $. `newBill` below zero is a credit from the retailer. */
  currentBill: number;
  newBill: number;
  monthlySavings: number;
  /**
   * Year-1 operating benefit. For a new system this is self-consumed energy
   * at the import rate plus export income. For a battery add-on it is only
   * the change from adding the battery.
   */
  yearlySavings: number;
  /** The self-consumption part of `yearlySavings` (escalates in later years). */
  avoidedCostAud: number;
  /** The export-income part of `yearlySavings` (stays flat; can be negative for a battery add-on). */
  exportIncomeAud: number;
  /**
   * Undiscounted nominal benefit each year for 25 years. Retail prices rise
   * 3%. Export income does not. Panel loss and battery fade come from the
   * hourly simulation at that age.
   */
  benefits: number[];
  batteryOnly: boolean;
};

/** The rate, dispatch and battery-only flag the proposal and the PDF share. */
export function savingsOptionsOf(proposal: Pick<DesignProposalState, "pricing" | "equipment" | "existingSystem">): SavingsOptions {
  return {
    usagePerKwh: proposal.pricing.gridRatePerKwh && proposal.pricing.gridRatePerKwh > 0
      ? proposal.pricing.gridRatePerKwh
      : GRID_RATE_PER_KWH,
    mode: proposal.equipment.batteryMode === "export" ? "export" : "self-consumption",
    batteryOnly: isBatteryOnly(proposal.existingSystem),
  };
}

function benefitAtAge(
  consumption: number,
  generation: number,
  batteryKwh: number,
  mode: BatteryMode,
  rate: number,
  age: number,
): { avoided: number; exportIncome: number; total: number } {
  const sim = simulateYear(consumption, generation, batteryKwh, mode, age, rate);
  const rise = (1 + PRICE_RISE_A_YEAR) ** age;
  const avoided = sim.avoidedCostAud * rise;
  const exportIncome = sim.exportIncomeAud;
  return { avoided, exportIncome, total: avoided + exportIncome };
}

/**
 * Annual energy balance for a monthly bill and a design.
 *
 * Generation and dispatch are the energy step's hourly year
 * (`simulateYear`): 1,400 kWh per kW, the typed import rate, and either the
 * flat feed-in or the export-optimized hourly prices. A battery add-on
 * saves only the difference the battery makes on the array already there.
 */
export function estimateSavings(
  monthlyBill: number,
  arrayKw: number,
  batteryKwh = 0,
  options: SavingsOptions = {},
): SavingsEstimate {
  const rate = options.usagePerKwh && options.usagePerKwh > 0 ? options.usagePerKwh : TARIFF_DEFAULTS.usagePerKwh;
  const mode: BatteryMode = options.mode ?? "self-consumption";
  const batteryOnly = options.batteryOnly === true;
  const annualBill = Math.max(0, monthlyBill) * 12;
  const supply = options.supplyPerDay && options.supplyPerDay > 0 ? options.supplyPerDay : TARIFF_DEFAULTS.supplyPerDay;
  const consumption = options.annualConsumptionKwh && options.annualConsumptionKwh > 0
    ? options.annualConsumptionKwh
    : Math.max(0, annualBill - supply * 365) / rate;
  const generation = Math.max(0, arrayKw) * SOLAR_YIELD_KWH_PER_KW_YEAR;
  const battery = Math.max(0, batteryKwh);

  const year0 = simulateYear(consumption, generation, battery, mode, 0, rate);
  const benefits: number[] = [];
  let baselineAvoided = 0;
  let baselineExport = 0;
  for (let age = 0; age < PROJECTION_YEARS; age++) {
    const withBattery = age === 0
      ? { total: operatingBenefitAud(year0), avoided: year0.avoidedCostAud, exportIncome: year0.exportIncomeAud }
      : benefitAtAge(consumption, generation, battery, mode, rate, age);
    if (!batteryOnly) {
      benefits.push(withBattery.total);
      continue;
    }
    const without = benefitAtAge(consumption, generation, 0, mode, rate, age);
    if (age === 0) {
      baselineAvoided = without.avoided;
      baselineExport = without.exportIncome;
    }
    benefits.push(withBattery.total - without.total);
  }

  const yearly = benefits[0] ?? 0;
  const avoidedCostAud = batteryOnly ? year0.avoidedCostAud - baselineAvoided : year0.avoidedCostAud;
  const exportIncomeAud = batteryOnly ? year0.exportIncomeAud - baselineExport : year0.exportIncomeAud;
  // The bill keeps the supply charge. Export credits are paid in full, even
  // past the bill, so a new system can show a credit. A battery add-on only
  // subtracts what the battery changes.
  const newAnnual = annualBill - yearly;

  return {
    consumptionKwh: Math.round(consumption),
    generationKwh: Math.round(year0.annualGeneratedKwh || generation),
    selfUsedKwh: Math.round(year0.annualDirectUseKwh),
    batteryKwh: Math.round(year0.annualBatteryToLoadKwh),
    exportedKwh: Math.round(year0.annualExportKwh),
    currentBill: monthlyBill,
    newBill: newAnnual / 12,
    monthlySavings: yearly / 12,
    yearlySavings: yearly,
    avoidedCostAud,
    exportIncomeAud,
    benefits,
    batteryOnly,
  };
}
