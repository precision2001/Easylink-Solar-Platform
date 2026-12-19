"use client";

import { useMemo, useState } from "react";
import { DrillFigure } from "@/components/shared/DrillFigure";
import type { DrillStart } from "@/lib/drill";
import { useLive } from "@/components/installer/live/useLive";
import { OpsMoreSections, type More } from "./OpsMoreSections";
import { SalesSettingsDialog, type SalesSettings } from "./SalesSettingsDialog";

/**
 * Operations Sales dashboard, top half, on real records. Every figure opens the
 * records it was worked out from (the backend returns the IDs with each figure),
 * then each record back to the first contact and the root.
 */

type Fig = {
  key: string;
  value: number | null;
  unit: "count" | "cents" | "pct" | "days" | "kw" | "kwh";
  records?: { kind: string; ids: string[] };
  num?: { label: string; kind: string; ids: string[] };
  den?: { label: string; kind: string; ids: string[] };
  parts?: { label: string; cents: number }[];
  formula: string;
  missing?: string;
};
type Data = {
  month: string;
  figures: Record<string, Fig>;
  series: { month: string; revenueCents: number; revenueIds: string[]; installs: number; installIds: string[]; profitCents: number | null; profitIds: string[]; profitMissing: number }[];
  more: More;
  settings: SalesSettings;
};

const monthLabel = (ym: string) => new Date(`${ym}-15T00:00:00Z`).toLocaleDateString("en-AU", { month: "long", year: "numeric", timeZone: "UTC" });
const short = (ym: string) => new Date(`${ym}-15T00:00:00Z`).toLocaleDateString("en-AU", { month: "short", timeZone: "UTC" });
const k$ = (c: number) => (Math.abs(c) >= 10_000_000 ? `$${Math.round(c / 100_000)}k` : `$${(c / 100_000).toFixed(1).replace(/\.0$/, "")}k`);
const $ = (c: number) => `${c < 0 ? "−" : ""}$${Math.abs(Math.round(c / 100)).toLocaleString("en-AU")}`;

function show(f: Fig | undefined): string {
  if (!f || f.value == null) return "—";
  const v = f.value;
  switch (f.unit) {
    case "cents": return k$(v);
    case "pct": return `${(v * 100).toFixed(1).replace(/\.0$/, "")}%`;
    case "days": return `${Math.round(v)} days`;
    case "kw": return `${v.toFixed(1)} kW`;
    case "kwh": return `${v.toFixed(1)} kWh`;
    default: return String(v);
  }
}

function drillOf(title: string, f: Fig | undefined): DrillStart | null {
  if (!f) return null;
  const tabs = f.num && f.den
    ? [{ label: f.num.label, kind: f.num.kind, ids: f.num.ids }, { label: f.den.label, kind: f.den.kind, ids: f.den.ids }]
    : f.records ? [{ label: "Records", kind: f.records.kind, ids: f.records.ids }] : [];
  if (!tabs.length && !f.missing) return null;
  return { type: "figure", title, value: show(f), formula: f.formula, tabs, parts: f.parts, missing: f.missing };
}

function lastMonths(n: number) {
  const out: string[] = [];
  const now = new Date();
  for (let i = 0; i < n; i++) {
    const d = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - i, 15));
    out.push(d.toISOString().slice(0, 7));
  }
  return out;
}

export function OpsSalesLive() {
  const months = useMemo(() => lastMonths(12), []);
  const [month, setMonth] = useState(months[0]!);
  const [measure, setMeasure] = useState<"rev" | "pro" | "ins">("rev");
  const [editing, setEditing] = useState(false);
  const [nonce, setNonce] = useState(0);
  const { data, error, settled } = useLive<Data>(`/api/admin/drill/ops-sales?month=${month}&v=${nonce}`);
  const f = data?.figures ?? {};
  const F = ({ k, title, className = "" }: { k: string; title: string; className?: string }) => (
    <DrillFigure start={drillOf(title, f[k])} className={className}>{show(f[k])}</DrillFigure>
  );

  const series = data?.series ?? [];
  const vals = series.map((s) => (measure === "rev" ? s.revenueCents : measure === "pro" ? s.profitCents ?? 0 : s.installs));
  const idsOf = (s: Data["series"][number]) => (measure === "rev" ? s.revenueIds : measure === "pro" ? s.profitIds : s.installIds);
  const kindOf = measure === "ins" ? "lead" : "quote";
  const lab = measure === "rev" ? "Revenue" : measure === "pro" ? "Profit" : "Installs";
  const show$ = (n: number) => (measure === "ins" ? String(n) : k$(n));
  const missingProfit = series.reduce((a, s) => a + (s.profitMissing ?? 0), 0);
  const max = Math.max(1, ...vals);
  const total = vals.reduce((a, b) => a + b, 0);

  return (
    <div className="flex min-h-full flex-col">
      <header className="flex flex-wrap items-center gap-3 border-b border-[#E3E8EF] bg-white px-8 py-3.5">
        <nav aria-label="Breadcrumb" className="flex-grow text-[13px] text-[#5B6B80]">
          <span className="font-semibold text-[#0F172A]">Sales dashboard</span>
        </nav>
        <span className="text-[12px] text-[#475569]">From live records · click any figure to see what it’s made of</span>
      </header>

      <div className="mx-auto flex w-full max-w-[1400px] flex-col gap-4 px-8 py-6 pb-14">
        <div className="flex flex-wrap items-end gap-2.5">
          <div className="flex-grow">
            <h1 className="m-0 font-source-sans text-[28px] font-bold text-[#0F172A]">Sales dashboard</h1>
            <p className="mt-1 text-[13px] text-[#5B6B80]">EasyLink Operations · all installers and customers · {monthLabel(month)}</p>
          </div>
          <label className="flex items-center gap-2 text-[13px] text-[#475569]">
            Month
            <select value={month} onChange={(e) => setMonth(e.target.value)} className="h-10 rounded-[10px] border border-[#CBD5E1] bg-white px-2.5 text-[13px] text-[#0F172A]">
              {months.map((m) => <option key={m} value={m}>{monthLabel(m)}</option>)}
            </select>
          </label>
          <button type="button" onClick={() => setEditing(true)} className="h-10 rounded-[10px] border border-[#CBD5E1] bg-white px-3 text-[13px] font-semibold text-[#0F172A]" data-hint="Chance of closing for each stage, and the quarter target. Used by the weighted pipeline and the forecast. Every change is recorded.">
            Sales settings
          </button>
        </div>
        {editing && data && <SalesSettingsDialog initial={data.settings} onClose={() => setEditing(false)} onSaved={() => { setEditing(false); setNonce((n) => n + 1); }} />}

        {error && <p className="rounded-xl bg-[#FEE2E2] px-4 py-3 text-[13px] text-[#7F1D1D]">{error}</p>}
        {!settled && <p className="text-[13px] text-[#5A6478]">Loading…</p>}

        {data && (
          <>
            <section aria-label="Pipeline overview" className="flex flex-col gap-3.5 rounded-[16px] p-[18px_20px] text-[#3B1D00]" style={{ background: "linear-gradient(90deg, #FFE866, #F68A0A)" }}>
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                <div className="flex flex-col gap-0.5">
                  <span className="text-[11px] font-bold uppercase tracking-[0.06em]">Active deals</span>
                  <strong className="font-source-sans text-[30px]"><F k="activeDeals" title="Active deals" /></strong>
                  <span className="text-[12px]"><F k="proposalsOut" title="Proposals out" /> proposals out · <F k="proposalsOutValue" title="Value of proposals out" /></span>
                </div>
                <div className="flex flex-col gap-0.5">
                  <span className="text-[11px] font-bold uppercase tracking-[0.06em]">Win rate</span>
                  <strong className="font-source-sans text-[30px]"><F k="winRate" title="Win rate this quarter" /></strong>
                  <span className="text-[12px]">Quotes decided this quarter</span>
                </div>
                <div className="flex flex-col gap-0.5">
                  <span className="text-[11px] font-bold uppercase tracking-[0.06em]">Avg cycle</span>
                  <strong className="font-source-sans text-[30px]"><F k="avgCycle" title="Average cycle" /></strong>
                  <span className="text-[12px]">Lead to install</span>
                </div>
                <div className="flex flex-col gap-0.5">
                  <span className="text-[11px] font-bold uppercase tracking-[0.06em]">Installers</span>
                  <strong className="font-source-sans text-[30px]"><F k="installers" title="Installer businesses" /></strong>
                  <span className="text-[12px]">Businesses in the portal</span>
                </div>
              </div>
              <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-6">
                {([["staffSeats", "Staff accounts"], ["stcApproved", "STC claims submitted"], ["avgSystem", "Avg system"], ["installsWeek", "Installs, last 7 days"], ["avgBattery", "Avg battery"], ["conversion", "Lead → paid"]] as const).map(([k, l]) => (
                  <div key={k} className="flex flex-col gap-0.5 rounded-[10px] bg-white/55 p-2">
                    <span className="text-[10px] font-bold uppercase tracking-[0.06em]">{l}</span>
                    <strong className="text-[15px]"><F k={k} title={l} /></strong>
                  </div>
                ))}
              </div>
            </section>

            <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
              {([
                ["pipelineWeighted", "Pipeline value · weighted", ""],
                ["conversion", "Conversion rate", f.conversion?.num && f.conversion.den ? `${f.conversion.num.ids.length} of ${f.conversion.den.ids.length} leads in ${short(month)}` : ""],
                ["avgCycle", "Average cycle", f.cycleDelta?.value != null ? `${f.cycleDelta.value <= 0 ? "▼" : "▲"} ${Math.abs(Math.round(f.cycleDelta.value))} days vs last quarter` : "No installs last quarter to compare"],
                ["avgSystem", "Average system size", "All installed jobs"],
                ["avgDeal", "Average deal size", "Accepted this month, inc GST"],
                ["netProfit", `Net profit · ${short(month)}`, f.netProfit?.missing ?? "Revenue − equipment − installer − other costs"],
                ["installsMonth", "Installs this month", "Installation completed"],
                ["proposalsOut", "Pending proposals", ""],
              ] as const).map(([k, l, s]) => (
                <div key={`${k}:${l}`} className="flex flex-col gap-0.5 rounded-[14px] border border-[#E3E8EF] bg-white p-3.5">
                  <span className="text-[12px] font-semibold text-[#475569]">{l}</span>
                  <strong className="font-source-sans text-[26px] text-[#0F172A]"><F k={k} title={l} /></strong>
                  <span className="text-[12px] font-semibold text-[#475569]">
                    {k === "proposalsOut" ? <><F k="viewedToday" title="Proposals opened today" /> opened today</> : k === "pipelineWeighted" ? <><F k="pipelineUnweighted" title="Pipeline value, unweighted" /> unweighted{data.settings.suggested ? " · suggested chances" : ""}</> : s}
                  </span>
                </div>
              ))}
            </div>

            <section className="flex flex-col gap-2 rounded-[14px] border border-[#E3E8EF] bg-white p-[18px]">
              <div className="flex flex-wrap items-center gap-2.5">
                <h2 className="m-0 flex-grow text-[16px] font-bold text-[#0F172A]">Monthly performance</h2>
                <div role="group" aria-label="Measure" className="flex gap-1 rounded-[10px] bg-[#F1F5F9] p-1">
                  {([["rev", "Revenue"], ["pro", "Profit"], ["ins", "Installs"]] as const).map(([v, l]) => (
                    <button key={v} type="button" aria-pressed={measure === v} onClick={() => setMeasure(v)}
                      className="h-[34px] rounded-[8px] px-3 text-[13px] font-semibold" style={{ background: measure === v ? "#0B1A2E" : "transparent", color: measure === v ? "#FFFFFF" : "#475569" }}>
                      {l}
                    </button>
                  ))}
                </div>
              </div>
              <div className="flex items-baseline gap-2.5">
                <strong className="font-source-sans text-[28px] text-[#0F172A]">
                  <DrillFigure start={{ type: "figure", title: `${lab}, 6 months`, value: show$(total), formula: measure === "rev" ? "Quotes accepted in the six months shown, what the customer pays (inc GST)." : measure === "pro" ? "Profit saved from Deal financials on quotes accepted in the six months shown." : "Installations completed in the six months shown.", tabs: [{ label: "Records", kind: kindOf, ids: series.flatMap(idsOf) }], missing: measure === "pro" && missingProfit ? `${missingProfit} accepted quote${missingProfit === 1 ? "" : "s"} not saved yet; they are saved every 30 minutes.` : undefined }}>
                    {show$(total)}
                  </DrillFigure>
                </strong>
                <span className="text-[13px] text-[#475569]">{measure === "rev" ? "accepted quotes, inc GST" : measure === "pro" ? "profit saved on accepted quotes, ex GST" : "installs"}, {series[0] ? short(series[0].month) : ""}–{short(month)}</span>
              </div>
              <div className="flex h-[230px] items-end gap-4 border-b border-[#CBD5E1] px-2">
                {series.map((s, i) => (
                  <div key={s.month} className="flex h-full flex-1 flex-col items-center justify-end gap-0.5">
                    <DrillFigure
                      className="text-[12px] font-semibold text-[#334155]"
                      start={{ type: "figure", title: `${lab}, ${monthLabel(s.month)}`, value: show$(vals[i]!), formula: measure === "rev" ? "Quotes accepted this month." : measure === "pro" ? "Profit saved on quotes accepted this month." : "Installations completed this month.", tabs: [{ label: "Records", kind: kindOf, ids: idsOf(s) }], missing: measure === "pro" && s.profitMissing ? `${s.profitMissing} accepted this month not saved yet.` : undefined }}
                    >
                      {show$(vals[i]!)}
                    </DrillFigure>
                    <span className="w-full max-w-[44px] rounded-t-[4px] bg-[#F68A0A]" style={{ height: `${Math.max(3, Math.round((vals[i]! / max) * 180))}px` }} />
                  </div>
                ))}
              </div>
              <div className="flex gap-4 px-2">
                {series.map((s) => <span key={s.month} className="flex-1 text-center text-[12px] text-[#5B6B80]">{short(s.month)}</span>)}
              </div>
            </section>
            <OpsMoreSections more={data.more} monthName={monthLabel(month)} />
          </>
        )}
      </div>
    </div>
  );
}
