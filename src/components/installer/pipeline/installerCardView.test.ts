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
    expect(v.metrics[0]?.value).toBe("$22,100");
    expect(v.status).toBeNull();
  });

  it("says what's missing instead of inventing it", () => {
    const v = installerCardView({ ...base, address: "12 King St, Belconnen ACT", estimatedValue: null }, "/x");
    expect(v.suburbLine).toBe("Belconnen ACT");
    expect(v.postcodeMissing).toBe(true);
    expect(v.metrics[0]?.value).toBe("—");
    expect(installerCardView({ ...base, address: null }, "/x").suburbLine).toBeNull();
  });
});
