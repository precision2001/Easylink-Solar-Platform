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
