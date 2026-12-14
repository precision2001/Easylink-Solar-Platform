import { describe, expect, it } from "vitest";
import { compilePack } from "./compile";
import { checkStcPack } from "./engine";
import { fixtureSpv } from "./adapters";

const label = (label: string) => [{ label, confidence: 0.9 }];

describe("compile a pack from document extracts", () => {
  it("returns null when no assignment form has arrived", () => {
    expect(compilePack({ leadId: "job-1", documents: [] })).toBeNull();
  });

  it("blocks a pack whose four solar signatures are missing", async () => {
    const compiled = compilePack({
      leadId: "job-1",
      lead: { customerName: "Alex Morgan", address: "7 Gum Tree Rd, Castle Hill NSW 2154", customerPhone: "0412000111", customerEmail: "alex@example.com" },
      documents: [
        {
          leadId: "job-1",
          aiLabels: label("STC assignment form"),
          aiExtracted: {
            system: "solar",
            customerSignature: "",
            installerSignature: "no",
            designerSignature: "",
            retailerSignature: "unsigned",
            installDate: "2026-01-25",
            postcode: "2154",
            zone: "3",
            panelCount: "38",
            panelWatts: "510",
            ratedKw: "19.38",
            stcCount: "133",
          },
        },
      ],
    });
    expect(compiled).not.toBeNull();
    const report = await checkStcPack(compiled!.pack, { spv: fixtureSpv(compiled!.spvVerified) });
    const signatures = report.checks.find((c) => c.key === "signatures");
    expect(signatures?.result).toBe("fix");
    expect(signatures?.finding).toContain("customer (solar)");
    expect(signatures?.finding).toContain("installer (solar)");
    expect(signatures?.finding).toContain("designer (solar)");
    expect(signatures?.finding).toContain("retailer (solar)");
    expect(report.canSend).toBe(false);
  });
});
