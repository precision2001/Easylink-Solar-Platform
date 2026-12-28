"use client";

import { useCallback, useEffect, useState } from "react";

type Row = Record<string, string | number | null>;
type Metric = { name: string; rows: Row[] };
type Headline = {
  sessions: number | null; botSessions: number | null; users: number | null; pagesPerSession: number | null;
  scrollDepth: number | null; engagementSeconds: number | null; rageClicks: number | null; deadClicks: number | null;
  quickBacks: number | null; scriptErrors: number | null;
};
type Project = {
  project: "website" | "portals"; connected: boolean; recording: boolean; fetchedAt: string | null; error: string | null;
  headline: Headline | null; metrics: Metric[]; byPage: Metric[]; history: { day: string; headline: Headline }[]; callsToday: number;
};
type Data = { website: Project; portals: Project };

const API = "/api/admin/cc/clarity";
const fmt = (n: number | null | undefined, d = 0) => (n === null || n === undefined ? "—" : n.toLocaleString("en-AU", { maximumFractionDigits: d }));
const when = (iso: string) => new Date(iso).toLocaleString("en-AU", { timeZone: "Australia/Sydney", day: "numeric", month: "short", hour: "numeric", minute: "2-digit" });
const LABEL = { website: "Public website", portals: "Portals (Ops, installer, customer)" } as const;

/** Rows of the by-page answer: page address and the figure that matters for each metric. */
function pagesFor(byPage: Metric[]) {
  const traffic = byPage.find((m) => m.name.toLowerCase() === "traffic")?.rows ?? [];
  const urlOf = (r: Row) => String(r.URL ?? r.Url ?? r.url ?? "").replace(/^https?:\/\/[^/]+/, "") || "/";
  return traffic
    .map((r) => ({ url: urlOf(r), sessions: Number(r.totalSessionCount ?? 0) || 0 }))
    .sort((a, b) => b.sessions - a.sessions)
    .slice(0, 12);
}

function Tile({ label, value, hint, warn }: { label: string; value: string; hint: string; warn?: boolean }) {
  return (
    <div className={`rounded-xl border p-3 ${warn ? "border-[#FECACA] bg-[#FEF2F2]" : "border-[#E3E8EF] bg-white"}`} data-hint={hint}>
      <div className="text-[12px] font-semibold text-[#5B6B80]">{label}</div>
      <div className="mt-1 text-[22px] font-bold text-[#0B1324]">{value}</div>
    </div>
  );
}

function ProjectCard({ p }: { p: Project }) {
  const h = p.headline;
  const pages = pagesFor(p.byPage);
  return (
    <section aria-labelledby={`ci-${p.project}`} className="rounded-2xl border border-[#E3E8EF] bg-white p-5">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h2 id={`ci-${p.project}`} className="m-0 text-[17px] font-bold">{LABEL[p.project]}</h2>
        <span className="text-[12.5px] text-[#5B6B80]">
          {p.fetchedAt ? `Last 24 hours · updated ${when(p.fetchedAt)}` : "No figures yet"} · {p.callsToday} of 10 Clarity calls used today
        </span>
      </div>
      <p className="m-0 mt-1 text-[12.5px] text-[#5B6B80]">
        Recording: {p.recording ? "on (every word and typed value masked)" : `off (set ${p.project === "website" ? "CLARITY_WEBSITE_ID" : "CLARITY_PORTALS_ID"} on the website server)`}
        {" · "}Stats: {p.connected ? "connected" : `not connected (set ${p.project === "website" ? "CLARITY_WEBSITE_TOKEN" : "CLARITY_PORTALS_TOKEN"} on the backend server)`}
      </p>
      {p.error ? <p role="alert" className="m-0 mt-2 rounded-lg bg-[#FEF2F2] px-3 py-2 text-[13px] text-[#7F1D1D]">{p.error}</p> : null}
      {h ? (
        <>
          <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-5">
            <Tile label="Sessions" value={fmt(h.sessions)} hint="Visits in the last 24 hours, not counting bots." />
            <Tile label="Visitors" value={fmt(h.users)} hint="Different people (browsers) in the last 24 hours." />
            <Tile label="Pages per visit" value={fmt(h.pagesPerSession, 1)} hint="Average pages seen in one visit." />
            <Tile label="Scroll depth" value={h.scrollDepth === null ? "—" : `${fmt(h.scrollDepth)}%`} hint="How far down a page people scroll, on average." />
            <Tile label="Bot visits" value={fmt(h.botSessions)} hint="Visits Clarity judged to be automated; left out of Sessions." />
            <Tile label="Rage clicks" value={fmt(h.rageClicks)} warn={(h.rageClicks ?? 0) > 0} hint="Fast repeated clicks on one spot: something didn't respond the way the person expected." />
            <Tile label="Dead clicks" value={fmt(h.deadClicks)} warn={(h.deadClicks ?? 0) > 0} hint="Clicks on something that does nothing, like text that looks like a link." />
            <Tile label="Quick backs" value={fmt(h.quickBacks)} hint="People who opened a page and went straight back: often the wrong page." />
            <Tile label="Script errors" value={fmt(h.scriptErrors)} warn={(h.scriptErrors ?? 0) > 0} hint="Browser errors in visits. Each is worth checking." />
            <Tile label="Active time" value={h.engagementSeconds === null ? "—" : `${fmt(h.engagementSeconds)} s`} hint="Average time people were actively using the page." />
          </div>
          {pages.length ? (
            <div className="mt-4">
              <h3 className="m-0 text-[14px] font-bold">Busiest pages</h3>
              <ul className="m-0 mt-1 list-none p-0 text-[13px]">
                {pages.map((r) => (
                  <li key={r.url} className="flex justify-between gap-3 border-t border-[#EEF1F7] py-1.5"><span className="truncate">{r.url}</span><span className="shrink-0 font-semibold">{fmt(r.sessions)}</span></li>
                ))}
              </ul>
            </div>
          ) : null}
          {p.history.length > 1 ? (
            <div className="mt-4">
              <h3 className="m-0 text-[14px] font-bold">Day by day</h3>
              <div className="mt-1 overflow-x-auto">
                <table className="w-full min-w-[460px] text-[12.5px]">
                  <thead><tr className="text-left text-[#5B6B80]"><th className="py-1 pr-2">Day</th><th className="pr-2">Sessions</th><th className="pr-2">Visitors</th><th className="pr-2">Rage clicks</th><th className="pr-2">Dead clicks</th><th>Scroll depth</th></tr></thead>
                  <tbody>{[...p.history].reverse().map((d) => (
                    <tr key={d.day} className="border-t border-[#EEF1F7]"><td className="py-1 pr-2">{d.day}</td><td className="pr-2">{fmt(d.headline.sessions)}</td><td className="pr-2">{fmt(d.headline.users)}</td><td className="pr-2">{fmt(d.headline.rageClicks)}</td><td className="pr-2">{fmt(d.headline.deadClicks)}</td><td>{d.headline.scrollDepth === null ? "—" : `${fmt(d.headline.scrollDepth)}%`}</td></tr>
                  ))}</tbody>
                </table>
              </div>
            </div>
          ) : null}
        </>
      ) : !p.error ? (
        <p className="m-0 mt-3 text-[13px] text-[#5B6B80]">{p.connected ? "Figures arrive within a few minutes of the server starting, then every 6 hours." : "Figures appear here once the stats token is set."}</p>
      ) : null}
    </section>
  );
}

/** Ops › Insights · Clarity: what visitors do on the website and portals, from Microsoft Clarity. */
export function ClarityInsightsOps() {
  const [data, setData] = useState<Data | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    try {
      const r = await fetch(`${API}/insights`, { cache: "no-store" });
      const b = await r.json().catch(() => ({}));
      if (!r.ok) throw new Error(b?.message || "Couldn't load Clarity figures.");
      setData(b.data as Data);
      setErr(null);
    } catch (e) {
      setErr(e instanceof Error ? e.message : "Couldn't load Clarity figures.");
    }
  }, []);
  useEffect(() => { void load(); }, [load]);

  async function refresh() {
    setBusy(true);
    try {
      const r = await fetch(`${API}/refresh`, { method: "POST" });
      const b = await r.json().catch(() => ({}));
      if (!r.ok) throw new Error(b?.message || "Refresh didn't work.");
      setData(b.data as Data);
      setErr(null);
    } catch (e) {
      setErr(e instanceof Error ? e.message : "Refresh didn't work.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="mx-auto max-w-[1180px] p-4 text-[#0B1324] md:p-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="m-0 text-[22px] font-bold">Insights · Clarity</h1>
          <p className="m-0 mt-1 max-w-[760px] text-[13.5px] text-[#475569]">
            How people use the website and the portals, from Microsoft Clarity. Recordings and heatmaps mask every word and typed value on every page, so no names, addresses, bills or messages are recorded. Watch recordings and heatmaps in Clarity itself.
          </p>
        </div>
        <div className="flex gap-2">
          <a href="https://clarity.microsoft.com/projects" target="_blank" rel="noopener noreferrer" className="rounded-[8px] border border-[#CBD5E1] bg-white px-3 py-2 text-[13px] font-semibold">Open Clarity ↗</a>
          <button type="button" disabled={busy} onClick={() => void refresh()} className="rounded-[8px] bg-[#0B4A7A] px-3 py-2 text-[13px] font-semibold text-white disabled:opacity-60" data-hint="Fetch the last 24 hours from Clarity now. Uses 2 of the 10 calls Clarity allows each day for each project.">
            {busy ? "Refreshing…" : "Refresh now"}
          </button>
        </div>
      </div>
      {err ? <p role="alert" className="m-0 mt-3 rounded-lg bg-[#FEF2F2] px-3 py-2 text-[13px] text-[#7F1D1D]">{err}</p> : null}
      {!data && !err ? <p className="m-0 mt-4 text-[13px] text-[#5B6B80]" role="status">Loading…</p> : null}
      {data ? (
        <div className="mt-4 grid gap-4">
          <ProjectCard p={data.website} />
          <ProjectCard p={data.portals} />
        </div>
      ) : null}
    </div>
  );
}
