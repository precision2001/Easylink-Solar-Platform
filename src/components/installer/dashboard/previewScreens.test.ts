import { describe, expect, it } from "vitest";

import { PREVIEW_SCREENS, previewNoticeFor } from "./previewScreens";

describe("previewNoticeFor", () => {
  it("has no sample-data screens left", () => {
    expect(Object.keys(PREVIEW_SCREENS)).toEqual([]);
  });

  it("leaves every installer screen alone", () => {
    for (const live of [
      "/installers/dashboard/home",
      "/installers/dashboard/overview",
      "/installers/dashboard/payouts",
      "/installers/dashboard/solar-designer",
      "/installers/dashboard/plan",
      "/installers/dashboard/campaigns",
      "/installers/dashboard/ai-agents",
      "/installers/dashboard/inbox",
    ]) {
      expect(previewNoticeFor(live)).toBeUndefined();
    }
  });

  it("handles no route", () => {
    expect(previewNoticeFor(null)).toBeUndefined();
  });
});
