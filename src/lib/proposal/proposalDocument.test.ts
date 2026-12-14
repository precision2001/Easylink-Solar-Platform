import { cumulativeGain, paybackFromBenefits } from "./savingsProjection";
import { describe, expect, it } from "vitest";

import { buildProposalDocument, designBatteryKwh, greetingName, pickOptionRequests } from "./proposalDocument";
import { estimateSavings, type ProposalPricingResponse } from "./proposalPricing";
import { DESIGN_PROPOSAL_DEFAULTS, emptyEquipmentItems, type DesignProposalState } from "@/lib/store/designProposalSlice";

const links = {
  portalUrl: "https://easylinksolar.com.au/customers/design",
  portalLabel: "easylinksolar.com.au/customers/design",
  referralUrl: "https://easylinksolar.com.au/designs",
  referralCode: null,
};

function design(over: Partial<DesignProposalState["equipment"]> = {}, bill = "$270"): DesignProposalState {
  return {
    ...DESIGN_PROPOSAL_DEFAULTS,
    customer: { ...DESIGN_PROPOSAL_DEFAULTS.customer, name: "Alex Smith", address: "12 Sample St, Sans Souci NSW 2219" },
    summary: { ...DESIGN_PROPOSAL_DEFAULTS.summary, systemSize: "10.56 kW", totalPanels: "24" },
    equipment: { ...DESIGN_PROPOSAL_DEFAULTS.equipment, numberOfPanels: "24", items: emptyEquipmentItems(), ...over },
    pricing: { ...DESIGN_PROPOSAL_DEFAULTS.pricing, currentBill: bill, billPeriod: "quarter", totalSystemPrice: "$19,290" },
  };
}

function quote(net: number, batteryKwh: number) {
  return {
    items: [], itemTotal: 0, installTotal: 0,
    priceBeforeStcs: net + 8160, stcCount: 0, stcValue: 8160,
    stcLines: [{ label: "Solar STCs", count: 72, value: 2700 }, { label: "Battery STCs", count: 140, value: 5460 }],
    net, arrayKw: 10.56, phase: 1 as const,
    panel: { model: "AXITEC AC-440", w: 440 },
    inverter: { model: "FoxESS KH10", kw: 10, phase: 1 as const },
    battery: batteryKwh > 0 ? { model: "FoxESS CQ7", kwh: batteryKwh, inverterBuiltIn: false } : null,
    blocks: [], notes: [],
  };
}

const pricing: ProposalPricingResponse = {
  selected: quote(19290, 20),
  tierTotals: { standard: 19290 },
  tierInfo: {},
  batteryTotals: { "0": 8990, "9.2": 14990, "14.6": 17290, "20": 19290, "40": 26990 },
  installDate: "2026-11-01",
  zone: 3,
};

const today = new Date(2026, 9, 31);

describe("buildProposalDocument", () => {
  it("uses the same savings model as the proposal step", () => {
    const doc = buildProposalDocument({ proposal: design({ batteryCapacityKwh: 20 }), pricing, links, today });
    const s = estimateSavings(270, 10.56, 20, { usagePerKwh: 0.36975 });
    expect(doc.yearlyGain).toBe(Math.round(s.yearlySavings));
    expect(doc.generationKwh).toBe(s.generationKwh);
    expect(doc.exportedKwh).toBe(s.exportedKwh);
    expect(doc.powerNotBought + doc.exportIncome).toBe(doc.yearlyGain);
  });

  it("prices from the engine and holds it 30 days", () => {
    const doc = buildProposalDocument({ proposal: design({ batteryCapacityKwh: 20 }), pricing, links, today });
    expect(doc.price).toBe(19290);
    expect(doc.gst).toBeCloseTo(1753.64, 2);
    expect(doc.validUntil).toBe("30 November 2026");
    expect(doc.rebateLines.map((l) => l.value)).toEqual([2700, 5460]);
    expect(doc.paybackYears).toBe(paybackFromBenefits(19290, estimateSavings(270, 10.56, 20).benefits));
  });

  it("shows bills in the customer's own period", () => {
    const doc = buildProposalDocument({ proposal: design({ batteryCapacityKwh: 20 }), pricing, links, today });
    expect(doc.billPeriodLabel).toBe("quarter");
    expect(doc.billBefore).toBe(810);
  });

  it("offers solar only, the design and a bigger battery, design marked", () => {
    const doc = buildProposalDocument({ proposal: design({ batteryCapacityKwh: 20 }), pricing, links, today });
    expect(doc.options.map((o) => o.batteryKwh)).toEqual([0, 20, 40]);
    expect(doc.options.filter((o) => o.isDesign).map((o) => o.price)).toEqual([19290]);
    expect(doc.options[0].price).toBe(8990);
  });

  it("offers two battery upgrades when the design has none", () => {
    const doc = buildProposalDocument({
      proposal: design({ batteryCapacityKwh: 0 }),
      pricing: { ...pricing, selected: quote(8990, 0) },
      links,
      today,
    });
    expect(doc.batteryLine).toBeNull();
    expect(doc.options.map((o) => o.batteryKwh)).toEqual([0, 9.2, 14.6]);
    expect(doc.options[0].isDesign).toBe(true);
  });

  it("shows exactly the battery options the customer compared, lettered, the shown one marked", () => {
    const doc = buildProposalDocument({
      proposal: design({ batteryCapacityId: "20kwh", batteryCapacityKwh: 20, batteryOptionIds: ["40kwh", "none", "20kwh"] }),
      pricing: { ...pricing, batteryInfo: { "20": { model: "FoxESS CQ7", kwh: 20.9 }, "40": { model: "FoxESS CQ7", kwh: 41.8 } } },
      links,
      today,
    });
    expect(doc.options.map((o) => [o.label.split(" · ")[0], o.batteryKwh, o.price])).toEqual([
      ["Option A", 0, 8990],
      ["Option B", 20.9, 19290],
      ["Option C", 41.8, 26990],
    ]);
    expect(doc.options.filter((o) => o.isDesign).map((o) => o.label.split(" · ")[0])).toEqual(["Option B"]);
    expect(doc.options.filter((o) => o.label.endsWith("Recommended"))).toHaveLength(1);
  });

  // RAMONITO's proposal (26 Nov 2026): three picked BLUETTI EP2000 sizes printed $0 for B and C.
  const bluetti = (modules: number, kwh: number) => ({
    productId: `size:bluetti-3p:3:1x${modules}`,
    brand: "BLUETTI",
    name: `EP2000 + B700 (three phase) · ${modules} modules`,
    quantity: 1,
    ratingLabel: `${kwh} kWh`,
  });
  const bluettiDesign = () =>
    design({
      batteryCapacityId: "pick:0",
      batteryOptionIds: ["pick:0", "pick:1", "pick:2"],
      items: { ...emptyEquipmentItems(), battery: [bluetti(3, 19.89), bluetti(4, 26.52), bluetti(6, 39.78)] },
    });

  it("prices each picked battery option as that battery, never $0", () => {
    const doc = buildProposalDocument({
      proposal: bluettiDesign(),
      pricing: { ...pricing, selected: quote(9669, 19.89) },
      pickPrices: { "pick:1": 11950, "pick:2": 15840 },
      links,
      today,
    });
    expect(doc.options.map((o) => [o.label.split(" · ")[0], o.price])).toEqual([
      ["Option A", 9669],
      ["Option B", 11950],
      ["Option C", 15840],
    ]);
    expect(doc.options.every((o) => o.paybackYears != null)).toBe(true);
  });

  it("shows an option it can't price as no price, not $0", () => {
    const doc = buildProposalDocument({
      proposal: bluettiDesign(),
      pricing: { ...pricing, selected: quote(9669, 19.89) },
      pickPrices: { "pick:1": null, "pick:2": 15840 },
      links,
      today,
    });
    expect(doc.options[1].price).toBeNull();
    expect(doc.options[1].paybackYears).toBeNull();
    expect(doc.options.some((o) => o.price === 0)).toBe(false);
  });

  it("asks the engine for each picked option other than the shown one, with that battery only", () => {
    const reqs = pickOptionRequests(bluettiDesign());
    expect(reqs.map((r) => [r.id, r.kwh, r.products.batteries])).toEqual([
      ["pick:1", 26.52, [{ id: "size:bluetti-3p:3:1x4", qty: 1 }]],
      ["pick:2", 39.78, [{ id: "size:bluetti-3p:3:1x6", qty: 1 }]],
    ]);
  });

  it("still builds without the pricing engine, from the stored price", () => {
    const doc = buildProposalDocument({ proposal: design(), pricing: null, links, today });
    expect(doc.price).toBe(19290);
    expect(doc.options).toEqual([]);
    expect(doc.rebateLines).toEqual([]);
  });

  it("counts cumulative gain after paying for the system", () => {
    const c = cumulativeGain(2000, 10000, 25);
    expect(c[0]).toBeCloseTo(-8000, 0);
    expect(c[24]).toBeGreaterThan(2000 * 25 - 10000);
  });
});

describe("designBatteryKwh", () => {
  it("prefers the energy step size, then items, then the proposal pick", () => {
    expect(designBatteryKwh(design({ batteryCapacityKwh: 13 }))).toBe(13);
    expect(
      designBatteryKwh(
        design({
          items: { ...emptyEquipmentItems(), battery: [{ productId: "b", brand: "BYD", name: "HVM", quantity: 2, ratingLabel: "8.3 kWh" }] },
        }),
      ),
    ).toBeCloseTo(16.6);
    expect(designBatteryKwh(design({ batteryCapacityId: "14.6kwh" }))).toBe(14.6);
  });
});

describe("greetingName", () => {
  it("keeps a title with the name", () => {
    expect(greetingName("Mrs Elham")).toBe("Mrs Elham");
    expect(greetingName("dr. Jane Citizen")).toBe("dr. Citizen");
  });
  it("uses the first name otherwise", () => {
    expect(greetingName("Alex Smith")).toBe("Alex");
    expect(greetingName("  ")).toBe("there");
  });
});

describe("rebate lines", () => {
  it("shows customers the rebate, not the engine's working", () => {
    const p = {
      ...pricing,
      selected: {
        ...pricing.selected,
        stcLines: [
          { label: "Solar STCs: (18.48 kW × 1.382 × 5 yrs) = 127", count: 127, value: 4763 },
          { label: "Battery STCs: ((14 kWh @ 100%) × 6.8) = 119", count: 119, value: 4463 },
        ],
      },
    };
    const doc = buildProposalDocument({ proposal: design({ batteryCapacityKwh: 20 }), pricing: p, links, today });
    expect(doc.rebateLines.map((l) => l.label)).toEqual(["Federal solar rebate (127 STCs)", "Federal battery rebate (119 STCs)"]);
  });
});

describe("existing solar", () => {
  const existingSystem = {
    batteryOnly: true,
    panelCount: 20,
    panelW: 330,
    yearInstalled: 2014,
    panelBrand: "Trina",
    inverterBrand: "Fronius",
    inverterModel: "Primo 5.0",
    inverterKwAc: 5,
    inverterType: "string" as const,
    fitScheme: "premium" as const,
    source: "roof-image" as const,
  };

  it("battery only: prints the existing array and runs savings on it, no new panels", () => {
    const p = { ...design({ batteryCapacityKwh: 13.5 }), existingSystem };
    const doc = buildProposalDocument({ proposal: p, pricing: null, links, today });
    expect(doc.existing?.batteryOnly).toBe(true);
    expect(doc.existing?.line).toBe("20 × 330 W · 6.6 kW");
    expect(doc.panelCount).toBe(20);
    expect(doc.systemKw).toBe(6.6);
    expect(doc.panelLine).toContain("(existing)");
    expect(doc.generationKwh).toBe(estimateSavings(270, 6.6, 13.5).generationKwh);
    expect(doc.existing?.inverterLine).toBe("Fronius Primo 5.0 · string inverter · 5 kW");
    // AC-coupled note, premium tariff warning and age check.
    expect(doc.existing?.notes.join(" ")).toMatch(/AC coupled/);
    expect(doc.existing?.notes.join(" ")).toMatch(/premium feed-in/);
    expect(doc.existing?.notes.join(" ")).toMatch(/12 years old/);
  });

  it("adding panels: new panels stay the headline, the existing system is listed too", () => {
    const p = { ...design({ batteryCapacityKwh: 20 }), existingSystem: { ...existingSystem, batteryOnly: false } };
    const doc = buildProposalDocument({ proposal: p, pricing, links, today });
    expect(doc.existing?.batteryOnly).toBe(false);
    expect(doc.panelCount).toBe(24);
    expect(doc.systemKw).toBe(10.56);
    expect(doc.existing?.kw).toBe(6.6);
  });

  it("no existing system: nothing extra", () => {
    expect(buildProposalDocument({ proposal: design(), pricing, links, today }).existing).toBeNull();
  });
});
