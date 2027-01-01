import { describe, expect, it } from "vitest";
import { planCovers } from "./maintenance-request";

describe("planCovers", () => {
  it("spells out everything a bigger plan carries over", () => {
    expect(planCovers("check")).toHaveLength(4);
    const twice = planCovers("twice");
    expect(twice).toContain("Panel clean");
    expect(twice).toContain("Extra clean before summer");
    expect(twice.some((x) => x.startsWith("Everything in"))).toBe(false);
  });
});
