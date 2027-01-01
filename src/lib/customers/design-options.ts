import { fetchWithCustomerSession } from "@/lib/customers/customer-fetch-client";
import type { CustomerDesign } from "@/lib/customers/designs";

/** The fourth card is the customer's own design; the other three are packages. */
export const CUSTOM_DESIGN_OPTION_KEY = "custom";

export type DesignOptionCard = {
  key: string;
  designId: string | null;
  title: string;
  summary: string;
  kw: number;
  panelCount: number;
  price: number;
  estimatedSavings: number;
  /** Savings on the customer's real use from their power bill, when known. */
  billSavings?: number | null;
  annualOutputKwh: number;
  imageSrc: string;
  isCustom: boolean;
  selected: boolean;
  editable: boolean;
  status: CustomerDesign["status"] | null;
  /**
   * Equipment and STC figures (job journey, stage 1). Optional until the
   * backend's /designs/options returns them; the UI shows "at quote" when absent.
   */
  panelModel?: string | null;
  inverterModel?: string | null;
  batteryModel?: string | null;
  /** Usable battery capacity in kWh; 0 or null = no battery. */
  batteryKwh?: number | null;
  /** Estimated STCs (solar + battery) and their value as a point-of-sale discount (AUD). */
  stcCount?: number | null;
  stcDiscount?: number | null;
  /** Price after the STC discount (AUD, GST incl.). */
  priceAfterStc?: number | null;
};

export type DesignOptions = {
  options: DesignOptionCard[];
  selectedKey: string | null;
  selectedDesignId: string | null;
  /** True once the chosen design is approved — the choice can no longer change. */
  locked: boolean;
  /** True once the customer has been through the /designs wizard at least once. */
  hasCompletedDesignWizard: boolean;
};

type ApiEnvelope<T> = {
  success?: boolean;
  message?: string;
  data?: T;
};

async function readEnvelope<T>(res: Response, fallback: string): Promise<T> {
  const json = (await res.json().catch(() => ({}))) as ApiEnvelope<T>;
  if (!res.ok || json.data === undefined) {
    throw new Error(json.message || fallback);
  }
  return json.data;
}

export async function fetchDesignOptions(): Promise<DesignOptions> {
  const res = await fetchWithCustomerSession("/api/customers/design-options");
  return readEnvelope<DesignOptions>(res, "Could not load your design options");
}

export async function selectDesignOption(key: string): Promise<DesignOptions> {
  const res = await fetchWithCustomerSession("/api/customers/design-options", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ key }),
  });
  return readEnvelope<DesignOptions>(res, "Could not save your selection");
}

/** Saved names like "Custom design — 59.4 kW" keep their old size when the design changes; show today's size instead. */
export function currentTitle(title: string, kw: number | null | undefined): string {
  return kw && kw > 0 ? title.replace(/([—–-]\s*)\d+(?:\.\d+)?(\s*kW)\s*$/i, (_, dash: string, unit: string) => `${dash}${kw.toFixed(1)}${unit}`) : title;
}

/** The server doesn't send a battery size with the options yet, so the battery package is known by its key. */
export function hasBattery(o: DesignOptionCard): boolean {
  return Number(o.batteryKwh) > 0 || (o.batteryKwh == null && !o.isCustom && o.key === "battery");
}

/** Never says "none" for a battery we simply haven't been told about. */
export function batteryText(o: DesignOptionCard): string {
  if (Number(o.batteryKwh) > 0) return `${o.batteryKwh} kWh`;
  if (hasBattery(o)) return "Included, size in your quote";
  if (o.isCustom && o.batteryKwh == null) return "See My design";
  return "None, can add later";
}

export function formatOptionPrice(value: number): string {
  if (!value) return "—";
  return new Intl.NumberFormat("en-AU", {
    style: "currency",
    currency: "AUD",
    maximumFractionDigits: 0,
  }).format(value);
}
