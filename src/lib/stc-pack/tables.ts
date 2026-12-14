import postcodeZones from "./data/postcode-zones.json";
import stcPrices from "./data/stc-prices.json";
import inverterRatio from "./data/inverter-ratio.json";
import { ZONE_RATINGS, batteryStcs, deemingYearsFor, solarStcs } from "@/lib/pricing/quote-engine";

export type Zone = 1 | 2 | 3 | 4;

type ZoneFile = {
  ranges: { from: number; to: number; zone: Zone }[];
};

type PriceFile = {
  rows: { from: string; to: string; dollars: number; provisional: boolean }[];
};

const zones = postcodeZones as ZoneFile;
const prices = stcPrices as PriceFile;

/** Postcode → CER zone, from the range table. Null when the postcode is not in the table. */
export function zoneForPostcode(postcode: string | null | undefined): Zone | null {
  if (!postcode) return null;
  const n = Number(String(postcode).replace(/\D/g, ""));
  if (!Number.isFinite(n) || n <= 0) return null;
  const row = zones.ranges.find((r) => n >= r.from && n <= r.to);
  return row?.zone ?? null;
}

export function zoneRating(zone: Zone): number {
  return ZONE_RATINGS[zone] ?? 0;
}

export function priceFor(installDate: string | null): { dollars: number; provisional: boolean } | null {
  if (!installDate) return null;
  const day = installDate.slice(0, 10);
  const row = prices.rows.find((r) => day >= r.from && day <= r.to);
  return row ? { dollars: row.dollars, provisional: row.provisional } : null;
}

export function ratioLimit(withBatteryOrHybrid: boolean): number {
  return withBatteryOrHybrid ? inverterRatio.hybridMax : inverterRatio.stringMax;
}

export function expectedSolar(kw: number, zone: Zone, installDate: string): { count: number; rating: number; years: number } {
  const years = deemingYearsFor(installDate);
  return { count: solarStcs(kw, zone, installDate), rating: zoneRating(zone), years };
}

export function expectedBattery(kwh: number, installDate: string): { count: number; factor: number } {
  const result = batteryStcs(kwh, installDate);
  return { count: result.count, factor: result.factor };
}
