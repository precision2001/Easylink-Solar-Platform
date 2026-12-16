"use client";

import Link from "next/link";
import { useEffect, useState } from "react";

type Actor = "customer" | "installer" | "ops" | "signal_master" | "system";
type PostcodeSource = "typed" | "ip" | null;
type LiveVisitor = {
  label: string;
  page: string;
  path: string | null;
  channel: string;
  suburb: string | null;
  postcode: string | null;
  postcodeSource?: PostcodeSource;
  state: string | null;
  device: string;
  network: string;
  seenAt: string;
  now: boolean;
};
type LiveData = { ready: { ipHash: boolean; geo: boolean }; waiting: string[]; visitors: LiveVisitor[] };
type Activity = {
  at: string;
  actor: Actor;
  event: string;
  text: string;
  source: string | null;
  suburb: string | null;
  postcode?: string | null;
  postcodeSource?: PostcodeSource;
  leadId: string | null;
  name: string | null;
  count: number;
};
type Campaign = {
  kind: string;
  title: string;
  status: "suggested" | "live" | "finished";
  needsApproval: boolean;
  startedAt: string;
  target: string | null;
  visits: number | null;
  leads: number | null;
  quotes: number | null;
};
type Board = {
  activity: { range: string; rows: Activity[] };
  campaigns: { waiting: string[]; campaigns: Campaign[] };
  places: {
    heatWaiting: string[];
    commercialWaiting: string[];
    heat: { suburb: string; state: string | null; postcode?: string | null; postcodeSource?: PostcodeSource; week: number; month: number }[];
    commercial: { company: string; domain: string | null; page: string; suburb: string | null; postcode?: string | null; postcodeSource?: PostcodeSource; state: string | null; at: string }[];
    trend: { day: string; signals: number }[];
  };
};

const ACTOR: Record<Actor, { label: string; className: string }> = {
  customer: { label: "Customer", className: "bg-[#DBEAFE] text-[#1E40AF]" },
  installer: { label: "Installer", className: "bg-[#DCFCE7] text-[#166534]" },
  ops: { label: "Ops", className: "bg-[#EDE9FE] text-[#5B21B6]" },
  signal_master: { label: "Signal Master", className: "bg-[#FEF3C7] text-[#92400E]" },
  system: { label: "System", className: "bg-[#E2E8F0] text-[#334155]" },
};

const STATUS: Record<Campaign["status"], string> = {
  suggested: "bg-[#FEF3C7] text-[#92400E]",
  live: "bg-[#DCFCE7] text-[#166534]",
  finished: "bg-[#E2E8F0] text-[#475569]",
};

function when(iso: string) {
  const at = new Date(iso);
  if (Number.isNaN(at.getTime())) return "";
  return at.toLocaleString("en-AU", { timeZone: "Australia/Sydney", day: "numeric", month: "short", hour: "numeric", minute: "2-digit" });
}

/** Postcode beside a suburb. A network estimate is marked approximate; a typed one is plain. */
function Place({
  suburb,
  state,
  postcode,
  source,
  unknown = false,
}: {
  suburb: string | null;
  state?: string | null;
  postcode?: string | null;
  source?: PostcodeSource;
  unknown?: boolean;
}) {
  const approx = Boolean(postcode) && source !== "typed";
  return (
    <>
      {suburb || (unknown ? "Unknown suburb" : "")}
      {state ? `, ${state}` : ""}
      {postcode ? (
        <>
          {" "}
          <span className="tabular-nums">{postcode}</span>
          {approx ? (
            <span title="Approximate, from the network location" className="ml-1.5 rounded-full bg-[#FEF3C7] px-1.5 py-[1px] text-[11px] font-bold uppercase tracking-[0.04em] text-[#92400E]">
              approx
            </span>
          ) : null}
        </>
      ) : null}
    </>
  );
}

function Waiting({ lines }: { lines: string[] }) {
  if (!lines.length) return null;
  return (
    <ul className="m-0 flex list-none flex-col gap-1.5 rounded-[12px] border border-dashed border-[#F59E0B] bg-[#FFFBEB] p-3 text-[13.5px] text-[#78350F]">
      {lines.map((line) => (
        <li key={line}>{line}</li>
      ))}
    </ul>
  );
}

function Trend({ points }: { points: { day: string; signals: number }[] }) {
  if (points.length < 2) return <p className="m-0 text-[14px] text-[#475569]">A trend appears after two days of lead activity.</p>;
  const max = Math.max(...points.map((p) => p.signals), 1);
  return (
    <div className="flex h-24 items-end gap-1" aria-label="Signals over time">
      {points.map((p) => (
        <div key={p.day} className="flex min-w-0 flex-1 flex-col items-center gap-1">
          <div className="w-full rounded-t-[4px] bg-[#1976D2]" style={{ height: `${Math.max(4, (p.signals / max) * 72)}px` }} title={`${p.day}: ${p.signals}`} />
          <span className="text-[10px] text-[#64748B]">{p.day.slice(8)}</span>
        </div>
      ))}
    </div>
  );
}

const EMPTY_LIVE: LiveData = {
  ready: { ipHash: false, geo: false },
  waiting: [
    "Visits are not being stored yet. The API needs IP_HASH_SECRET before a hashed visitor can appear here.",
    "Suburb and state wait on a GeoIP file (GEOIP_DB_PATH). DB-IP City Lite has a city and a state. An Australian postcode from that city is approximate.",
  ],
  visitors: [],
};

export function SignalsCommand({ preview }: { preview?: "live" | "empty" }) {
  const [live, setLive] = useState<LiveData | null>(preview === "empty" ? EMPTY_LIVE : preview === "live" ? PREVIEW_LIVE : null);
  const [board, setBoard] = useState<Board | null>(preview === "empty" ? PREVIEW_EMPTY_BOARD : preview === "live" ? PREVIEW_BOARD : null);
  const [error, setError] = useState<string | null>(null);
  const [actor, setActor] = useState("");
  const [event, setEvent] = useState("");
  const [source, setSource] = useState("");
  const [suburb, setSuburb] = useState("");
  const [range, setRange] = useState("24h");

  useEffect(() => {
    if (preview) return;
    let stop = false;
    const loadLive = () => {
      fetch("/api/admin/leads/signals/command?section=live", { cache: "no-store" })
        .then((r) => r.json())
        .then((body: { success?: boolean; data?: LiveData }) => {
          if (!stop && body?.success && body.data) setLive(body.data);
        })
        .catch(() => {});
    };
    loadLive();
    const timer = setInterval(loadLive, 8000);
    return () => {
      stop = true;
      clearInterval(timer);
    };
  }, [preview]);

  useEffect(() => {
    if (preview) return;
    const params = new URLSearchParams({ section: "board", range, actor, event, source, suburb });
    let stop = false;
    const load = () => {
      fetch(`/api/admin/leads/signals/command?${params}`, { cache: "no-store" })
        .then((r) => r.json())
        .then((body: { success?: boolean; data?: Board; message?: string }) => {
          if (stop) return;
          if (!body?.success) setError(body?.message ?? "Could not load signals.");
          else {
            setError(null);
            setBoard(body.data ?? null);
          }
        })
        .catch(() => !stop && setError("Could not load signals."));
    };
    load();
    const timer = setInterval(load, 20000);
    return () => {
      stop = true;
      clearInterval(timer);
    };
  }, [preview, actor, event, source, suburb, range]);

  const visitors = live?.visitors ?? [];
  const onNow = visitors.filter((v) => v.now).length;

  return (
    <div className="flex flex-col gap-5">
      <section aria-label="Live now" className="rounded-[16px] border border-[#E2E8F0] bg-white p-5 shadow-[0_1px_2px_rgba(15,23,42,0.04)]">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <div className="flex items-center gap-2">
              <span className="relative flex size-2.5">
                <span className="absolute inline-flex size-full animate-ping rounded-full bg-[#16A34A] opacity-60" />
                <span className="relative inline-flex size-2.5 rounded-full bg-[#16A34A]" />
              </span>
              <h2 className="m-0 text-[18px] font-bold text-[#0F172A]">Live now</h2>
            </div>
            <p className="m-0 mt-1 text-[14px] text-[#475569]">Anonymous visitors. Suburb, postcode and state. A postcode from the network location is marked approximate. Refreshes every few seconds.</p>
          </div>
          <div className="flex gap-2 text-[13px]">
            <span className="rounded-full bg-[#DCFCE7] px-3 py-1 font-semibold text-[#166534]">{onNow} on the site</span>
            <span className="rounded-full bg-[#EFF6FF] px-3 py-1 font-semibold text-[#1D4ED8]">{visitors.length} in the last 15 min</span>
          </div>
        </div>
        <div className="mt-3">
          <Waiting lines={live?.waiting ?? []} />
        </div>
        {visitors.length ? (
          <ul className="m-0 mt-4 grid list-none gap-3 p-0 sm:grid-cols-2 xl:grid-cols-3">
            {visitors.map((v) => (
              <li key={`${v.label}-${v.seenAt}`} className="rounded-[12px] border border-[#E2E8F0] bg-[#F8FAFC] p-3">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-semibold text-[#0F172A]">{v.label}</span>
                  <span className={`rounded-full px-2 py-[1px] text-[12px] font-bold ${v.now ? "bg-[#DCFCE7] text-[#166534]" : "bg-[#E2E8F0] text-[#475569]"}`}>{v.now ? "Now" : "Recent"}</span>
                </div>
                <p className="m-0 mt-1 text-[14.5px] font-semibold text-[#0D47A1]">{v.page}</p>
                <p className="m-0 mt-1 text-[13px] text-[#334155]">
                  {v.channel}
                  {" · "}
                  <Place suburb={v.suburb} state={v.state} postcode={v.postcode} source={v.postcodeSource} unknown />
                </p>
                <p className="m-0 mt-1 text-[12.5px] text-[#64748B]">
                  {v.device} · {when(v.seenAt)}
                </p>
              </li>
            ))}
          </ul>
        ) : (
          <p className="m-0 mt-3 text-[14.5px] text-[#475569]">No anonymous visitors in the last 15 minutes.</p>
        )}
      </section>

      {error ? <p className="m-0 rounded-[12px] border border-[#FECACA] bg-[#FEF2F2] px-4 py-3 text-[14.5px] text-[#991B1B]">{error}</p> : null}

      <section aria-label="Activity" className="rounded-[16px] border border-[#E2E8F0] bg-white p-5">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <h2 className="m-0 text-[18px] font-bold text-[#0F172A]">Activity</h2>
            <p className="m-0 mt-1 text-[14px] text-[#475569]">Customers, installers, Ops, and Signal Master. Exact repeats are collapsed.</p>
          </div>
        </div>
        <div className="mt-3 flex flex-wrap gap-2">
          <Select label="Who" value={actor} onChange={setActor} options={["", "customer", "installer", "ops", "signal_master", "system"]} names={["Anyone", "Customer", "Installer", "Ops", "Signal Master", "System"]} />
          <Select label="Event" value={event} onChange={setEvent} options={["", "page_view", "quote_opened", "call_in", "call_out", "plan", "commercial", "alert"]} names={["Any event", "Page", "Quote opened", "Call in", "Call out", "Plan", "Commercial", "Alert"]} />
          <label className="flex flex-col gap-1 text-[12px] font-semibold text-[#475569]">
            Source
            <input value={source} onChange={(e) => setSource(e.target.value)} placeholder="Any source" className="h-10 rounded-[10px] border border-[#CBD5E1] px-3 text-[14px] font-normal text-[#0F172A]" />
          </label>
          <label className="flex flex-col gap-1 text-[12px] font-semibold text-[#475569]">
            Suburb
            <input value={suburb} onChange={(e) => setSuburb(e.target.value)} placeholder="Any suburb" className="h-10 rounded-[10px] border border-[#CBD5E1] px-3 text-[14px] font-normal text-[#0F172A]" />
          </label>
          <Select label="When" value={range} onChange={setRange} options={["1h", "24h", "7d", "30d"]} names={["1 hour", "24 hours", "7 days", "30 days"]} />
        </div>
        {board?.activity.rows.length ? (
          <ul className="m-0 mt-4 flex list-none flex-col gap-2 p-0">
            {board.activity.rows.map((row, i) => {
              const badge = ACTOR[row.actor];
              return (
                <li key={`${row.at}-${row.event}-${i}`} className="grid grid-cols-1 items-center gap-2 rounded-[12px] border border-[#EEF2F6] px-3 py-2.5 sm:grid-cols-[148px_120px_minmax(0,1fr)]">
                  <time className="text-[13px] tabular-nums text-[#475569]" dateTime={row.at}>
                    {when(row.at)}
                  </time>
                  <span className={`w-fit rounded-full px-2 py-[2px] text-[12px] font-bold ${badge.className}`}>{badge.label}</span>
                  <span className="min-w-0 text-[14.5px] text-[#0F172A]">
                    {row.leadId ? (
                      <Link href={`/master/quotes-leads?lead=${encodeURIComponent(row.leadId)}`} className="font-semibold text-[#0D47A1] no-underline hover:underline">
                        {row.name || "Open lead"}
                      </Link>
                    ) : (
                      <span className="font-semibold">{row.name || row.text}</span>
                    )}
                    {row.leadId ? <span className="text-[#334155]"> · {row.text}</span> : null}
                    {row.count > 1 ? <span className="ml-2 rounded-full bg-[#E2E8F0] px-1.5 text-[12px] font-bold text-[#334155]">×{row.count}</span> : null}
                    <span className="mt-0.5 block text-[12.5px] text-[#64748B]">
                      {row.source || "No source"}
                      {row.suburb || row.postcode ? " · " : ""}
                      <Place suburb={row.suburb} postcode={row.postcode} source={row.postcodeSource} />
                    </span>
                  </span>
                </li>
              );
            })}
          </ul>
        ) : (
          <p className="m-0 mt-3 text-[14.5px] text-[#475569]">No activity for these filters yet.</p>
        )}
      </section>

      <section aria-label="Campaigns" className="rounded-[16px] border border-[#E2E8F0] bg-white p-5">
        <h2 className="m-0 text-[18px] font-bold text-[#0F172A]">Campaigns</h2>
        <p className="m-0 mt-1 text-[14px] text-[#475569]">Suburb ideas from Signal Master, calling campaigns, and the sources already bringing leads in.</p>
        <div className="mt-3">
          <Waiting lines={board?.campaigns.waiting ?? []} />
        </div>
        {board?.campaigns.campaigns.length ? (
          <ul className="m-0 mt-4 grid list-none gap-3 p-0 lg:grid-cols-2">
            {board.campaigns.campaigns.map((c, i) => (
              <li key={`${c.kind}-${c.title}-${i}`} className="rounded-[12px] border border-[#E2E8F0] p-3">
                <div className="flex flex-wrap items-center gap-2">
                  <h3 className="m-0 text-[15.5px] font-bold text-[#0F172A]">{c.title}</h3>
                  <span className={`rounded-full px-2 py-[1px] text-[12px] font-bold ${STATUS[c.status]}`}>{c.status === "suggested" ? "Suggested" : c.status === "live" ? "Live" : "Finished"}</span>
                  {c.needsApproval ? <span className="rounded-full bg-[#FEF3C7] px-2 py-[1px] text-[12px] font-bold text-[#92400E]">Needs a person</span> : null}
                </div>
                <p className="m-0 mt-1 text-[13px] text-[#475569]">
                  {c.kind === "signal_master" ? "Signal Master" : c.kind === "calling" ? "Calling" : "Source"} · started {when(c.startedAt)}
                  {c.target ? ` · ${c.target}` : ""}
                </p>
                <p className="m-0 mt-2 text-[14px] tabular-nums text-[#0F172A]">
                  {c.visits == null ? "Visits —" : `${c.visits} visits`} · {c.leads == null ? "Leads —" : `${c.leads} leads`} · {c.quotes == null ? (c.kind === "calling" ? "Calls —" : "Quotes —") : `${c.quotes} ${c.kind === "calling" ? "calls" : "quotes"}`}
                </p>
              </li>
            ))}
          </ul>
        ) : (
          <p className="m-0 mt-3 text-[14.5px] text-[#475569]">No campaigns yet. A draft from Signal Master will show here as Suggested.</p>
        )}
      </section>

      <div className="grid gap-5 lg:grid-cols-2">
        <section aria-label="Suburb heat" className="rounded-[16px] border border-[#E2E8F0] bg-white p-5">
          <h2 className="m-0 text-[18px] font-bold text-[#0F172A]">Suburb heat</h2>
          <p className="m-0 mt-1 text-[14px] text-[#475569]">Website visits by suburb. Not matched to a person.</p>
          <div className="mt-3">
            <Waiting lines={board?.places.heatWaiting ?? []} />
          </div>
          {board?.places.heat.length ? (
            <table className="mt-3 w-full border-collapse text-left text-[14px]">
              <thead>
                <tr className="text-[12px] font-semibold text-[#475569]">
                  <th className="border-b border-[#E2E8F0] py-2">Suburb</th>
                  <th className="border-b border-[#E2E8F0] py-2">7 days</th>
                  <th className="border-b border-[#E2E8F0] py-2">30 days</th>
                </tr>
              </thead>
              <tbody>
                {board.places.heat.map((row) => (
                  <tr key={row.suburb}>
                    <td className="border-b border-[#EEF2F6] py-2 font-semibold text-[#0F172A]">
                      <Place suburb={row.suburb} state={row.state} postcode={row.postcode} source={row.postcodeSource} />
                    </td>
                    <td className="border-b border-[#EEF2F6] py-2 tabular-nums">{row.week}</td>
                    <td className="border-b border-[#EEF2F6] py-2 tabular-nums">{row.month}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          ) : (
            <p className="m-0 mt-3 text-[14.5px] text-[#475569]">No suburb visits in the last 30 days.</p>
          )}
        </section>
        <section aria-label="Signals over time" className="rounded-[16px] border border-[#E2E8F0] bg-white p-5">
          <h2 className="m-0 text-[18px] font-bold text-[#0F172A]">Signals over time</h2>
          <p className="m-0 mt-1 mb-3 text-[14px] text-[#475569]">Lead events per Sydney day.</p>
          <Trend points={board?.places.trend ?? []} />
        </section>
      </div>

      <section aria-label="Commercial prospects" className="rounded-[16px] border border-[#E2E8F0] bg-white p-5">
        <h2 className="m-0 text-[18px] font-bold text-[#0F172A]">Commercial prospects</h2>
        <p className="m-0 mt-1 text-[14px] text-[#475569]">Companies seen on a commercial or strata page. Homes are never looked up.</p>
        <div className="mt-3">
          <Waiting lines={board?.places.commercialWaiting ?? []} />
        </div>
        {board?.places.commercial.length ? (
          <ul className="m-0 mt-3 flex list-none flex-col gap-2 p-0">
            {board.places.commercial.map((c) => (
              <li key={`${c.company}-${c.at}`} className="flex flex-wrap items-baseline justify-between gap-2 text-[14.5px]">
                <span className="font-semibold text-[#0F172A]">
                  {c.company}
                  {c.domain ? <span className="font-normal text-[#64748B]"> · {c.domain}</span> : null}
                </span>
                <span className="text-[#475569]">
                  {c.page}
                  {c.suburb || c.postcode || c.state ? " · " : ""}
                  <Place suburb={c.suburb} state={c.state} postcode={c.postcode} source={c.postcodeSource} /> · {when(c.at)}
                </span>
              </li>
            ))}
          </ul>
        ) : (
          <p className="m-0 mt-3 text-[14.5px] text-[#475569]">No companies stored yet.</p>
        )}
      </section>
    </div>
  );
}

function Select({ label, value, onChange, options, names }: { label: string; value: string; onChange: (v: string) => void; options: string[]; names: string[] }) {
  return (
    <label className="flex flex-col gap-1 text-[12px] font-semibold text-[#475569]">
      {label}
      <select value={value} onChange={(e) => onChange(e.target.value)} className="h-10 rounded-[10px] border border-[#CBD5E1] bg-white px-3 text-[14px] font-normal text-[#0F172A]">
        {options.map((o, i) => (
          <option key={o || "any"} value={o}>
            {names[i]}
          </option>
        ))}
      </select>
    </label>
  );
}

const PREVIEW_LIVE: LiveData = {
  ready: { ipHash: true, geo: true },
  waiting: [],
  visitors: [
    { label: "Visitor 9F2E", page: "Quote", path: "/quote", channel: "Website", suburb: "Castle Hill", postcode: "2154", postcodeSource: "typed", state: "NSW", device: "phone", network: "unknown", seenAt: new Date().toISOString(), now: true },
    { label: "Visitor 14AB", page: "Design tool", path: "/design", channel: "Website", suburb: "Parramatta", postcode: "2150", postcodeSource: "ip", state: "NSW", device: "desktop", network: "unknown", seenAt: new Date(Date.now() - 8 * 60000).toISOString(), now: false },
    { label: "Visitor 88C1", page: "Commercial", path: "/commercial", channel: "Website", suburb: "North Sydney", postcode: "2060", postcodeSource: "ip", state: "NSW", device: "desktop", network: "unknown", seenAt: new Date(Date.now() - 2 * 60000).toISOString(), now: true },
  ],
};

const PREVIEW_BOARD: Board = {
  activity: {
    range: "24h",
    rows: [
      { at: new Date().toISOString(), actor: "customer", event: "quote_opened", text: "Opened Quote Q-1204", source: "Google", suburb: null, leadId: "lead-1", name: "Ada Nguyen", count: 1 },
      { at: new Date(Date.now() - 20 * 60000).toISOString(), actor: "installer", event: "call_out", text: "Installer called the customer", source: "Phone", suburb: null, leadId: "lead-1", name: "Ada Nguyen", count: 2 },
      { at: new Date(Date.now() - 50 * 60000).toISOString(), actor: "signal_master", event: "plan", text: "Draft plan: Group buy in Castle Hill", source: "Signal Master", suburb: "Castle Hill", leadId: "lead-2", name: null, count: 1 },
      { at: new Date(Date.now() - 70 * 60000).toISOString(), actor: "ops", event: "call_out", text: "Called the customer", source: "Phone", suburb: null, leadId: "lead-3", name: "Sam Cole", count: 1 },
    ],
  },
  campaigns: {
    waiting: ["Signal Master is in shadow mode. A campaign here is a draft. A person has to approve it before anything is sent. This screen does not send."],
    campaigns: [
      { kind: "signal_master", title: "Group buy in Castle Hill", status: "suggested", needsApproval: true, startedAt: new Date(Date.now() - 86400000).toISOString(), target: "Castle Hill", visits: null, leads: null, quotes: null },
      { kind: "source", title: "Google", status: "live", needsApproval: false, startedAt: new Date(Date.now() - 10 * 86400000).toISOString(), target: null, visits: null, leads: 18, quotes: 6 },
    ],
  },
  places: {
    heatWaiting: [],
    commercialWaiting: ["Company names wait on COMMERCIAL_LOOKUP_KEY. Lookup runs only for a hosting or VPN network on a commercial or strata page, never for a home connection."],
    heat: [
      { suburb: "Castle Hill", state: "NSW", postcode: "2154", postcodeSource: "typed", week: 14, month: 41 },
      { suburb: "Parramatta", state: "NSW", postcode: "2150", postcodeSource: "ip", week: 9, month: 22 },
    ],
    commercial: [
      { company: "Northbridge Strata", domain: "northbridge.example", page: "Commercial", suburb: "North Sydney", postcode: "2060", postcodeSource: "ip", state: "NSW", at: new Date(Date.now() - 40 * 60000).toISOString() },
    ],
    trend: [
      { day: "2026-12-12", signals: 8 },
      { day: "2026-12-13", signals: 15 },
      { day: "2026-12-14", signals: 11 },
    ],
  },
};

const PREVIEW_EMPTY_BOARD: Board = {
  activity: { range: "24h", rows: [] },
  campaigns: {
    waiting: ["Signal Master is in shadow mode. A campaign here is a draft. A person has to approve it before anything is sent. This screen does not send."],
    campaigns: [],
  },
  places: {
    heatWaiting: ["Suburb counts from website visits wait on IP_HASH_SECRET.", "Without GEOIP_DB_PATH, visit counts cannot be placed in a suburb."],
    commercialWaiting: ["Company names wait on COMMERCIAL_LOOKUP_KEY. Lookup runs only for a hosting or VPN network on a commercial or strata page, never for a home connection."],
    heat: [],
    commercial: [],
    trend: [],
  },
};
