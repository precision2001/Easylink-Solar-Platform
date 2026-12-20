/**
 * Savings the portals show for a design: on the customer's real use from their
 * power bill when the server has worked it out (billSavings), otherwise the
 * design estimate. The proposal, its PDF and the shared design page keep the
 * design estimate (estimatedSavings) and do not use this.
 */
export type BillProfile = {
  dailyKwh: number;
  yearlyKwh: number;
  ratePerKwh: number;
  supplyPerDay: number | null;
  monthlyBillNow: number;
  newMonthlyBill: number;
  yearlySavings: number;
  paybackYears: number | null;
  net25: number | null;
  price: number | null;
  source?: "quote" | "design";
  quoteNumber?: number | null;
};

type WithSavings = { estimatedSavings?: number | null; billSavings?: number | null };

/** $ a year: from the bill when known, else the design estimate. */
export function savingsFor(d: WithSavings | null | undefined): number {
  if (!d) return 0;
  if (typeof d.billSavings === "number" && d.billSavings > 0) return d.billSavings;
  return typeof d.estimatedSavings === "number" ? d.estimatedSavings : 0;
}

/** True when the savings shown come from the customer's power bill. */
export function savingsFromBill(d: WithSavings | null | undefined): boolean {
  return !!d && typeof d.billSavings === "number" && d.billSavings > 0;
}
