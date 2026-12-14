import { describe, expect, it } from "vitest";
import { unsignedDueToday } from "@/lib/installers/unsigned-promo";

const monthly = 165;

describe("unsignedDueToday", () => {
  it("shows $0 when AILAUNCH validates as a free month", () => {
    const due = unsignedDueToday(monthly, "AILAUNCH", {
      available: true,
      valid: true,
      code: "AILAUNCH",
      summary: "First month free",
      discountType: "FREE_MONTHS",
      freeMonths: 1,
      percentOff: null,
    });
    expect(due).toMatchObject({ showAmount: true, dueToday: 0, freeMonths: 1 });
  });

  it("does not present the monthly total as due when the code cannot be checked", () => {
    const due = unsignedDueToday(monthly, "AILAUNCH", { available: false });
    expect(due.showAmount).toBe(false);
    if (!due.showAmount) {
      expect(due.note).toMatch(/free first month/i);
      expect(due.note).toMatch(/sign in/i);
    }
  });

  it("shows the server's rejection instead of a price", () => {
    const due = unsignedDueToday(monthly, "NOPE", {
      available: true,
      valid: false,
      message: "That code is not valid.",
    });
    expect(due).toEqual({ showAmount: false, note: "That code is not valid." });
  });
});
