import { describe, expect, it } from "vitest";
import { unsignedDueToday } from "@/lib/installers/unsigned-promo";
import { quotePublicPromo } from "@/lib/installers/public-promo";

describe("quotePublicPromo", () => {
  it("prices AILAUNCH as nothing due today, and nothing else", () => {
    const quoted = quotePublicPromo({ code: "ailaunch", level: "standard" });
    expect(quoted.status).toBe(200);
    const data = quoted.body.data;
    expect(data).toEqual({
      valid: true,
      code: "AILAUNCH",
      summary: "First month free",
      discountType: "FREE_MONTHS",
      freeMonths: 1,
      percentOff: null,
      dueToday: 0,
    });
    expect(Object.keys(data ?? {}).sort()).toEqual([
      "code",
      "discountType",
      "dueToday",
      "freeMonths",
      "percentOff",
      "summary",
      "valid",
    ]);
    if (data && data.valid) {
      expect(
        unsignedDueToday(165, data.code, {
          available: true,
          valid: true,
          code: data.code,
          summary: data.summary,
          discountType: data.discountType,
          freeMonths: data.freeMonths,
          percentOff: data.percentOff,
        }),
      ).toMatchObject({ showAmount: true, dueToday: 0, freeMonths: 1 });
    }
  });

  it("rejects an unknown code without describing any other offer", () => {
    const quoted = quotePublicPromo({ code: "SECRET50", level: "pro" });
    expect(quoted.body.data).toEqual({ valid: false, message: "That code is not valid." });
    expect(JSON.stringify(quoted.body)).not.toMatch(/AILAUNCH|freeMonths|percent/i);
  });

  it("asks for a level instead of pricing a code against no plan", () => {
    expect(quotePublicPromo({ code: "AILAUNCH", level: "" }).status).toBe(400);
  });
});
