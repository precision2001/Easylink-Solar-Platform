import { describe, expect, it } from "vitest";
import {
  operatingBenefitAud,
  simulateYear,
  SOLAR_YIELD_KWH_PER_KW_YEAR,
} from "@/lib/designs/energySimulation";
import { packKwhFromBatteryName } from "./batteryName";
import { estimateSavings } from "./proposalPricing";
import { paybackFromBenefits } from "./savingsProjection";

/**
 * The audit's worked example: 6.6 kW, 10 kWh, a $216 monthly bill read at
 * 30 c/kWh (about 20 kWh/day), and a 5 c feed-in.
 */
const KW = 6.6;
const BATTERY = 10;
const BILL = 216;
const RATE = 0.3;
const OPTS = { usagePerKwh: RATE };

describe("hourly energy balance", () => {
  const consumption = Math.max(0, BILL * 12 - 1.1 * 365) / RATE;
  const generation = KW * SOLAR_YIELD_KWH_PER_KW_YEAR;
  const sim = simulateYear(consumption, generation, BATTERY, "self-consumption", 0, RATE);

  it("makes 1,400 kWh per kW, 9,240 kWh for 6.6 kW", () => {
    expect(generation).toBe(9240);
    expect(sim.annualGeneratedKwh).toBeCloseTo(9240, 0);
    expect(sim.annualGeneratedKwh / KW / 365).toBeGreaterThan(3.5);
    expect(sim.annualGeneratedKwh / KW / 365).toBeLessThan(4.5);
  });

  it("splits generation into daytime use, battery charge and roof export", () => {
    const roofExport = sim.annualExportKwh - sim.annualBatteryExportKwh;
    expect(sim.annualDirectUseKwh + sim.annualChargeAcKwh + roofExport).toBeCloseTo(sim.annualGeneratedKwh, 1);
  });

  it("splits the load into daytime solar, battery delivery and grid import", () => {
    expect(sim.annualDirectUseKwh + sim.annualBatteryToLoadKwh + sim.annualGridImportKwh).toBeCloseTo(consumption, 1);
    expect(sim.annualSelfConsumedKwh).toBeCloseTo(sim.annualDirectUseKwh + sim.annualBatteryToLoadKwh, 1);
  });

  it("returns about 90% of the energy put into the battery", () => {
    expect(sim.annualBatteryToLoadKwh / sim.annualChargeAcKwh).toBeCloseTo(0.9, 2);
    expect(sim.annualChargeAcKwh).toBeLessThanOrEqual(sim.annualGeneratedKwh - sim.annualDirectUseKwh + 1);
  });
});

describe("solar net profit", () => {
  it("is self-consumed energy at the import rate plus export income, with no supply charge", () => {
    const consumption = Math.max(0, BILL * 12 - 1.1 * 365) / RATE;
    const sim = simulateYear(consumption, KW * SOLAR_YIELD_KWH_PER_KW_YEAR, BATTERY, "self-consumption", 0, RATE);
    const benefit = operatingBenefitAud(sim);
    expect(benefit).toBeCloseTo(sim.annualSelfConsumedKwh * RATE + sim.annualExportKwh * 0.05, 1);
    expect(benefit).toBeGreaterThan(1500);
    expect(benefit).toBeLessThan(2500);
    // The old tile was export income minus imports minus supply, i.e. the remaining bill with a minus sign.
    const oldNet = sim.annualExportKwh * 0.05 - sim.annualGridImportKwh * RATE - 1.1 * 365;
    expect(oldNet).toBeLessThan(0);
    expect(benefit - oldNet).toBeCloseTo(BILL * 12, 0);
  });
});

describe("battery-only savings", () => {
  const full = estimateSavings(BILL, KW, BATTERY, OPTS);
  const addon = estimateSavings(BILL, KW, BATTERY, { ...OPTS, batteryOnly: true });
  const solarOnly = estimateSavings(BILL, KW, 0, OPTS);

  it("credits only the battery's change in imports and exports", () => {
    expect(addon.batteryOnly).toBe(true);
    expect(addon.yearlySavings).toBeCloseTo(full.yearlySavings - solarOnly.yearlySavings, 1);
    expect(addon.yearlySavings).toBeGreaterThan(600);
    expect(addon.yearlySavings).toBeLessThan(900);
    expect(addon.yearlySavings).toBeLessThan(full.yearlySavings / 2);
    expect(addon.avoidedCostAud + addon.exportIncomeAud).toBeCloseTo(addon.yearlySavings, 5);
  });

  it("does not escalate the feed-in, and does age the panels and the battery", () => {
    const consumption = Math.max(0, BILL * 12 - 1.1 * 365) / RATE;
    const generation = KW * SOLAR_YIELD_KWH_PER_KW_YEAR;
    const aged = simulateYear(consumption, generation, BATTERY, "self-consumption", 10, RATE);
    const escalatedFit = aged.avoidedCostAud * 1.03 ** 10 + aged.exportIncomeAud * 1.03 ** 10;
    expect(full.benefits[0]).toBeCloseTo(full.yearlySavings, 5);
    expect(full.benefits[10]).toBeCloseTo(aged.avoidedCostAud * 1.03 ** 10 + aged.exportIncomeAud, 1);
    expect(full.benefits[10]).not.toBeCloseTo(escalatedFit, 0);
    expect(full.benefits).toHaveLength(25);
  });

  it("pays the $4,234 battery add-on back in about six years, not under two", () => {
    const price = 4234;
    const years = paybackFromBenefits(price, addon.benefits);
    expect(years).not.toBeNull();
    expect(years!).toBeGreaterThan(5);
    expect(years!).toBeLessThan(7);
    expect(paybackFromBenefits(price, full.benefits)!).toBeLessThan(3);
  });
});

describe("battery name", () => {
  it("reads the pack size, not the module size", () => {
    expect(packKwhFromBatteryName("SAJ B2 9.6kWh (2 × 5.0 kWh modules)")).toBe(9.6);
    expect(packKwhFromBatteryName("BLUETTI EP2000 + 6 × B700 · 44.24kWh")).toBe(44.24);
    expect(packKwhFromBatteryName("SAJ B2S (6.4 kWh modules) · 2 modules")).toBeUndefined();
  });

  it("runs savings on the quoted usable kWh", () => {
    const quoted = estimateSavings(BILL, KW, 9.6, OPTS);
    const slider = estimateSavings(BILL, KW, 10, OPTS);
    const misreadModule = estimateSavings(BILL, KW, 5, OPTS);
    expect(quoted.yearlySavings).toBeGreaterThan(misreadModule.yearlySavings);
    expect(Math.abs(quoted.yearlySavings - slider.yearlySavings)).toBeLessThan(
      Math.abs(quoted.yearlySavings - misreadModule.yearlySavings),
    );
  });
});
