"use client";

import { DrillFigure } from "@/components/shared/DrillFigure";
import type { DrillStart } from "@/lib/drill";

/**
 * The lower half of the Operations Sales dashboard, on live records. Every
 * number opens the records it counts.
 */

type Ids = { kind: string; ids: string[] };
export type More = {
  funnel: { stage: string; count: number; records: Ids }[];
  stc: { status: string; count: number; records: Ids }[];
  team: { name: string; leads: Ids; won: Ids; soldCents: number }[];
  installers: { name: string; installs: Ids; rating: number | null; reviews: Ids }[];
  activity: { at: string; type: string; summary: string; link: { kind: string; id: string } | null }[];
  followUps: { label: string; records: Ids }[];
  sources: { source: string; leads: Ids; paid: Ids }[];
  regions: { region: string; installs: Ids; avgKw: number | null; valueCents: number }[];
  forecast: { won: Ids; wonCents: number; weighted: Ids; weightedCents: number; forecastCents: number; targetCents: number | null; suggestedChances: boolean };
  satisfaction: { rating: number | null; reviews: Ids; count: number };
  efficiency: { avgInstallDays: number | null; measured: Ids; weeks: { from: string; to: string; installs: Ids }[] };
  cash: {
    invoicesDue: Ids; invoicesDueCents: number; overdue: Ids; overdueCents: number; payoutsWaiting: Ids; payoutsWaitingCents: number;
    payoutInstallers: number; depositRate: number | null; depositNum: Ids; depositDen: Ids; daysToPay: number | null;
  };
};

const STAGE: Record<string, string> = {
  NEW_LEAD: "New lead", APPOINTMENT: "Appointment", SITE_ASSESSMENT: "Site assessment", DESIGNING: "Designing",
  PROPOSAL_SENT: "Proposal sent", DEPOSIT_PAID: "Deposit paid", INSTALLING: "Installing", PAYMENT_COMPLETED: "Payment completed",
};
const STC_NAME: Record<string, [string, string, string]> = {
  waiting: ["Waiting", "Claim not lodged yet", "#94A3B8"],
  submitted: ["Submitted", "Lodged, waiting on approval", "#1976D2"],
  done: ["Closed", "Finished", "#166534"],
};
const k$ = (c: number) => (Math.abs(c) >= 10_000_000 ? `$${Math.round(c / 100_000)}k` : `$${(c / 100_000).toFixed(1).replace(/\.0$/, "")}k`);
const day = (iso: string) => new Date(iso).toLocaleDateString("en-AU", { day: "numeric", month: "short", timeZone: "Australia/Sydney" });
const when = (iso: string) => new Date(iso).toLocaleString("en-AU", { day: "numeric", month: "short", hour: "numeric", minute: "2-digit", timeZone: "Australia/Sydney" });

const fig = (title: string, value: string, formula: string, r: Ids | Ids[], labels?: string[], missing?: string): DrillStart => ({
  type: "figure", title, value, formula, missing,
  tabs: (Array.isArray(r) ? r : [r]).map((x, i) => ({ label: labels?.[i] ?? "Records", kind: x.kind, ids: x.ids })),
});

function Panel({ title, note, children }: { title: string; note?: string; children: React.ReactNode }) {
  return (
    <section className="flex flex-col gap-2 rounded-[14px] border border-[#E3E8EF] bg-white p-[18px]">
      <div className="flex flex-wrap items-baseline gap-2">
        <h2 className="m-0 flex-grow text-[16px] font-bold text-[#0F172A]">{title}</h2>
        {note && <span className="text-[12px] text-[#5B6B80]">{note}</span>}
      </div>
      {children}
    </section>
  );
}
const None = ({ children }: { children: React.ReactNode }) => <p className="m-0 text-[13px] text-[#5B6B80]">{children}</p>;

export function OpsMoreSections({ more, monthName }: { more: More; monthName: string }) {
  const fmax = Math.max(1, ...more.funnel.map((f) => f.count));
  const wmax = Math.max(1, ...more.efficiency.weeks.map((w) => w.installs.ids.length));
  const paidFunnel = more.funnel.find((f) => f.stage === "PAYMENT_COMPLETED")?.count ?? 0;
  const c = more.cash;
  const f = more.forecast;

  return (
    <>
      <div className="grid items-start gap-4" style={{ gridTemplateColumns: "repeat(auto-fit, minmax(min(420px, 100%), 1fr))" }}>
        <Panel title="Sales funnel · 8 stages" note="Every lead at each stage now (lost and spam left out)">
          {more.funnel.map((s) => (
            <div key={s.stage} className="flex items-center gap-2.5 text-[13px]">
              <span className="w-[130px] text-[#475569]">{STAGE[s.stage] ?? s.stage}</span>
              <span className="h-5 flex-grow rounded-[4px] bg-[#F1F5F9]"><span className="block h-full rounded-[4px] bg-[#1976D2]" style={{ width: `${Math.max(2, Math.round((s.count / fmax) * 100))}%` }} /></span>
              <strong className="w-12 text-right"><DrillFigure start={fig(`${STAGE[s.stage]} now`, String(s.count), "Leads at this stage now, not lost or spam.", s.records)}>{s.count}</DrillFigure></strong>
            </div>
          ))}
          <span className="text-[12px] text-[#475569]">{paidFunnel} fully paid of {more.funnel.reduce((a, b) => a + b.count, 0)} leads in the funnel.</span>
        </Panel>

        <Panel title="STC claim pipeline" note="Manual submissions of kind STC claim">
          <div className="grid grid-cols-3 gap-2">
            {more.stc.map((s) => {
              const [n, d, col] = STC_NAME[s.status] ?? [s.status, "", "#94A3B8"];
              return (
                <div key={s.status} className="flex flex-col gap-0.5 rounded-[12px] bg-[#F8FAFC] p-3" style={{ borderTop: `4px solid ${col}` }}>
                  <span className="text-[12px] text-[#475569]">{n}</span>
                  <strong className="font-source-sans text-[26px] text-[#0F172A]"><DrillFigure start={fig(`STC claims: ${n}`, String(s.count), `STC claims with status ${s.status}.`, s.records)}>{s.count}</DrillFigure></strong>
                  <span className="text-[11px] text-[#5B6B80]">{d}</span>
                </div>
              );
            })}
          </div>
          <span className="text-[12px] text-[#475569]">Whether a claim was paid isn&apos;t recorded yet, so paid claims count as closed.</span>
        </Panel>
      </div>

      <div className="grid items-start gap-4" style={{ gridTemplateColumns: "repeat(auto-fit, minmax(min(420px, 100%), 1fr))" }}>
        <Panel title="Team" note={`Operations staff, by leads they own · ${monthName}`}>
          {more.team.length === 0 ? <None>No leads owned by Operations staff this month.</None> : (
            <table className="w-full border-collapse text-[13px]">
              <thead><tr className="text-left text-[#475569]"><th className="border-b border-[#E3E8EF] p-1.5">Name</th><th className="border-b border-[#E3E8EF] p-1.5 text-right">New leads</th><th className="border-b border-[#E3E8EF] p-1.5 text-right">Won</th><th className="border-b border-[#E3E8EF] p-1.5 text-right">Sold</th></tr></thead>
              <tbody>{more.team.map((t) => (
                <tr key={t.name}>
                  <td className="border-b border-[#EEF2F6] p-1.5 font-semibold">{t.name}</td>
                  <td className="border-b border-[#EEF2F6] p-1.5 text-right"><DrillFigure start={fig(`${t.name}: new leads`, String(t.leads.ids.length), "Leads created this month that this person owns.", t.leads)}>{t.leads.ids.length}</DrillFigure></td>
                  <td className="border-b border-[#EEF2F6] p-1.5 text-right"><DrillFigure start={fig(`${t.name}: won`, String(t.won.ids.length), "Quotes accepted this month on this person's leads.", t.won)}>{t.won.ids.length}</DrillFigure></td>
                  <td className="border-b border-[#EEF2F6] p-1.5 text-right">{k$(t.soldCents)}</td>
                </tr>
              ))}</tbody>
            </table>
          )}
        </Panel>

        <Panel title="Installers" note={`Installs this month and customer reviews (12 months)`}>
          {more.installers.length === 0 ? <None>No installs or reviews yet.</None> : (
            <table className="w-full border-collapse text-[13px]">
              <thead><tr className="text-left text-[#475569]"><th className="border-b border-[#E3E8EF] p-1.5">Business</th><th className="border-b border-[#E3E8EF] p-1.5 text-right">Installs</th><th className="border-b border-[#E3E8EF] p-1.5 text-right">Review score</th></tr></thead>
              <tbody>{more.installers.map((x) => (
                <tr key={x.name}>
                  <td className="border-b border-[#EEF2F6] p-1.5 font-semibold">{x.name}</td>
                  <td className="border-b border-[#EEF2F6] p-1.5 text-right"><DrillFigure start={fig(`${x.name}: installs`, String(x.installs.ids.length), "Jobs this business completed this month.", x.installs)}>{x.installs.ids.length}</DrillFigure></td>
                  <td className="border-b border-[#EEF2F6] p-1.5 text-right">{x.rating == null ? "No reviews" : <DrillFigure start={fig(`${x.name}: reviews`, `${x.rating.toFixed(1)} ★`, "Average customer review score in the last 12 months. The jobs reviewed are listed.", x.reviews)}>{`${x.rating.toFixed(1)} ★`}</DrillFigure>}</td>
                </tr>
              ))}</tbody>
            </table>
          )}
        </Panel>
      </div>

      <div className="grid items-start gap-4" style={{ gridTemplateColumns: "repeat(auto-fit, minmax(min(420px, 100%), 1fr))" }}>
        <Panel title="Recent activity" note="Newest first">
          {more.activity.length === 0 ? <None>No activity yet.</None> : (
            <ul className="m-0 list-none p-0">
              {more.activity.map((a, i) => (
                <li key={i} className="flex gap-2 border-t border-[#EEF2F6] py-1.5 text-[13px] first:border-t-0">
                  <span className="min-w-0 flex-1">{a.link ? <DrillFigure start={{ type: "record", kind: a.link.kind, id: a.link.id, label: "The job" }}>{a.summary}</DrillFigure> : a.summary}</span>
                  <span className="shrink-0 text-[12px] text-[#5B6B80]">{when(a.at)}</span>
                </li>
              ))}
            </ul>
          )}
        </Panel>

        <Panel title="Follow-ups due" note="Now">
          {more.followUps.map((x) => (
            <div key={x.label} className="flex justify-between border-t border-[#EEF2F6] py-1.5 text-[13px] first:border-t-0">
              <span>{x.label}</span>
              <strong><DrillFigure start={fig(x.label, String(x.records.ids.length), x.label + ".", x.records)}>{x.records.ids.length}</DrillFigure></strong>
            </div>
          ))}
        </Panel>
      </div>

      <div className="grid items-start gap-4" style={{ gridTemplateColumns: "repeat(auto-fit, minmax(min(420px, 100%), 1fr))" }}>
        <Panel title="Lead sources" note={`New leads this month and how many paid a deposit · ${monthName}`}>
          {more.sources.length === 0 ? <None>No new leads this month.</None> : (
            <table className="w-full border-collapse text-[13px]">
              <thead><tr className="text-left text-[#475569]"><th className="border-b border-[#E3E8EF] p-1.5">Source</th><th className="border-b border-[#E3E8EF] p-1.5 text-right">Leads</th><th className="border-b border-[#E3E8EF] p-1.5 text-right">Paid a deposit</th></tr></thead>
              <tbody>{more.sources.map((s) => (
                <tr key={s.source}>
                  <td className="border-b border-[#EEF2F6] p-1.5">{s.source}</td>
                  <td className="border-b border-[#EEF2F6] p-1.5 text-right"><DrillFigure start={fig(`${s.source}: leads`, String(s.leads.ids.length), "New leads from this source this month.", s.leads)}>{s.leads.ids.length}</DrillFigure></td>
                  <td className="border-b border-[#EEF2F6] p-1.5 text-right"><DrillFigure start={fig(`${s.source}: paid a deposit`, String(s.paid.ids.length), "Those leads that have paid a deposit.", s.paid)}>{s.paid.ids.length}</DrillFigure></td>
                </tr>
              ))}</tbody>
            </table>
          )}
        </Panel>

        <Panel title="Regions" note="Installs in the last 12 months, by suburb from the address">
          {more.regions.length === 0 ? <None>No installs in the last 12 months.</None> : (
            <table className="w-full border-collapse text-[13px]">
              <thead><tr className="text-left text-[#475569]"><th className="border-b border-[#E3E8EF] p-1.5">Region</th><th className="border-b border-[#E3E8EF] p-1.5 text-right">Installs</th><th className="border-b border-[#E3E8EF] p-1.5 text-right">Avg size</th><th className="border-b border-[#E3E8EF] p-1.5 text-right">Value</th></tr></thead>
              <tbody>{more.regions.map((r) => (
                <tr key={r.region}>
                  <td className="border-b border-[#EEF2F6] p-1.5">{r.region}</td>
                  <td className="border-b border-[#EEF2F6] p-1.5 text-right"><DrillFigure start={fig(`${r.region}: installs`, String(r.installs.ids.length), "Jobs installed here in the last 12 months.", r.installs)}>{r.installs.ids.length}</DrillFigure></td>
                  <td className="border-b border-[#EEF2F6] p-1.5 text-right">{r.avgKw == null ? "—" : `${r.avgKw.toFixed(1)} kW`}</td>
                  <td className="border-b border-[#EEF2F6] p-1.5 text-right">{k$(r.valueCents)}</td>
                </tr>
              ))}</tbody>
            </table>
          )}
        </Panel>
      </div>

      <div className="grid items-start gap-4" style={{ gridTemplateColumns: "repeat(auto-fit, minmax(min(300px, 100%), 1fr))" }}>
        <Panel title="Quarter forecast" note={f.suggestedChances ? "Uses suggested stage chances" : "Uses your stage chances"}>
          <strong className="font-source-sans text-[28px] text-[#0F172A]">
            <DrillFigure start={fig("Quarter forecast", k$(f.forecastCents), "Won this quarter + each open quote × its stage chance.", [f.won, f.weighted], ["Won", "Weighted open"])}>{k$(f.forecastCents)}</DrillFigure>
          </strong>
          <span className="text-[12px] text-[#475569]">{f.targetCents ? `${Math.round((f.forecastCents / f.targetCents) * 100)}% of the ${k$(f.targetCents)} target` : "No quarter target set yet"}</span>
          <div className="grid grid-cols-2 gap-2 text-[13px]">
            <div className="rounded-[10px] bg-[#F8FAFC] p-2.5"><span className="block text-[12px] text-[#475569]">Won so far</span><b><DrillFigure start={fig("Won this quarter", k$(f.wonCents), "Quotes accepted this quarter.", f.won)}>{k$(f.wonCents)}</DrillFigure></b></div>
            <div className="rounded-[10px] bg-[#F8FAFC] p-2.5"><span className="block text-[12px] text-[#475569]">Weighted open</span><b><DrillFigure start={fig("Weighted open pipeline", k$(f.weightedCents), "Each open quote × its stage's chance of closing.", f.weighted)}>{k$(f.weightedCents)}</DrillFigure></b></div>
          </div>
        </Panel>

        <Panel title="Customer satisfaction" note="Reviews in the last 12 months">
          <strong className="font-source-sans text-[28px] text-[#0F172A]">
            {more.satisfaction.rating == null ? "No reviews yet" : <DrillFigure start={fig("Average review score", `${more.satisfaction.rating.toFixed(1)} / 5`, "Average of customer reviews left in the portal in the last 12 months. The jobs reviewed are listed.", more.satisfaction.reviews)}>{`${more.satisfaction.rating.toFixed(1)} / 5`}</DrillFigure>}
          </strong>
          <span className="text-[12px] text-[#475569]">{more.satisfaction.count} reviews. NPS, CSAT surveys and the Google rating aren&apos;t collected in the portal yet.</span>
        </Panel>

        <Panel title="Installation" note="Completed installs">
          <span className="text-[12px] text-[#475569]">Average days on site this month</span>
          <strong className="font-source-sans text-[24px] text-[#0F172A]">
            {more.efficiency.avgInstallDays == null ? "—" : <DrillFigure start={fig("Average days on site", `${more.efficiency.avgInstallDays.toFixed(1)} days`, "Days from Installation started to Installation completed, for this month's installs with both steps ticked.", more.efficiency.measured)}>{`${more.efficiency.avgInstallDays.toFixed(1)} days`}</DrillFigure>}
          </strong>
          <div className="flex h-[90px] items-end gap-2 border-b border-[#CBD5E1]">
            {more.efficiency.weeks.map((w) => (
              <div key={w.to} className="flex h-full flex-1 flex-col items-center justify-end">
                <DrillFigure className="text-[11px] font-semibold" start={fig(`Installs, week to ${day(w.to)}`, String(w.installs.ids.length), "Installations completed in this week.", w.installs)}>{w.installs.ids.length}</DrillFigure>
                <span className="w-full max-w-[30px] rounded-t-[3px] bg-[#F68A0A]" style={{ height: `${Math.max(3, Math.round((w.installs.ids.length / wmax) * 60))}px` }} />
              </div>
            ))}
          </div>
          <div className="flex gap-2">{more.efficiency.weeks.map((w) => <span key={w.to} className="flex-1 text-center text-[10.5px] text-[#5B6B80]">{day(w.to)}</span>)}</div>
          <span className="text-[12px] text-[#475569]">Right first time, rework and crew use aren&apos;t recorded yet.</span>
        </Panel>
      </div>

      <Panel title="Cash" note="Now">
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
          {([
            ["Customer invoices due", k$(c.invoicesDueCents), `${c.invoicesDue.ids.length} invoices`, fig("Customer invoices due", k$(c.invoicesDueCents), "Customer invoices sent and not yet paid.", c.invoicesDue)],
            ["Overdue", k$(c.overdueCents), `${c.overdue.ids.length} invoices`, fig("Overdue invoices", k$(c.overdueCents), "Customer invoices past their due date.", c.overdue)],
            ["Installer payouts waiting", k$(c.payoutsWaitingCents), `${c.payoutInstallers} installer${c.payoutInstallers === 1 ? "" : "s"}`, fig("Installer payouts waiting", k$(c.payoutsWaitingCents), "Paid service payments not yet paid out to the installer.", c.payoutsWaiting)],
            ["Deposit collection", c.depositRate == null ? "—" : `${Math.round(c.depositRate * 100)}%`, c.daysToPay == null ? "Last 90 days" : `${c.daysToPay.toFixed(1)} days to pay`, fig("Deposit collection", c.depositRate == null ? "—" : `${Math.round(c.depositRate * 100)}%`, "Quotes accepted in the last 90 days whose deposit is paid ÷ all accepted in that time.", [c.depositNum, c.depositDen], ["Deposit paid", "Accepted"])],
          ] as const).map(([l, v, s, d]) => (
            <div key={l} className="flex flex-col gap-0.5 rounded-[10px] bg-[#F8FAFC] p-2.5">
              <span className="text-[12px] text-[#475569]">{l}</span>
              <strong className="font-source-sans text-[22px] text-[#0F172A]"><DrillFigure start={d}>{v}</DrillFigure></strong>
              <span className="text-[11px] text-[#5B6B80]">{s}</span>
            </div>
          ))}
        </div>
        <span className="text-[12px] text-[#475569]">Commission isn&apos;t shown: it hasn&apos;t been defined yet.</span>
      </Panel>
    </>
  );
}
