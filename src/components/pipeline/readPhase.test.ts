import { describe, expect, it } from "vitest";
import { readPhase } from "./ProjectCard";

describe("readPhase", () => {
  it("reads single and three phase in the usual spellings", () => {
    expect(readPhase("single")).toBe("single");
    expect(readPhase("SINGLE_PHASE")).toBe("single");
    expect(readPhase(1)).toBe("single");
    expect(readPhase("three")).toBe("three");
    expect(readPhase("3-phase")).toBe("three");
    expect(readPhase(3)).toBe("three");
  });
  it("leaves anything else unknown", () => {
    expect(readPhase(null)).toBeNull();
    expect(readPhase("")).toBeNull();
    expect(readPhase("two")).toBeNull();
  });
});

import { sizeLine } from "./ProjectCard";

describe("sizeLine", () => {
  it("shows system size and battery, either alone, or nothing", () => {
    expect(sizeLine(6.6, 13.5)).toBe("6.6 kW · 13.5 kWh");
    expect(sizeLine(6.6, 13.5, true)).toBe("6.6kW · 13.5kWh");
    expect(sizeLine(150000, null)).toBe("150 MW");
    expect(sizeLine(null, 10.6)).toBe("10.6 kWh battery");
    expect(sizeLine(null, null)).toBeNull();
  });
});
