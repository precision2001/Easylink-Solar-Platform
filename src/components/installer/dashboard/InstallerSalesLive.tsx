"use client";

import { useEffect, useState } from "react";
import { DrillFigure, figure } from "@/components/shared/DrillFigure";
import type { DrillStart } from "@/lib/drill";

/**
 * Installer Portal: Sales dashboard on real data. Pipeline by stage, results
 * for a chosen period, speed, a six-month trend, where leads come from and why
 * they're lost. Owners and sales see the whole team.
 */

type Report = {
  pipeline: { stage: string; count: number; valueCents: number }[];
  openLeads: number;
  pipelineValueCents: number;
  totals: {
    leads: number; quotesSent: number; accepted: number; winRate: number | null; acceptedCents: number;
    averageSaleCents: number | null; depositsPaid: number; averageKw: number | null; pricePerWattCents: number | null;
  };
  speed: { medianDaysLeadToQuote: number | null; medianDaysQuoteToAccept: number | null };
  byMonth: { month: string; leads: number; accepted: number; acceptedCents: number }[];
  bySource: { source: string; leads: number; won: number }[];
  lostReasons: { reason: string; count: number }[];
  records?: {
    sold: string[]; quotesSent: string[]; depositsPaid: string[]; soldWithKw: string[]; openLeads: string[]; pipelineQuotes: string[];
    byStage: Record<string, string[]>; periodLeads: string[]; byMonth: Record<string, string[]>; bySource: Record<string, string[]>; lostReasons: Record<string, string[]>;
  };
};

const STAGE: Record<string, string> = {
  NEW_LEAD: "New lead", APPOINTMENT: "Appointment", SITE_ASSESSMENT: "Site assessment", DESIGNING: "Designing",
  PROPOSAL_SENT: "Proposal sent", DEPOSIT_PAID: "Deposit paid", INSTALLING: "Installing", PAYMENT_COMPLETED: "Payment completed",
};
const PERIODS = [["7", "7 days"], ["30", "30 days"], ["90", "90 days"], ["365", "12 months"]] as const;
const money = (c: number | null) => (c == null ? "—" : "$" + Math.round(c / 100).toLocaleString("en-AU"));
const monthName = (m: string) => new Date(`${m}-15T00:00:00Z`).toLocaleDateString("en-AU", { month: "short", timeZone: "UTC" });

export function InstallerSalesLive() {
  const [days, setDays] = useState<string>("30");
  const [r, setR] = useState<Report | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    setR(null);
    setError(null);
    const to = new Date();
    const from = new Date(to.getTime() - Number(days) * 86_400_000);
    fetch(`/api/installers/reports/sales?from=${from.toISOString()}&to=${to.toISOString()}`, { cache: "no-store" })
      .then(async (res) => {
        const b = await res.json().catch(() => ({}));
        if (!res.ok) throw new Error(b?.message || `Request failed (${res.status})`);
        setR(b.data as Report);
      })
      .catch((e: unknown) => setError(e instanceof Error ? e.message : "Couldn't load the sales report"));
  }, [days]);

  const rec = r?.records;
  const maxStage = Math.max(1, ...(r?.pipeline.map((p) => p.count) ?? [1]));
  const maxMonth = Math.max(1, ...(r?.byMonth.map((m) => m.acceptedCents) ?? [1]));

  return (
    <div className="mx-auto flex max-w-[1180px] flex-col gap-4 px-6 py-6 pb-14 text-[#0B1324]">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <div className="text-[12px] font-extrabold uppercase tracking-[.14em] text-[#5A6478]">Sales &amp; customers</div>
          <h1 className="m-0 mt-1 text-[28px] font-bold tracking-tight">Sales dashboard</h1>
          <p className="m-0 mt-1 text-[13.5px] text-[#39445A]">From your real leads and quotes.</p>
        </div>
        <div className="flex gap-1.5">
          {PERIODS.map(([v, l]) => (
            <button key={v} type="button" onClick={() => setDays(v)}
              className={`h-8 rounded-full border px-3 text-[12.5px] font-bold ${days === v ? "border-[#0B1A2E] bg-[#0B1A2E] text-white" : "border-[#DCE2EE] bg-white text-[#39445A]"}`}>
              {l}
            </button>
          ))}
        </div>
      </div>
      {error && <p className="rounded-xl bg-[#FEE2E2] px-4 py-3 text-[13px] text-[#7F1D1D]">{error}</p>}
      {!r && !error && <p className="text-[13px] text-[#5A6478]">Loading…</p>}
      {r && (
        <>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {([
              ["Sold", money(r.totals.acceptedCents), `${r.totals.accepted} accepted quote${r.totals.accepted === 1 ? "" : "s"}`,
                figure("Sold", money(r.totals.acceptedCents), "Quotes accepted in this period, what the customer pays.", "quote", rec?.sold)],
              ["Win rate", r.totals.winRate == null ? "—" : `${r.totals.winRate}%`, `${r.totals.quotesSent} quotes sent`,
                rec ? { type: "figure", title: "Win rate", value: r.totals.winRate == null ? "—" : `${r.totals.winRate}%`, formula: "Quotes accepted in this period ÷ quotes sent in this period.", tabs: [{ label: "Accepted", kind: "quote", ids: rec.sold }, { label: "Sent", kind: "quote", ids: rec.quotesSent }] } : null],
              ["Average sale", money(r.totals.averageSaleCents), r.totals.averageKw ? `${r.totals.averageKw} kW average` : "No sales yet",
                figure("Average sale", money(r.totals.averageSaleCents), "Average of the quotes accepted in this period.", "quote", rec?.sold)],
              ["Open pipeline", money(r.pipelineValueCents), `${r.openLeads} open leads`,
                rec ? { type: "figure", title: "Open pipeline", value: money(r.pipelineValueCents), formula: "The latest quote on every open lead, added up.", tabs: [{ label: "Quotes", kind: "quote", ids: rec.pipelineQuotes }, { label: "Open leads", kind: "lead", ids: rec.openLeads }] } : null],
            ] as [string, string, string, DrillStart | null][]).map(([k, v, s, d]) => (
              <div key={k} className="rounded-2xl border border-[#DCE2EE] bg-white px-4 py-3">
                <div className="text-[12px] font-semibold text-[#5A6478]">{k}</div>
                <div className="text-[24px] font-extrabold"><DrillFigure start={d}>{v}</DrillFigure></div>
                <div className="text-[11.5px] text-[#5A6478]">{s}</div>
              </div>
            ))}
          </div>
          <div className="grid gap-4 lg:grid-cols-2">
            <section className="rounded-2xl border border-[#DCE2EE] bg-white p-4">
              <h2 className="m-0 text-[15px] font-bold">Pipeline now</h2>
              <ul className="m-0 mt-3 flex list-none flex-col gap-2 p-0">
                {r.pipeline.map((p) => (
                  <li key={p.stage} className="grid grid-cols-[130px_1fr_90px] items-center gap-2 text-[12.5px]">
                    <span>{STAGE[p.stage] ?? p.stage}</span>
                    <span className="h-3 rounded-full bg-[#EEF1F7]">
                      <span className="block h-3 rounded-full bg-[#F68A0A]" style={{ width: `${(p.count / maxStage) * 100}%` }} />
                    </span>
                    <span className="text-right"><DrillFigure start={figure(STAGE[p.stage] ?? p.stage, String(p.count), "Open leads at this stage now.", "lead", rec?.byStage[p.stage])}><b>{p.count}</b></DrillFigure> · {money(p.valueCents)}</span>
                  </li>
                ))}
              </ul>
            </section>
            <section className="rounded-2xl border border-[#DCE2EE] bg-white p-4">
              <h2 className="m-0 text-[15px] font-bold">Sold by month</h2>
              <div className="mt-3 flex h-[170px] items-end gap-3">
                {r.byMonth.map((m) => (
                  <div key={m.month} className="flex flex-1 flex-col items-center gap-1 text-[11px]">
                    <span className="font-bold">{m.acceptedCents ? <DrillFigure start={figure(`Sold in ${monthName(m.month)}`, money(m.acceptedCents), "Quotes accepted this month.", "quote", rec?.byMonth[m.month])}>{money(m.acceptedCents)}</DrillFigure> : ""}</span>
                    <span className="w-full rounded-t-md bg-[#0B1A2E]" style={{ height: `${Math.max(2, (m.acceptedCents / maxMonth) * 120)}px` }} title={`${m.accepted} sold, ${m.leads} new leads`} />
                    <span className="text-[#5A6478]">{monthName(m.month)}</span>
                  </div>
                ))}
              </div>
            </section>
          </div>
          <div className="grid gap-4 lg:grid-cols-3">
            <section className="rounded-2xl border border-[#DCE2EE] bg-white p-4 text-[13px]">
              <h2 className="m-0 text-[15px] font-bold">This period</h2>
              <dl className="m-0 mt-2 grid grid-cols-[1fr_auto] gap-y-1.5">
                <dt>New leads</dt><dd className="m-0 font-bold"><DrillFigure start={figure("New leads", String(r.totals.leads), "Leads created in this period.", "lead", rec?.periodLeads)}>{r.totals.leads}</DrillFigure></dd>
                <dt>Deposits paid</dt><dd className="m-0 font-bold"><DrillFigure start={figure("Deposits paid", String(r.totals.depositsPaid), "Quotes whose deposit was paid in this period.", "quote", rec?.depositsPaid)}>{r.totals.depositsPaid}</DrillFigure></dd>
                <dt>Price per watt</dt><dd className="m-0 font-bold">{r.totals.pricePerWattCents == null ? "—" : `$${(r.totals.pricePerWattCents / 100).toFixed(2)}`}</dd>
                <dt>Lead to first quote</dt><dd className="m-0 font-bold">{r.speed.medianDaysLeadToQuote == null ? "—" : `${r.speed.medianDaysLeadToQuote} days`}</dd>
                <dt>Quote to accepted</dt><dd className="m-0 font-bold">{r.speed.medianDaysQuoteToAccept == null ? "—" : `${r.speed.medianDaysQuoteToAccept} days`}</dd>
              </dl>
              <p className="m-0 mt-2 text-[11.5px] text-[#5A6478]">Speeds are medians across all your quotes.</p>
            </section>
            <section className="rounded-2xl border border-[#DCE2EE] bg-white p-4 text-[13px]">
              <h2 className="m-0 text-[15px] font-bold">Where leads came from</h2>
              {r.bySource.length === 0 ? <p className="text-[#5A6478]">No new leads this period.</p> : (
                <table className="mt-2 w-full border-collapse">
                  <thead><tr className="text-left text-[10.5px] uppercase tracking-[.08em] text-[#5A6478]"><th className="py-1">Source</th><th className="py-1 text-right">Leads</th><th className="py-1 text-right">Won</th></tr></thead>
                  <tbody>{r.bySource.map((s) => <tr key={s.source} className="border-t border-[#EEF1F7]"><td className="py-1">{s.source}</td><td className="py-1 text-right"><DrillFigure start={figure(s.source, String(s.leads), "Leads from this source in this period.", "lead", rec?.bySource[s.source])}>{s.leads}</DrillFigure></td><td className="py-1 text-right">{s.won}</td></tr>)}</tbody>
                </table>
              )}
            </section>
            <section className="rounded-2xl border border-[#DCE2EE] bg-white p-4 text-[13px]">
              <h2 className="m-0 text-[15px] font-bold">Why leads were lost</h2>
              {r.lostReasons.length === 0 ? <p className="text-[#5A6478]">None lost this period.</p> : (
                <ul className="m-0 mt-2 list-none p-0">
                  {r.lostReasons.map((l) => <li key={l.reason} className="flex justify-between border-t border-[#EEF1F7] py-1 first:border-t-0"><span>{l.reason}</span><b><DrillFigure start={figure(`Lost: ${l.reason}`, String(l.count), "Leads lost for this reason in this period.", "lead", rec?.lostReasons[l.reason])}>{l.count}</DrillFigure></b></li>)}
                </ul>
              )}
            </section>
          </div>
        </>
      )}
    </div>
  );
}
