import { describe, expect, it } from "vitest";
import { energyProfile, billHasProfile } from "./energyProfile";
import { EMPTY_FIGURES } from "./client";

// Ali's job, 21 Dec 2026: bill read by Easylink AI, quote #67 (16.28 kW, 48 kWh, $15,200).
const bill = { ...EMPTY_FIGURES, dailyKwh: 11.3, peakRate: 27.04, supplyCharge: 105.95, totalAmount: 96.84, billDays: 31, nmi: "43114281285", retailer: "AGL" };
const system = {
  source: "quote" as const, quoteNumber: 67, arrayKw: 16.28, batteryKwh: 48, price: 15200,
  batteryMode: "self-consumption" as const, batteryOnly: false,
  assumed: { monthlyBill: 100, gridRatePerKwh: null },
};

describe("energy profile from the bill", () => {
  it("uses the kWh on the bill, not the dollar bill", () => {
    const p = energyProfile(bill, system)!;
    expect(p.bill.yearlyKwh).toBeCloseTo(4125, -1);
    expect(p.assumed!.yearlyKwh).toBeLessThan(p.bill.yearlyKwh);
    expect(p.bill.ratePerKwh).toBeCloseTo(0.2704, 4);
    expect(p.bill.paybackYears).not.toBeNull();
  });

  it("needs daily use and a rate", () => {
    expect(billHasProfile({ ...bill, dailyKwh: null })).toBe(false);
    expect(energyProfile({ ...bill, peakRate: null }, system)).toBeNull();
  });
});
