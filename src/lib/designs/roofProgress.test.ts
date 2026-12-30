import { describe, expect, it } from "vitest";
import { ROOF_DRAWN_PCT, roofProgressPct, type RoofStage } from "./roofProgress";

const ORDER: RoofStage[] = ["images", "lines", "reading"];

describe("roofProgressPct", () => {
  it("never goes backwards within a stage or into the next one", () => {
    let last = 0;
    for (const stage of ORDER) {
      for (let s = 0; s <= 300; s += 1) {
        const pct = roofProgressPct(stage, s);
        expect(pct).toBeGreaterThanOrEqual(last);
        last = pct;
      }
    }
  });

  it("stays under the drawn-roof mark however long the AI takes", () => {
    expect(roofProgressPct("reading", 3600)).toBeLessThan(ROOF_DRAWN_PCT);
  });

  it("is well along at the usual minute", () => {
    const pct = roofProgressPct("reading", 65);
    expect(pct).toBeGreaterThan(65);
    expect(pct).toBeLessThan(85);
  });
});
