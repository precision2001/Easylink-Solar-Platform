import { describe, expect, it } from "vitest";
import type { InstallerLeadSummary } from "@/lib/installers/leads";
import { installerCardView } from "./installerCardView";

const base: InstallerLeadSummary = {
  id: "l1",
  customerName: "Priya Shah",
  address: "25 Gilbert Street, Colyton NSW 2760, Australia",
  status: "NEW",
  stage: "DESIGNING",
  estimatedValue: 22100,
};

describe("installerCardView", () => {
  it("shows the customer, suburb with postcode and stage colour from the lead", () => {
    const v = installerCardView(base, "/x");
    expect(v.customerName).toBe("Priya Shah");
    expect(v.suburbLine).toBe("Colyton NSW 2760");
    expect(v.postcodeMissing).toBe(false);
    expect(v).toMatchObject({ stageIndex: 3, stageLabel: "Designing", accent: "#A78BFA" });
    expect(v.metrics[1]).toMatchObject({ label: "Estimate", value: "$22,100" });
    // No next action recorded on this lead.
    expect(v.status).toEqual({ tone: "late", label: "No next action" });
  });

  it("says what's missing instead of inventing it", () => {
    const v = installerCardView({ ...base, address: "12 King St, Belconnen ACT", estimatedValue: null }, "/x");
    expect(v.suburbLine).toBe("Belconnen ACT");
    expect(v.postcodeMissing).toBe(true);
    expect(v.metrics[1]?.value).toBe("—");
    expect(installerCardView({ ...base, address: null }, "/x").suburbLine).toBeNull();
  });
});

describe("installerCardView, linked like the Operations card", () => {
  it("uses the next action, roof design and selected quote the list carries", () => {
    const due = new Date(Date.now() + 2 * 86400e3).toISOString();
    const v = installerCardView(
      {
        ...base,
        address: "27 Bowman Avenue Castle Hill 2154",
        nextAction: { id: "t", kind: "CALLBACK", title: "Call back", dueAt: due, overdue: false },
        roofDesign: { status: "READY", systemKw: 16.3 },
        selectedQuote: { status: "SENT", accepted: false, options: 1, totalCents: 1_520_000, systemKw: 16.3, batteryKwh: null },
        quotes: { total: 4, acceptedCents: null },
      } as unknown as InstallerLeadSummary,
      "/x",
    );
    expect(v.suburbLine).toBe("Castle Hill NSW 2154");
    expect(v.metrics.map((m) => m.value)).toEqual(["16.3 kW", "$15,200", "4 in all"]);
    expect(v.metrics[1]?.label).toBe("Selected quote");
    expect(v.nextTitle).toBe("Call back");
  });
});
