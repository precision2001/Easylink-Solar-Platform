import { describe, expect, it } from "vitest";

import { QUOTE_DEFAULTS, SAMPLE_PRICE_BOOK, priceQuote, type PriceBook } from "./quote-engine";
import { engineExistingSystem } from "@/lib/proposal/proposalPricing";
import { existingSystemKw, isBatteryOnly, type DesignExistingSystem } from "@/lib/store/designProposalSlice";
import { existingSystemMetrics, existingSystemProblem, newExistingSystem } from "@/components/designs/components/DesignsExistingSystemPanel";

/**
 * A battery added to solar already on the roof (roof step "Existing system",
 * Dec 2026). The website's engine mirrors the backend's.
 */
const pb: PriceBook = {
  ...SAMPLE_PRICE_BOOK,
  // The sample batteries run on the sample hybrids, like a real battery family.
  batteries: SAMPLE_PRICE_BOOK.batteries.map((b) => ({ ...b, pairsWith: ["Sample hybrid", "Sample AC-coupled"] })),
};
const job = { ...QUOTE_DEFAULTS, type: "battery" as const, count: 0, batteryId: "b2" };

const fronius: DesignExistingSystem = {
  ...newExistingSystem(),
  panelCount: 20,
  panelW: 330,
  inverterBrand: "Fronius",
  inverterModel: "Primo 5.0-1",
  inverterKwAc: 5,
  inverterType: "string",
};

describe("battery for existing solar — engine mirror", () => {
  it("DC-couples onto an existing hybrid the battery runs on: no new inverter, no solar STCs", () => {
    const q = priceQuote(pb, {
      ...job,
      existingSystem: { pvKw: 6.6, inverterKw: 5, inverterType: "hybrid", inverterModel: "Sample hybrid inverter 5 kW" },
    });
    expect(q.blocks).toEqual([]);
    expect(q.inverter).toBeNull();
    expect(q.lines.map((l) => l.kind)).toEqual(["battery"]);
    expect(q.stcLines.every((l) => /^Battery STCs/.test(l.label))).toBe(true);
    expect(q.notes.some((n) => /DC-coupled/.test(n))).toBe(true);
  });

  it("AC-couples onto an existing string inverter and warns over 10 kW on single phase", () => {
    const q = priceQuote(pb, { ...job, existingSystem: { pvKw: 10, inverterKw: 8, inverterType: "string", inverterModel: "SMA Sunny Boy 8.0" } });
    expect(q.inverter).not.toBeNull();
    expect(q.notes.some((n) => /AC-coupled: the SMA Sunny Boy 8.0 stays/.test(n))).toBe(true);
    expect(q.warns.some((w) => /over the 10 kW limit/.test(w))).toBe(true);
  });

  it("ignores an existing system on other job types", () => {
    const withIt = priceQuote(pb, { ...QUOTE_DEFAULTS, existingSystem: { pvKw: 6.6, inverterKw: 5, inverterType: "hybrid" } });
    const without = priceQuote(pb, QUOTE_DEFAULTS);
    expect(withIt.net).toBe(without.net);
    expect(withIt.notes).toEqual(without.notes);
  });
});

describe("battery for existing solar — design data", () => {
  it("sizes the existing array and sends it to the engine only when battery only", () => {
    expect(existingSystemKw(fronius)).toBeCloseTo(6.6, 6);
    expect(isBatteryOnly(fronius)).toBe(true);
    expect(engineExistingSystem(fronius)).toEqual({
      batteryOnly: true,
      pvKw: 6.6,
      inverterKw: 5,
      inverterType: "string",
      inverterModel: "Fronius Primo 5.0-1",
    });
    expect(engineExistingSystem({ ...fronius, batteryOnly: false })).toBeUndefined();
    expect(engineExistingSystem(null)).toBeUndefined();
  });

  it("asks for the panel count and watts before leaving the roof step", () => {
    expect(existingSystemProblem(newExistingSystem())).toMatch(/how many panels/);
    expect(existingSystemProblem(fronius)).toBeNull();
    expect(existingSystemProblem(null)).toBeNull();
  });

  it("hands the later steps the existing array, with no new panels", () => {
    const m = existingSystemMetrics(fronius);
    expect(m.systemSize).toBe("6.6 kW");
    expect(m.totalPanels).toBe("20");
    expect(m.numberOfPanels).toBe("0");
  });
});
