import { describe, expect, it } from "vitest";
import { normalizeMarketplaceMeta } from "@/lib/public/marketplace-leads";

describe("normalizeMarketplaceMeta", () => {
  it("defaults filter hints when meta exists but omits them", () => {
    const meta = normalizeMarketplaceMeta(
      { pagination: { page: 1, limit: 80, total: 0, totalPages: 1 } } as never,
      0,
      { page: 1, limit: 80 },
    );
    expect(meta.filterHints).toEqual({
      buildingTypes: [],
      systemTypes: [],
      cities: [],
    });
    expect(meta.filterHints.buildingTypes).toEqual([]);
  });

  it("keeps hints that were actually returned", () => {
    const meta = normalizeMarketplaceMeta(
      {
        pagination: { page: 1, limit: 24, total: 1, totalPages: 1 },
        filterHints: {
          buildingTypes: ["Tile Roof"],
          systemTypes: ["10kW System"],
          cities: ["Sydney"],
        },
      },
      1,
      {},
    );
    expect(meta.filterHints.cities).toEqual(["Sydney"]);
  });
});
