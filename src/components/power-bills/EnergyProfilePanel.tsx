"use client";

import { energyProfile, type QuotedSystem } from "@/lib/power-bills/energyProfile";
import type { BillFigures } from "@/lib/power-bills/client";

/**
 * The customer's energy profile from their power bill, and the savings and
 * payback it gives on the system they were quoted. Shown in the customer,
 * installer and Ops portals under the bill. The proposal is not changed.
 */
const aud = (n: number) => `${n < 0 ? "-" : ""}$${Math.round(Math.abs(n)).toLocaleString("en-AU")}`;
const bill$ = (n: number) => (n < 0 ? `${aud(-n)} credit` : aud(n));
const yrs = (n: number | null) => (n == null ? "—" : `${n.toFixed(1)} yrs`);

export function EnergyProfilePanel({ bill, system, forCustomer }: { bill: BillFigures; system: QuotedSystem | null | undefined; forCustomer: boolean }) {
  if (!system) return null;
  const p = energyProfile(bill, system);
  if (!p) return null;
  const b = p.bill;
  const a = p.assumed;
  const basis = system.source === "quote" && system.quoteNumber ? `quote Q-${String(system.quoteNumber).padStart(6, "0")}` : "the saved design";
  const rows: { label: string; now: string; before: string | null; better?: boolean }[] = [
    { label: "Daily use", now: `${b.dailyKwh.toFixed(1)} kWh`, before: a ? `${a.dailyKwh.toFixed(1)} kWh` : null },
    { label: "Yearly use", now: `${b.yearlyKwh.toLocaleString("en-AU")} kWh`, before: a ? `${a.yearlyKwh.toLocaleString("en-AU")} kWh` : null },
    { label: "Usage rate", now: `${(b.ratePerKwh * 100).toFixed(2)} c/kWh`, before: a ? `${(a.ratePerKwh * 100).toFixed(2)} c/kWh` : null },
    { label: "Bill today, a month", now: aud(b.monthlyBill), before: a ? aud(a.monthlyBill) : null },
    { label: "Savings, first year", now: aud(b.yearlySavings), before: a ? aud(a.yearlySavings) : null, better: !!a && b.yearlySavings > a.yearlySavings },
    { label: "Bill with the system, a month", now: bill$(b.newMonthlyBill), before: a ? bill$(a.newMonthlyBill) : null },
    { label: "Payback", now: yrs(b.paybackYears), before: a ? yrs(a.paybackYears) : null, better: !!a && b.paybackYears != null && a.paybackYears != null && b.paybackYears < a.paybackYears },
    { label: "Net savings over 25 years", now: b.net25 == null ? "—" : aud(b.net25), before: a ? (a.net25 == null ? "—" : aud(a.net25)) : null, better: !!a && (b.net25 ?? 0) > (a.net25 ?? 0) },
  ];
  return (
    <div className="flex flex-col gap-2 rounded-[12px] border border-[#E3E8EF] bg-[#F7F9FC] p-3.5" aria-label="Energy profile from the power bill">
      <div className="flex flex-wrap items-baseline gap-x-2">
        <h3 className="m-0 font-source-sans text-[16px] font-bold" data-hint="Worked out from the usage, rate and supply charge on the power bill, with the same savings model as the proposal.">
          {forCustomer ? "Your energy profile" : "Energy profile from the bill"}
        </h3>
        <span className="text-[12.5px] text-[#5B6B80]">
          {system.arrayKw > 0 ? `${Number(system.arrayKw.toFixed(2))} kW solar` : ""}{system.arrayKw > 0 && system.batteryKwh > 0 ? " + " : ""}{system.batteryKwh > 0 ? `${Number(system.batteryKwh.toFixed(2))} kWh battery` : ""}{system.price ? ` · ${aud(system.price)}` : ""} · from {basis}
        </span>
      </div>
      <table className="w-full border-collapse text-[13.5px]">
        <thead>
          <tr className="text-left text-[12px] text-[#5B6B80]">
            <th className="py-1 font-semibold"> </th>
            <th className="py-1 font-semibold">{forCustomer ? "From your bill" : "From the bill"}</th>
            {a && <th className="py-1 font-semibold" data-hint="The figures the design was worked out on before the bill: the bill amount typed in the designer and the default rates.">Design estimate</th>}
          </tr>
        </thead>
        <tbody>
          {rows.map((r) => (
            <tr key={r.label} className="border-t border-[#E3E8EF]">
              <td className="py-1.5 pr-2 text-[#334155]">{r.label}</td>
              <td className={`py-1.5 pr-2 font-semibold ${r.better ? "text-[#0A6B3D]" : ""}`}>{r.now}</td>
              {a && <td className="py-1.5 text-[#5B6B80]">{r.before}</td>}
            </tr>
          ))}
        </tbody>
      </table>
      <p className="m-0 text-[12px] leading-snug text-[#5B6B80]">
        {forCustomer
          ? "An estimate on your real use, for the same system and price. Your proposal and its price stay as sent."
          : "Estimate on the customer's real use, same system and price. The proposal is unchanged."}
      </p>
    </div>
  );
}
