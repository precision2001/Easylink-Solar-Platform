"use client";


import Link from "next/link";
import { OpsSalesLive } from "./OpsSalesLive";

/**
 * Matches the Easylink Designer "Distributor sales dashboard" mock exactly
 * (SalesBody.dc.html, role="distributor") — figures, names, structure.
 * None of this (forecast, STC claims, lead-source attribution, satisfaction
 * scores, cash flow) has a real backing data model in this app yet, so it's
 * sample data throughout, same convention as the Overview pages. The
 * revenue/profit/installs tab switch and chart/table toggle are real,
 * working client-side logic — just operating on the sample dataset.
 */


const G = "#166534";
const A = "#92400E";

const FUNNEL = [
  ["New lead", 84],
  ["Appointment", 38],
  ["Site assessment", 27],
  ["Designing", 22],
  ["Proposal sent", 19],
  ["Deposit paid", 9],
  ["Installing", 6],
  ["Payment completed", 6],
] as const;

const STC = [
  { n: "Created", v: "1", d: "Pack incomplete", c: "#94A3B8", href: null },
  { n: "Submitted", v: "2", d: "Ready to review", c: "#1976D2", href: null },
  { n: "Approved", v: "4", d: "Lodging", c: "#F68A0A", href: "/master/jobs" },
  { n: "Paid", v: "11", d: "This FY", c: G, href: "/master/jobs" },
] as const;

const TEAM = [
  { n: "Daniel Shaw", r: "Owner", a: "21", b: "38%", c: "$58.2k" },
  { n: "Amy Lee", r: "Sales agent", a: "17", b: "29%", c: "$31.9k" },
  { n: "Voxa Sales Qualifier", r: "AI agent", a: "41 booked", b: "—", c: "—" },
] as const;

const INSTALLER_PERF = [
  { n: "Install crew A", a: "5 installs", b: "91% right first time", c: "4.9 ★" },
  { n: "Solarman", a: "4 installs", b: "82% right first time", c: "4.7 ★" },
  { n: "[Electrical contractor]", a: "1 install", b: "88% right first time", c: "4.8 ★" },
] as const;

const ACTIVITY = [
  { tag: "Approval", t: "SO-48240 from Solarman waiting for approval", at: "9:30 am", bg: "#FFE7C2", fg: "#3B1D00" },
  { tag: "Offer", t: "JO-2207 viewed by Solarman · expires in 2 h", at: "9:10 am", bg: "#DBEAFE", fg: "#1E40AF" },
  { tag: "AI", t: "Voxa booked a site visit with Raj Malhotra", at: "9:58 am", bg: "#FFE7C2", fg: "#3B1D00" },
  { tag: "Deposit", t: "Karen Whitfield paid her deposit · ready to dispatch", at: "Yesterday", bg: "#DCFCE7", fg: G },
  { tag: "Shop", t: "Customer shop order SO-48251 · BLUETTI AC180", at: "Yesterday", bg: "#EDE4FF", fg: "#3B1F75" },
] as const;

const OUTREACH = [
  { n: "Greg Holt · Rooty Hill", d: "Uncontacted 2 days", cta: "Email follow-up" },
  { n: "Lucy Fraser · Kellyville", d: "Proposal not opened in 5 days", cta: "Email follow-up" },
  { n: "Tom Barker", d: "Callback today 3 pm", cta: "Open callback" },
] as const;

const SOURCES = [
  ["Website quote form", 142, "34%"],
  ["Voxa AI calls", 96, "22%"],
  ["EasyLink referrals", 61, "38%"],
  ["Web chat / WhatsApp", 48, "19%"],
  ["Installer referrals", 22, "45%"],
  ["Expos & events", 18, "11%"],
] as const;

const REGIONS = [
  { n: "Hills District", i: 14, s: "9.8 kW", v: "$148k" },
  { n: "Blacktown", i: 11, s: "8.9 kW", v: "$102k" },
  { n: "Parramatta", i: 9, s: "8.2 kW", v: "$84k" },
  { n: "Penrith", i: 6, s: "9.4 kW", v: "$61k" },
  { n: "Brisbane", i: 3, s: "7.6 kW", v: "$22k" },
] as const;

const FORECAST = {
  v: "$310k",
  s: "forecast · 86% of $360k target",
  won: 27,
  wt: 59,
  wonV: "$96.4k",
  wtV: "$214k",
  target: "$360k",
  cov: "0.81×",
  covC: A,
  acc: "±7%",
};

const SAT = [
  { l: "NPS", v: "64", s: "112 post-install surveys" },
  { l: "CSAT", v: "4.8 / 5", s: "Same surveys" },
  { l: "Google", v: "4.7", s: "210 reviews" },
] as const;

const EFF = [
  { l: "Avg install", v: "1.4 days" },
  { l: "Right first time", v: "88%" },
  { l: "Rework", v: "4%" },
  { l: "Crew utilisation", v: "74%" },
] as const;

const WEEKLY = [4, 5, 3, 6, 9];
const WEEK_LABELS = ["W38", "W39", "W40", "W41", "W42"];

const CASH: {
  l: string;
  v: string;
  s: string;
  c?: string;
  href: string | null;
}[] = [
  { l: "Customer invoices due", v: "$38,400", s: "14 invoices", href: "/master/invoices" },
  { l: "Owed to EasyLink", v: "$18,240", s: "$6,300 overdue", c: "#991B1B", href: "/master/invoices" },
  { l: "Installer payouts Fri", v: "$16,340", s: "2 installers", href: null },
  { l: "Commission pending", v: "$3,534", s: "+ $480 on hold", href: null },
  { l: "Deposit collection", v: "92%", s: "Days to pay 21", href: "/master/invoices" },
];

function Panel({ children }: { children: React.ReactNode }) {
  return (
    <section className="flex flex-col gap-2 rounded-[14px] border border-[#E3E8EF] bg-white p-[18px]">
      {children}
    </section>
  );
}

function StatTile({ l, v, s }: { l: string; v: string; s?: string }) {
  return (
    <div className="flex flex-col gap-0.5 rounded-[10px] bg-[#F8FAFC] p-2.5">
      <span className="text-[12px] text-[#475569]">{l}</span>
      <strong className="font-source-sans text-[22px] text-[#0F172A]">{v}</strong>
      {s ? <span className="text-[11px] text-[#5B6B80]">{s}</span> : null}
    </div>
  );
}

export function MasterSalesDashboard() {
  const fmax = FUNNEL[0]![1];
  const smax = Math.max(...SOURCES.map((s) => s[1] as number));
  const wmax = Math.max(...WEEKLY);

  return (
    <div className="flex min-h-full flex-col">
      <OpsSalesLive />
      <div className="mx-auto flex w-full max-w-[1400px] flex-col gap-4 px-8 py-6 pb-14">
        <div className="flex flex-wrap items-center gap-2 border-t border-[#E3E8EF] pt-4">
          <span className="rounded-full bg-[#DBEAFE] px-2.5 py-0.5 text-[12px] font-bold text-[#1E40AF]">Sample data</span>
          <span className="text-[13px] text-[#475569]">The sections below still show the design&apos;s sample figures. They have no records behind them yet, so they can&apos;t be opened.</span>
        </div>

        <div className="grid items-start gap-4" style={{ gridTemplateColumns: "repeat(auto-fit, minmax(min(420px, 100%), 1fr))" }}>
          <Panel>
            <div className="flex items-center">
              <h2 className="m-0 flex-grow text-[16px] font-bold text-[#0F172A]">Sales funnel · shared 8 stages</h2>
              <span className="text-[12px] font-bold text-[#166534]">7.1% lead → paid</span>
            </div>
            {FUNNEL.map(([name, count]) => (
              <div key={name} title={`${name}: ${count}`} className="flex items-center gap-2.5 text-[13px]">
                <span className="w-[130px] text-[#475569]">{name}</span>
                <span className="h-5 flex-grow rounded-[4px] bg-[#F1F5F9]">
                  <span
                    className="block h-full rounded-[4px] bg-[#1976D2]"
                    style={{ width: `${Math.max(2, Math.round(((count as number) / fmax) * 100))}%` }}
                  />
                </span>
                <strong className="w-9 text-right">{count}</strong>
              </div>
            ))}
          </Panel>

          <Panel>
            <div className="flex items-center">
              <h2 className="m-0 flex-grow text-[16px] font-bold text-[#0F172A]">STC claim pipeline</h2>
              <span className="text-[12px] text-[#5B6B80]">Jobs by claim status</span>
            </div>
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
              {STC.map((s) =>
                s.href ? (
                  <Link
                    key={s.n}
                    href={s.href}
                    className="flex flex-col gap-0.5 rounded-[12px] bg-[#F8FAFC] p-3 no-underline"
                    style={{ borderTop: `4px solid ${s.c}` }}
                  >
                    <span className="text-[12px] text-[#475569]">{s.n}</span>
                    <strong className="font-source-sans text-[26px] text-[#0F172A]">{s.v}</strong>
                    <span className="text-[11px] text-[#5B6B80]">{s.d}</span>
                  </Link>
                ) : (
                  <div
                    key={s.n}
                    className="flex flex-col gap-0.5 rounded-[12px] bg-[#F8FAFC] p-3"
                    style={{ borderTop: `4px solid ${s.c}` }}
                  >
                    <span className="text-[12px] text-[#475569]">{s.n}</span>
                    <strong className="font-source-sans text-[26px] text-[#0F172A]">{s.v}</strong>
                    <span className="text-[11px] text-[#5B6B80]">{s.d}</span>
                  </div>
                ),
              )}
            </div>
            <span className="text-[12px] text-[#475569]">
              Status comes from installers&apos; handover packs and your approvals in Handover review.
            </span>
          </Panel>
        </div>

        <div className="grid items-start gap-4" style={{ gridTemplateColumns: "repeat(auto-fit, minmax(min(420px, 100%), 1fr))" }}>
          <Panel>
            <h2 className="m-0 text-[16px] font-bold text-[#0F172A]">Team &amp; installer performance</h2>
            <div className="overflow-x-auto">
              <table className="w-full min-w-[420px] border-collapse text-[13px]">
                <thead>
                  <tr className="text-left text-[#475569]">
                    <th className="border-b border-[#E3E8EF] p-2 font-semibold">Name</th>
                    <th className="border-b border-[#E3E8EF] p-2 text-right font-semibold">Deals</th>
                    <th className="border-b border-[#E3E8EF] p-2 text-right font-semibold">Win rate</th>
                    <th className="border-b border-[#E3E8EF] p-2 text-right font-semibold">Revenue</th>
                  </tr>
                </thead>
                <tbody>
                  {TEAM.map((t) => (
                    <tr key={t.n}>
                      <td className="border-b border-[#EEF2F6] p-2.5">
                        <strong>{t.n}</strong>
                        <br />
                        <span className="text-[12px] text-[#5B6B80]">{t.r}</span>
                      </td>
                      <td className="border-b border-[#EEF2F6] p-2.5 text-right">{t.a}</td>
                      <td className="border-b border-[#EEF2F6] p-2.5 text-right">{t.b}</td>
                      <td className="border-b border-[#EEF2F6] p-2.5 text-right font-semibold">{t.c}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <h3 className="m-0 mt-2 text-[14px] font-bold text-[#0F172A]">Installer performance</h3>
            {INSTALLER_PERF.map((i) => (
              <div key={i.n} className="flex gap-2.5 border-b border-[#EEF2F6] py-2 text-[13px] last:border-0">
                <strong className="flex-grow">{i.n}</strong>
                <span>{i.a}</span>
                <span className="text-[#475569]">{i.b}</span>
                <span className="font-semibold">{i.c}</span>
              </div>
            ))}
          </Panel>

          <Panel>
            <h2 className="m-0 text-[16px] font-bold text-[#0F172A]">Recent activity</h2>
            {ACTIVITY.map((a) => (
              <div key={a.t} className="flex gap-2.5 border-b border-[#EEF2F6] py-2 last:border-0">
                <span
                  className="h-fit shrink-0 whitespace-nowrap rounded-full px-1.5 py-0.5 text-[10px] font-bold"
                  style={{ background: a.bg, color: a.fg }}
                >
                  {a.tag}
                </span>
                <span className="flex-grow text-[13px]">{a.t}</span>
                <span className="shrink-0 whitespace-nowrap text-[12px] text-[#5B6B80]">{a.at}</span>
              </div>
            ))}
          </Panel>
        </div>

        <div className="grid items-start gap-4" style={{ gridTemplateColumns: "repeat(auto-fit, minmax(min(420px, 100%), 1fr))" }}>
          <Panel>
            <h2 className="m-0 text-[16px] font-bold text-[#0F172A]">Lead follow-ups due</h2>
            {OUTREACH.map((o) => (
              <div key={o.n} className="flex flex-wrap items-center gap-2.5 border-b border-[#EEF2F6] py-2 last:border-0">
                <span className="flex flex-[1_1_200px] flex-col">
                  <strong className="text-[14px]">{o.n}</strong>
                  <span className="text-[12px] text-[#5B6B80]">{o.d}</span>
                </span>
                <button type="button" className="h-9 rounded-[9px] border border-[#CBD5E1] bg-white px-3 text-[12px] font-semibold text-[#0F172A]">
                  {o.cta}
                </button>
              </div>
            ))}
          </Panel>

          <Panel>
            <div className="flex items-center">
              <h2 className="m-0 flex-grow text-[16px] font-bold text-[#0F172A]">Lead source performance</h2>
              <span className="text-[12px] text-[#5B6B80]">Leads · win rate</span>
            </div>
            {SOURCES.map(([l, n, win]) => (
              <div key={l} title={`${l}: ${n} leads, ${win} won`} className="flex items-center gap-2.5 text-[13px]">
                <span className="w-[150px]">{l}</span>
                <span className="h-3 flex-grow rounded-[4px] bg-[#F1F5F9]">
                  <span
                    className="block h-full rounded-[4px] bg-[#1976D2]"
                    style={{ width: `${Math.round(((n as number) / smax) * 100)}%` }}
                  />
                </span>
                <span className="w-8 text-right">{n}</span>
                <strong className="w-10 text-right">{win}</strong>
              </div>
            ))}
          </Panel>
        </div>

        <div className="grid items-start gap-4" style={{ gridTemplateColumns: "repeat(auto-fit, minmax(min(420px, 100%), 1fr))" }}>
          <Panel>
            <h2 className="m-0 text-[16px] font-bold text-[#0F172A]">Regional breakdown</h2>
            <table className="w-full border-collapse text-[13px]">
              <thead>
                <tr className="text-left text-[#475569]">
                  <th className="border-b border-[#E3E8EF] p-2">Region</th>
                  <th className="border-b border-[#E3E8EF] p-2 text-right">Installs</th>
                  <th className="border-b border-[#E3E8EF] p-2 text-right">Avg size</th>
                  <th className="border-b border-[#E3E8EF] p-2 text-right">Revenue</th>
                </tr>
              </thead>
              <tbody>
                {REGIONS.map((r) => (
                  <tr key={r.n}>
                    <td className="border-b border-[#EEF2F6] p-2">{r.n}</td>
                    <td className="border-b border-[#EEF2F6] p-2 text-right">{r.i}</td>
                    <td className="border-b border-[#EEF2F6] p-2 text-right">{r.s}</td>
                    <td className="border-b border-[#EEF2F6] p-2 text-right font-semibold">{r.v}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </Panel>

          <Panel>
            <h2 className="m-0 text-[16px] font-bold text-[#0F172A]">Quarter forecast</h2>
            <div className="flex items-baseline gap-2">
              <strong className="font-source-sans text-[28px] text-[#0F172A]">{FORECAST.v}</strong>
              <span className="text-[13px] text-[#475569]">{FORECAST.s}</span>
            </div>
            <div className="flex h-3.5 gap-0.5 overflow-hidden rounded-full bg-[#EEF2F6]">
              <span style={{ width: `${FORECAST.won}%`, background: "#166534" }} />
              <span style={{ width: `${FORECAST.wt}%`, background: "#1976D2" }} />
            </div>
            <div className="flex flex-wrap gap-3.5 text-[12px] text-[#334155]">
              <span className="flex items-center gap-1.5">
                <span className="size-3 rounded-[3px] bg-[#166534]" />
                Won {FORECAST.wonV}
              </span>
              <span className="flex items-center gap-1.5">
                <span className="size-3 rounded-[3px] bg-[#1976D2]" />
                Weighted pipeline {FORECAST.wtV}
              </span>
              <span>Target {FORECAST.target}</span>
            </div>
            <div className="grid grid-cols-2 gap-2">
              <StatTile l="Pipeline coverage" v={FORECAST.cov} />
              <StatTile l="Last quarter's forecast vs actual" v={FORECAST.acc} />
            </div>
          </Panel>
        </div>

        <div className="grid items-start gap-4" style={{ gridTemplateColumns: "repeat(auto-fit, minmax(min(420px, 100%), 1fr))" }}>
          <Panel>
            <h2 className="m-0 text-[16px] font-bold text-[#0F172A]">Customer satisfaction</h2>
            <div className="grid grid-cols-3 gap-2">
              {SAT.map((s) => (
                <StatTile key={s.l} l={s.l} v={s.v} s={s.s} />
              ))}
            </div>
          </Panel>

          <Panel>
            <h2 className="m-0 text-[16px] font-bold text-[#0F172A]">Installation efficiency</h2>
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
              {EFF.map((e) => (
                <div key={e.l} className="flex flex-col gap-0.5 rounded-[10px] bg-[#F8FAFC] p-2.5">
                  <span className="text-[11px] text-[#475569]">{e.l}</span>
                  <strong className="text-[18px] text-[#0F172A]">{e.v}</strong>
                </div>
              ))}
            </div>
            <span className="text-[12px] text-[#475569]">Installs per week</span>
            <div className="flex h-[90px] items-end gap-3 border-b border-[#CBD5E1]">
              {WEEKLY.map((v, i) => (
                <div key={WEEK_LABELS[i]} className="flex h-full flex-1 flex-col items-center justify-end gap-0.5">
                  <span className="text-[11px] font-semibold">{v}</span>
                  <span
                    className="w-full max-w-[36px] rounded-t-[4px]"
                    style={{
                      height: `${Math.round((v / wmax) * 70)}px`,
                      background: i === WEEKLY.length - 1 ? "#F68A0A" : "#1976D2",
                    }}
                  />
                </div>
              ))}
            </div>
            <div className="flex gap-3">
              {WEEK_LABELS.map((w) => (
                <span key={w} className="flex-1 text-center text-[11px] text-[#5B6B80]">
                  {w}
                </span>
              ))}
            </div>
          </Panel>
        </div>

        <Panel>
          <h2 className="m-0 text-[16px] font-bold text-[#0F172A]">Cash flow</h2>
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-5">
            {CASH.map((c) =>
              c.href ? (
                <Link key={c.l} href={c.href} className="flex flex-col gap-0.5 rounded-[12px] bg-[#F8FAFC] p-3 no-underline">
                  <span className="text-[12px] text-[#475569]">{c.l}</span>
                  <strong className="font-source-sans text-[22px]" style={{ color: c.c ?? "#0F172A" }}>
                    {c.v}
                  </strong>
                  <span className="text-[11px] text-[#5B6B80]">{c.s}</span>
                </Link>
              ) : (
                <div key={c.l} className="flex flex-col gap-0.5 rounded-[12px] bg-[#F8FAFC] p-3">
                  <span className="text-[12px] text-[#475569]">{c.l}</span>
                  <strong className="font-source-sans text-[22px]" style={{ color: c.c ?? "#0F172A" }}>
                    {c.v}
                  </strong>
                  <span className="text-[11px] text-[#5B6B80]">{c.s}</span>
                </div>
              ),
            )}
          </div>
        </Panel>
      </div>
    </div>
  );
}
