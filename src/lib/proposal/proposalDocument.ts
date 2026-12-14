import { PANEL_DEGRADATION_PER_YEAR } from "@/lib/designs/energySimulation";
import { cumulativeFromBenefits, nominalNetSavings, paybackFromBenefits, PROJECTION_YEARS } from "./savingsProjection";
/**
 * Everything the 10-page customer proposal prints, worked out from one design.
 *
 * Pure (no fetches, no DOM) so every figure is testable. The async loader
 * (`loadProposalDocument`) gathers the inputs: the backend price for the
 * design, QR codes and images.
 *
 * Numbers follow the Designs page's proposal step so the PDF matches what the
 * customer saw on screen: savings from `estimateSavings` (same tariffs), price
 * from the pricing engine, and the battery size the step reads.
 */
import { isSizeId } from "@/lib/batteries/sizeId";
import { batteryOptionRows, isPickId, itemKwh, pickIndex, shownBatteryItems, type PickPrices } from "./batteryOptions";
import type { ChosenProducts } from "@/lib/proposal/proposalPricing";
import {
  CONSUMPTION_SEASONALITY,
  GENERATION_SEASONALITY,
} from "@/lib/designs/energySimulation";
import {
  estimateSavings,
  savingsOptionsOf,
  type ProposalPricingResponse,
  type SavingsOptions,
  type ProposalQuote,
  type SavingsEstimate,
} from "@/lib/proposal/proposalPricing";
import {
  BATTERY_CAPACITY_OPTIONS,
  DEFAULT_BATTERY_CAPACITY_ID,
} from "@/lib/designs/proposalOptions";
import { buildRoofDrawing, type RoofDrawing } from "@/lib/proposal/roofGeometry";
import {
  EQUIPMENT_CATEGORY_KEYS,
  existingSystemKw,
  isBatteryOnly,
  type DesignBillPeriod,
  type DesignExistingSystem,
  type DesignProposalState,
  type EquipmentCategoryKey,
} from "@/lib/store/designProposalSlice";

export const PREPARED_BY = {
  name: "Sujay Salvi",
  phone: "+61 481 857 508",
  email: "sujay@easylinksolar.com.au",
};

export const COMPANY = {
  name: "EasyLink Solar",
  address: "1909 / 8 Uhrig Road, Lidcombe NSW 2141",
  phone: "+61 481 857 508",
  email: "sales@easylinksolar.com.au",
  web: "easylinksolar.com.au",
};

/** NSW grid emissions, kg CO2-e per kWh (National Greenhouse Accounts). */
const NSW_KG_CO2_PER_KWH = 0.64;
const PRICE_HELD_DAYS = 30;

const MONTH_SHORT = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const DAYS_IN_MONTH = [31, 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];

const CATEGORY_LABEL: Record<EquipmentCategoryKey, string> = {
  solarPanel: "Solar panels",
  inverter: "Inverter",
  battery: "Battery",
  evCharger: "EV charger",
  heatPump: "Heat pump",
};

export type ProposalLinks = {
  /** Where the customer books the site check and sees their design. */
  portalUrl: string;
  portalLabel: string;
  /** Link a friend opens; carries the referral code when there is one. */
  referralUrl: string;
  referralCode: string | null;
};

export type ProposalOption = {
  key: string;
  label: string;
  title: string;
  batteryKwh: number;
  /** Total after rebates; null when this option couldn't be priced (shown as "Price on request", never $0). */
  price: number | null;
  yearlySavings: number;
  paybackYears: number | null;
  selfPoweredPct: number;
  isDesign: boolean;
};

export type EquipmentLine = {
  category: EquipmentCategoryKey;
  label: string;
  title: string;
  detail: string;
};

/** Solar already on the roof, as the proposal prints it. */
export type ExistingSolar = {
  /** Keeps the panels and adds a battery only (no new panels quoted). */
  batteryOnly: boolean;
  panelCount: number;
  panelW: number;
  kw: number;
  /** e.g. "20 × 330 W · 6.6 kW" */
  line: string;
  yearInstalled: number | null;
  panelBrand: string | null;
  /** e.g. "Fronius Primo 5.0 · string · 5 kW", or "Not sure". */
  inverterLine: string;
  inverterType: "string" | "hybrid" | "micro" | "unsure";
  phase: 1 | 3 | null;
  exportLimitKw: number | null;
  fitLabel: string;
  /** Where the panel figures came from. */
  sourceLabel: string;
  /** What the existing system means for this quote (battery coupling, feed-in tariff, age). */
  notes: string[];
};

export type ProposalDocument = {
  firstName: string;
  fullName: string;
  address: string;
  quoteRef: string;
  preparedOn: string;
  validUntil: string;
  rebatesAsAt: string;

  systemKw: number;
  panelCount: number;
  panelLine: string;
  inverterLine: string | null;
  batteryKwh: number;
  batteryLine: string | null;
  phase: 1 | 3 | null;
  equipment: EquipmentLine[];

  billPeriod: DesignBillPeriod;
  billPeriodLabel: string;
  billBefore: number;
  billAfter: number;
  annualBillBefore: number;
  annualBillAfter: number;

  generationKwh: number;
  consumptionKwh: number;
  usedAtHomeKwh: number;
  exportedKwh: number;
  storedKwh: number;
  selfPoweredPct: number;

  yearlyGain: number;
  powerNotBought: number;
  exportIncome: number;

  price: number | null;
  priceBeforeRebates: number | null;
  rebateLines: { label: string; value: number }[];
  gst: number | null;
  paybackYears: number | null;
  savings25Years: number;
  cumulative: { label: string; value: number }[];

  months: { label: string; solarPerDay: number; usePerDay: number }[];

  co2TonnesYear: number;
  co2Tonnes25: number;

  options: ProposalOption[];
  roofAreaM2: number | null;
  panelOrientation: "portrait" | "landscape";
  /** The design's roof faces and panels, for drawing; null for designs without a saved roof. */
  roof: RoofDrawing | null;

  /** Solar already on the roof; null when there isn't any. */
  existing: ExistingSolar | null;

  links: ProposalLinks;
};

export type ProposalDocumentInput = {
  proposal: DesignProposalState;
  pricing: ProposalPricingResponse | null;
  links: ProposalLinks;
  today?: Date;
  quoteRef?: string;
  /** Each picked battery option priced as that exact battery (see `pickOptionRequests`). */
  pickPrices?: PickPrices;
};

function money(raw: string | undefined): number | null {
  if (!raw) return null;
  const cleaned = raw.replace(/[^0-9.-]/g, "");
  if (!cleaned) return null;
  const n = Number.parseFloat(cleaned);
  return Number.isFinite(n) ? n : null;
}

function auDate(d: Date): string {
  return d.toLocaleDateString("en-AU", { day: "numeric", month: "long", year: "numeric" });
}

const TITLES = new Set(["mr", "mrs", "ms", "miss", "mx", "dr", "prof"]);

/** How to greet the customer: their first name, or title + name when they gave one ("Mrs Elham"). */
export function greetingName(name: string): string {
  const words = name.trim().split(/\s+/).filter(Boolean);
  if (words.length === 0) return "there";
  if (TITLES.has(words[0].toLowerCase().replace(/\.$/, "")) && words.length > 1) {
    return `${words[0]} ${words[words.length - 1]}`;
  }
  return words[0];
}

function periodMonths(p: DesignBillPeriod): number {
  return p === "month" ? 1 : p === "year" ? 12 : 3;
}

function periodLabel(p: DesignBillPeriod): string {
  return p === "month" ? "month" : p === "year" ? "year" : "quarter";
}

function capacityKwhOf(id: string): number {
  const n = Number.parseFloat(id);
  return Number.isFinite(n) ? n : 0;
}

/** The battery size the proposal step prices — same order of precedence. */
export function designBatteryKwh(proposal: DesignProposalState): number {
  // Batteries the customer picked come first (7 Nov 2026: the Energy step's
  // 70 kWh was quoted over three picked 17.7 kWh batteries).
  // Each picked battery is its own option (10 Nov 2026): the shown one only.
  const fromItems = shownBatteryItems(proposal.equipment).reduce((sum, it) => sum + itemKwh(it), 0);
  if (fromItems > 0) return fromItems;
  if (proposal.equipment.batteryCapacityKwh !== undefined) {
    return Math.max(0, proposal.equipment.batteryCapacityKwh);
  }
  return capacityKwhOf(proposal.equipment.batteryCapacityId ?? DEFAULT_BATTERY_CAPACITY_ID);
}

/**
 * The products picked on the equipment step, for the pricing engine: the
 * panel, the inverter and the batteries (same product added twice counts
 * twice). Nothing picked in a category leaves it to the engine.
 */
export function chosenProductsOf(proposal: DesignProposalState): ChosenProducts | undefined {
  return productsWith(proposal, shownBatteryItems(proposal.equipment));
}

const isProductId = (id: string | undefined): id is string => Boolean(id && /^[0-9a-f-]{36}$/i.test(id));

/** The design's panel and inverter with these batteries (same product added twice counts twice). */
function productsWith(
  proposal: DesignProposalState,
  batteryItems: { productId: string; quantity: number }[],
): ChosenProducts | undefined {
  const items = proposal.equipment.items;
  if (!items) return undefined;
  const panelId = items.solarPanel?.map((i) => i.productId).find(isProductId);
  const inverterId = items.inverter?.map((i) => i.productId).find(isProductId);
  const qty = new Map<string, number>();
  // A catalogue battery, or a battery size picked by range and modules ("size:…").
  for (const b of batteryItems) if (isProductId(b.productId) || isSizeId(b.productId)) qty.set(b.productId, (qty.get(b.productId) ?? 0) + Math.max(1, b.quantity));
  const batteries = [...qty].map(([id, q]) => ({ id, qty: q }));
  if (!panelId && !inverterId && !batteries.length) return undefined;
  return { ...(panelId ? { panelId } : {}), ...(inverterId ? { inverterId } : {}), ...(batteries.length ? { batteries } : {}) };
}

/**
 * The picked-battery options other than the shown one, each with the
 * products to price it with: the design's panel and inverter and that one
 * battery. Pricing by size alone let the engine swap in the cheapest battery
 * near that size (another brand) or find nothing, which printed $0 for
 * options B and C (26 Nov 2026).
 */
export function pickOptionRequests(proposal: DesignProposalState): { id: string; kwh: number; products: ChosenProducts }[] {
  const eq = proposal.equipment;
  const picks = eq.items?.battery ?? [];
  const ids = [...new Set(eq.batteryOptionIds ?? [])].filter((id) => isPickId(id) && id !== eq.batteryCapacityId);
  const out: { id: string; kwh: number; products: ChosenProducts }[] = [];
  for (const id of ids) {
    const it = picks[pickIndex(id)];
    if (!it) continue;
    const products = productsWith(proposal, [it]);
    const kwh = itemKwh(it);
    if (products?.batteries?.length && kwh > 0) out.push({ id, kwh, products });
  }
  return out;
}

function panelCountOf(proposal: DesignProposalState): number {
  const n = Number.parseInt(
    (proposal.equipment.numberOfPanels || proposal.summary.totalPanels || "0").replace(/\D/g, ""),
    10,
  );
  return Number.isFinite(n) ? n : 0;
}

function systemKwOf(proposal: DesignProposalState, quote: ProposalQuote | null, panels: number): number {
  if (quote?.arrayKw) return quote.arrayKw;
  const m = proposal.summary.systemSize.match(/([\d.]+)\s*kW/i);
  if (m) {
    const kw = Number.parseFloat(m[1]);
    if (Number.isFinite(kw) && kw > 0) return kw;
  }
  return (panels * 440) / 1000;
}

function equipmentLines(proposal: DesignProposalState): EquipmentLine[] {
  return EQUIPMENT_CATEGORY_KEYS.flatMap((key) =>
    (proposal.equipment.items?.[key] ?? []).map((it) => ({
      category: key,
      label: CATEGORY_LABEL[key],
      title: `${it.quantity > 1 ? `${it.quantity} × ` : ""}${[it.brand, it.name].filter(Boolean).join(" ").trim() || CATEGORY_LABEL[key]}`,
      detail: it.ratingLabel,
    })),
  );
}

function selfPowered(s: SavingsEstimate): number {
  if (s.consumptionKwh <= 0) return 0;
  return Math.min(100, Math.round(((s.selfUsedKwh + s.batteryKwh) / s.consumptionKwh) * 100));
}

/** Splits the yearly gain into power not bought + export credit, summing exactly after rounding. */
function splitGain(s: SavingsEstimate): { notBought: number; exportIncome: number } {
  const notBought = Math.round(s.avoidedCostAud);
  return { notBought, exportIncome: Math.round(s.yearlySavings) - notBought };
}

/** The engine labels STC lines with its working ("Solar STCs: (18.48 kW × …) = 127"); customers see the rebate. */
function rebateLabel(label: string, count: number): string {
  const n = count > 0 ? ` (${count} STCs)` : "";
  if (/battery/i.test(label)) return `Federal battery rebate${n}`;
  if (/solar|stc/i.test(label)) return `Federal solar rebate${n}`;
  return label;
}

const payback = (price: number | null, benefits: readonly number[]): number | null => paybackFromBenefits(price, benefits);

/** Cumulative gain after paying for the system (the shared projection). */
export { cumulativeGain } from "./savingsProjection";

function buildOptions(
  monthly: number,
  arrayKw: number,
  designKwh: number,
  pricing: ProposalPricingResponse | null,
  chosenIds: string[] = [],
  shownId?: string,
  pickedBatteries: Parameters<typeof batteryOptionRows>[4] = [],
  pickPrices: PickPrices = {},
  savings: SavingsOptions = {},
): ProposalOption[] {
  const totals = pricing?.batteryTotals ?? {};
  // The battery options the customer compared (owner, 9 Nov 2026): exactly
  // those, as options A, B and C, the quickest payback recommended.
  if (chosenIds.length > 1 && pricing) {
    const rows = batteryOptionRows(chosenIds, pricing, monthly, arrayKw, pickedBatteries, pickPrices, shownId ? { id: shownId, quote: pricing.selected } : null, savings);
    return rows.map((r) => {
      const isDesign = r.id === shownId;
      const s = estimateSavings(monthly, arrayKw, r.quotedKwh, savings);
      const price = isDesign ? pricing.selected.net : r.total;
      const quoted = pricing.batteryInfo?.[String(r.kwh)];
      const kwhLabel = r.id.startsWith("pick:") ? r.kwh : quoted && r.kwh > 0 ? +quoted.kwh.toFixed(1) : r.kwh;
      return {
        key: `b${r.id}`,
        label: `Option ${r.letter}${r.recommended ? " · Recommended" : ""}`,
        title: r.kwh === 0 ? "Solar only" : r.id.startsWith("pick:") && r.model ? `Solar + ${r.model} (${kwhLabel} kWh)` : `Solar + ${kwhLabel} kWh battery`,
        batteryKwh: kwhLabel,
        price,
        yearlySavings: Math.round(s.yearlySavings),
        paybackYears: payback(price, s.benefits),
        selfPoweredPct: selfPowered(s),
        isDesign,
      };
    });
  }
  const sizes = BATTERY_CAPACITY_OPTIONS.map((b) => capacityKwhOf(b.id))
    .filter((k) => totals[String(k)] != null)
    .sort((a, b) => a - b);
  if (sizes.length === 0 || !pricing) return [];

  const nearest = (target: number) =>
    sizes.reduce((best, k) => (Math.abs(k - target) < Math.abs(best - target) ? k : best), sizes[0]);
  const designSize = nearest(designKwh);
  const bigger = sizes.find((k) => k > designSize && k > 0) ?? null;
  const picks: number[] = [];
  if (designSize > 0) picks.push(0);
  picks.push(designSize);
  if (bigger != null) picks.push(bigger);
  if (picks.length < 3) {
    const next = sizes.find((k) => k > (bigger ?? designSize) && !picks.includes(k));
    if (next != null) picks.push(next);
  }

  let extraBatteries = 0;
  return picks.slice(0, 3).map((kwh) => {
    const isDesign = kwh === designSize;
    const upgradeTitle =
      !isDesign && kwh > 0 ? (extraBatteries++ === 0 && designSize === 0 ? "Power all evening" : "Power longer at night") : "";
    const price = isDesign ? pricing.selected.net : (totals[String(kwh)] ?? null);
    const s = estimateSavings(monthly, arrayKw, kwh, savings);
    return {
      key: `b${kwh}`,
      label: kwh === 0 ? "Solar only" : `Solar + ${kwh} kWh battery`,
      title: isDesign ? "Your design" : kwh === 0 ? "Start saving" : upgradeTitle,
      batteryKwh: kwh,
      price,
      yearlySavings: Math.round(s.yearlySavings),
      paybackYears: payback(price, s.benefits),
      selfPoweredPct: selfPowered(s),
      isDesign,
    };
  });
}

/** Shown after an inverter the customer didn't pick, chosen to run their battery. */
export const MATCHED_INVERTER_NOTE = "matched to your battery";

/** The quote's inverter wasn't picked by the customer but chosen to run the battery. */
export function inverterMatchedToBattery(
  proposal: DesignProposalState,
  quote: { inverter?: unknown; battery?: { inverterBuiltIn?: boolean } | null } | null | undefined,
): boolean {
  return Boolean(quote?.inverter && quote.battery && !quote.battery.inverterBuiltIn && !proposal.equipment.items?.inverter?.length);
}

const INVERTER_TYPE_LABEL: Record<ExistingSolar["inverterType"], string> = {
  string: "string inverter",
  hybrid: "hybrid inverter",
  micro: "microinverters",
  unsure: "type to confirm",
};

const SOURCE_LABEL: Record<DesignExistingSystem["source"], string> = {
  customer: "as you told us",
  "label-photo": "from your panel label photo",
  "roof-image": "counted from the aerial image of your roof",
};

/** The design's existing solar for the proposal, with what it means for this quote. */
export function existingSolarOf(x: DesignExistingSystem | null | undefined, quote: ProposalQuote | null, today: Date = new Date()): ExistingSolar | null {
  if (!x || !(x.panelCount > 0)) return null;
  const kw = Math.round(existingSystemKw(x) * 100) / 100;
  const model = [x.inverterBrand, x.inverterModel].map((t) => (t ?? "").trim()).filter(Boolean).join(" ");
  const inverterLine = [model || "Inverter to confirm", INVERTER_TYPE_LABEL[x.inverterType], x.inverterKwAc > 0 ? `${x.inverterKwAc} kW` : ""]
    .filter(Boolean)
    .join(" · ");
  const notes: string[] = [];
  if (x.batteryOnly) {
    const coupled = (quote?.notes ?? []).find((n) => /coupled/i.test(n));
    if (coupled) notes.push(coupled);
    else if (x.inverterType === "hybrid") notes.push("Your hybrid inverter may take the battery directly; we confirm the battery is compatible with it at the site check.");
    else if (x.inverterType === "string" || x.inverterType === "micro")
      notes.push("The battery comes with its own inverter and connects alongside your current one (AC coupled), so your panels and inverter keep working as they are.");
    else notes.push("We check your inverter at the site check and connect the battery the way that suits it.");
  }
  if (x.fitScheme === "premium")
    notes.push("You're on an older premium feed-in tariff. Changing the system can end it, so we confirm with your retailer before anything changes.");
  const age = x.yearInstalled ? today.getFullYear() - x.yearInstalled : null;
  if (age != null && age >= 10) notes.push(`Your panels are about ${age} years old. We check their condition and wiring at the site check.`);
  return {
    batteryOnly: Boolean(x.batteryOnly),
    panelCount: x.panelCount,
    panelW: x.panelW,
    kw,
    line: `${x.panelCount} × ${x.panelW} W · ${kw} kW`,
    yearInstalled: x.yearInstalled ?? null,
    panelBrand: x.panelBrand?.trim() || null,
    inverterLine,
    inverterType: x.inverterType,
    phase: x.phase ?? null,
    exportLimitKw: x.exportLimitKw ?? null,
    fitLabel: { standard: "Standard feed-in tariff", premium: "Premium (older) feed-in tariff", unsure: "Feed-in tariff to confirm" }[x.fitScheme],
    sourceLabel: SOURCE_LABEL[x.source] ?? "as you told us",
    notes,
  };
}

/**
 * The roof drawing for the proposal: a battery-only design adds no panels,
 * so none are drawn (the roof photo shows the panels already there).
 */
export function proposalRoofDrawing(proposal: DesignProposalState): RoofDrawing | null {
  const sd = proposal.solarDesign;
  if (sd && isBatteryOnly(proposal.existingSystem)) return buildRoofDrawing({ ...sd, generatedPanels: [] });
  return buildRoofDrawing(sd);
}

export function buildProposalDocument(input: ProposalDocumentInput): ProposalDocument {
  const { proposal, pricing, links } = input;
  const today = input.today ?? new Date();
  const quote = pricing?.selected ?? null;

  const existing = existingSolarOf(proposal.existingSystem, quote, today);
  const batteryOnly = Boolean(existing?.batteryOnly);
  // Battery only: no new panels; savings run on the existing array (as the proposal step does).
  const panelCount = batteryOnly ? existing!.panelCount : panelCountOf(proposal);
  const systemKw = batteryOnly ? existing!.kw : Math.round(systemKwOf(proposal, quote, panelCount) * 100) / 100;
  const batteryKwh = quote?.battery && quote.battery.kwh > 0 ? quote.battery.kwh : designBatteryKwh(proposal);
  const monthly = money(proposal.pricing.currentBill) ?? 0;
  const savingsOpts = savingsOptionsOf(proposal);
  const s = estimateSavings(monthly, systemKw, batteryKwh, savingsOpts);
  const { notBought } = splitGain(s);

  const storedPrice = money(proposal.pricing.totalSystemPrice);
  const price = quote?.net ?? (storedPrice && storedPrice > 0 ? storedPrice : null);
  const yearlyGain = Math.round(s.yearlySavings);

  const cum = cumulativeFromBenefits(s.benefits, price);
  const milestones = [1, 5, 10, 15, 20, 25];

  const genWeights = GENERATION_SEASONALITY.map((w) => w / GENERATION_SEASONALITY.reduce((a, b) => a + b, 0));
  const useWeights = CONSUMPTION_SEASONALITY.map((w) => w / CONSUMPTION_SEASONALITY.reduce((a, b) => a + b, 0));

  const billPeriod = proposal.pricing.billPeriod ?? "quarter";
  const months = periodMonths(billPeriod);

  const valid = new Date(today);
  valid.setDate(valid.getDate() + PRICE_HELD_DAYS);

  const firstPanel = proposal.equipment.items?.solarPanel?.[0];
  const firstInverter = proposal.equipment.items?.inverter?.[0];
  const firstBattery = shownBatteryItems(proposal.equipment)[0];

  const panelModel =
    quote?.panel?.model ??
    ([firstPanel?.brand, firstPanel?.name].filter(Boolean).join(" ").trim() || null);
  const panelW = quote?.panel?.w ?? null;

  const co2Year = (s.generationKwh * NSW_KG_CO2_PER_KWH) / 1000;
  const co225 = Array.from(
    { length: PROJECTION_YEARS },
    (_, i) => co2Year * (1 - PANEL_DEGRADATION_PER_YEAR) ** i,
  ).reduce((a, b) => a + b, 0);

  return {
    firstName: greetingName(proposal.customer.name),
    fullName: proposal.customer.name.trim(),
    address: proposal.customer.address?.trim() ?? "",
    quoteRef: input.quoteRef ?? `EL-${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, "0")}${String(today.getDate()).padStart(2, "0")}`,
    preparedOn: auDate(today),
    validUntil: auDate(valid),
    rebatesAsAt: auDate(today),

    systemKw,
    panelCount,
    panelLine: batteryOnly
      ? `${existing!.panelCount} × ${existing!.panelBrand ? `${existing!.panelBrand} ` : ""}${existing!.panelW} W panels (existing)`
      : `${panelCount} × ${panelModel ?? "solar panels"}${panelW && !/\d\s*W\b/i.test(panelModel ?? "") ? ` ${panelW} W` : ""}`,
    inverterLine: quote?.inverter
      ? `${quote.inverter.model} · ${quote.inverter.kw} kW${inverterMatchedToBattery(proposal, quote) ? ` (${MATCHED_INVERTER_NOTE})` : ""}`
      : firstInverter
        ? `${[firstInverter.brand, firstInverter.name].filter(Boolean).join(" ")} · ${firstInverter.ratingLabel}`
        : null,
    batteryKwh,
    batteryLine:
      batteryKwh > 0
        ? quote?.battery
          ? `${quote.battery.model} · ${quote.battery.kwh} kWh`
          : firstBattery
            ? `${[firstBattery.brand, firstBattery.name].filter(Boolean).join(" ")} · ${batteryKwh} kWh`
            : `${batteryKwh} kWh battery`
        : null,
    phase: quote?.phase ?? quote?.inverter?.phase ?? null,
    equipment: equipmentLines(proposal),

    billPeriod,
    billPeriodLabel: periodLabel(billPeriod),
    billBefore: Math.round(monthly * months),
    billAfter: Math.round(s.newBill * months),
    annualBillBefore: Math.round(monthly * 12),
    annualBillAfter: Math.round(s.newBill * 12),

    generationKwh: s.generationKwh,
    consumptionKwh: s.consumptionKwh,
    usedAtHomeKwh: s.selfUsedKwh + s.batteryKwh,
    exportedKwh: s.exportedKwh,
    storedKwh: s.batteryKwh,
    selfPoweredPct: selfPowered(s),

    yearlyGain,
    powerNotBought: Math.round(notBought),
    exportIncome: yearlyGain - Math.round(notBought),

    price,
    priceBeforeRebates: quote?.priceBeforeStcs ?? null,
    rebateLines: (quote?.stcLines ?? [])
      .filter((l) => l.value > 0)
      .map((l) => ({ label: rebateLabel(l.label, l.count), value: l.value })),
    gst: price != null ? Math.round((price / 11) * 100) / 100 : null,
    paybackYears: payback(price, s.benefits),
    savings25Years: Math.round(nominalNetSavings(s.benefits, price) ?? cum[cum.length - 1] ?? 0),
    cumulative: milestones.map((y) => ({
      label: y === 1 ? "Year 1" : `Year ${y}`,
      value: Math.round(cum[y - 1] ?? 0),
    })),

    months: MONTH_SHORT.map((label, i) => ({
      label,
      solarPerDay: Math.round(((s.generationKwh * genWeights[i]) / DAYS_IN_MONTH[i]) * 10) / 10,
      usePerDay: Math.round(((s.consumptionKwh * useWeights[i]) / DAYS_IN_MONTH[i]) * 10) / 10,
    })),

    co2TonnesYear: Math.round(co2Year * 10) / 10,
    co2Tonnes25: Math.round(co225),

    options: buildOptions(monthly, systemKw, batteryKwh, pricing, proposal.equipment.batteryOptionIds ?? [], proposal.equipment.batteryCapacityId, proposal.equipment.items?.battery ?? [], input.pickPrices, savingsOpts),
    roofAreaM2: proposal.solarDesign?.polygonTotalAreaM2
      ? Math.round(proposal.solarDesign.polygonTotalAreaM2)
      : null,
    panelOrientation: proposal.solarDesign?.panelOrientation === "LANDSCAPE" ? "landscape" : "portrait",
    roof: proposalRoofDrawing(proposal),

    existing,

    links,
  };
}

export function formatAud(n: number): string {
  const sign = n < 0 ? "−" : "";
  return `${sign}$${Math.abs(Math.round(n)).toLocaleString("en-AU")}`;
}

/** A bill: "$145", or "$145 credit" when export credits are more than the bill. */
export function formatBill(n: number): string {
  return Math.round(n) < 0 ? `${formatAud(-n)} credit` : formatAud(n);
}

export function formatKwh(n: number): string {
  return `${Math.round(n).toLocaleString("en-AU")} kWh`;
}
