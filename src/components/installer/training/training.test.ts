import { describe, expect, it } from "vitest";
import { FEATURES } from "./features";
import { LESSON_NAME, STEPS, abnOk } from "./practice-steps";

describe("installer training", () => {
  it("has steps for every lesson, in order", () => {
    expect([...new Set(STEPS.map((s) => s.m))]).toEqual(Object.keys(LESSON_NAME));
  });
  it("draws every step with a button to press", () => {
    for (const s of STEPS) {
      expect(s.v({})).toContain('data-a="ok"');
      if (s.v({}).includes('data-a="no"')) expect(s.no, s.d).toBeTruthy();
    }
  });
  it("has one guide per page", () => {
    expect(new Set(FEATURES.map((f) => f.key)).size).toBe(FEATURES.length);
    for (const f of FEATURES) expect(f.steps.length).toBeGreaterThan(0);
  });
  it("checks ABNs the way the server does", () => {
    expect(abnOk("51 824 753 556")).toBe(true);
    expect(abnOk("51 824 753 557")).toBe(false);
  });
});
