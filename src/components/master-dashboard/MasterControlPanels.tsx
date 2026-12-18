"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { getControlPanels } from "@/components/master-dashboard/controlPanelsApi";
import { kindLabel, type PanelListRow, type PanelSummary } from "@/lib/admin/control-panels";

const LIMIT = 25;
const KINDS = [["all", "All"], ["customer", "Customers"], ["installer", "Installers"]] as const;
type Kind = (typeof KINDS)[number][0];
const day = (iso: string) => new Date(iso).toLocaleDateString("en-AU", { timeZone: "Australia/Sydney", day: "numeric", month: "short", year: "numeric" });
const n = (v: number) => v.toLocaleString("en-AU");

/** Ops: every customer's and installer's control panel. Read only (stage 1). */
export function MasterControlPanels() {
  const [kind, setKind] = useState<Kind>("all");
  const [q, setQ] = useState("");
  const [page, setPage] = useState(1);
  const [tries, setTries] = useState(0);
  const [list, setList] = useState<{ rows: PanelListRow[]; total: number } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(true);
  const [summary, setSummary] = useState<PanelSummary | null>(null);

  useEffect(() => {
    const stop = new AbortController();
    const t = setTimeout(() => {
      setBusy(true);
      getControlPanels<PanelListRow[]>(`?${new URLSearchParams({ kind, q: q.trim(), page: String(page), limit: String(LIMIT) })}`, stop.signal)
        .then((r) => { setList({ rows: r.data, total: r.total }); setError(null); })
        .catch((e: unknown) => { if (!stop.signal.aborted) setError(e instanceof Error ? e.message : "Couldn't load control panels. Try again."); })
        .finally(() => { if (!stop.signal.aborted) setBusy(false); });
    }, 250);
    return () => { clearTimeout(t); stop.abort(); };
  }, [kind, q, page, tries]);

  useEffect(() => {
    const stop = new AbortController();
    getControlPanels<PanelSummary>("/summary", stop.signal).then((r) => setSummary(r.data)).catch(() => undefined);
    return () => stop.abort();
  }, [tries]);

  const pages = list ? Math.max(1, Math.ceil(list.total / LIMIT)) : 1;
  const missing = summary && !summary.complete
    ? [summary.customers, summary.jobsWithoutSignIn, summary.installers].reduce((t, c) => t + Math.max(0, c.expected - c.panels), 0)
    : 0;

  return (
    <div className="flex min-h-full flex-col text-[#0F172A]">
      <header className="border-b border-[#E3E8EF] bg-white px-4 py-3.5 md:px-8">
        <nav aria-label="Breadcrumb" className="text-[13px] text-[#5B6B80]">
          AI operations <span aria-hidden="true">/</span> <span className="font-semibold text-[#0F172A]">Control panels</span>
        </nav>
      </header>
      <div className="mx-auto flex w-full max-w-[1400px] flex-col gap-4 px-4 py-6 pb-14 md:px-8">
        <div>
          <h1 className="m-0 text-[26px] font-bold tracking-[-0.01em]">Control panels</h1>
          <p className="m-0 mt-1 text-[14px] text-[#475569]">One panel for every customer and installer. Open one to see what is in force and what decided it.</p>
        </div>
        <p className="m-0 rounded-[12px] border border-[#BFDBFE] bg-[#EFF6FF] px-4 py-3 text-[14px] text-[#1E3A8A]">
          View only for now. These panels show how the portals already behave. Settings for one account come in a later stage.
        </p>

        {summary && (
          <dl className="m-0 grid gap-3 sm:grid-cols-3">
            {([["Customers", summary.customers], ["Customers with no sign-in yet", summary.jobsWithoutSignIn], ["Installers", summary.installers]] as const).map(([label, c]) => (
              <div key={label} className="rounded-[14px] border border-[#E3E8EF] bg-white px-4 py-3">
                <dt className="text-[13px] font-semibold text-[#5B6B80]">{label}</dt>
                <dd className="m-0 text-[22px] font-bold tabular-nums">{n(c.panels)}</dd>
                {c.panels !== c.expected && <dd className="m-0 text-[13px] text-[#92400E]">{n(c.expected)} expected</dd>}
              </div>
            ))}
          </dl>
        )}
        {summary && !summary.complete && (
          <p role="status" className="m-0 rounded-[12px] border border-[#FDE68A] bg-[#FFFBEB] px-4 py-3 text-[14px] text-[#713F12]">
            {missing ? `${n(missing)} ${missing === 1 ? "account is" : "accounts are"} still getting a panel.` : "Some panels are being tidied up."} This updates every 10 minutes.
          </p>
        )}

        <section aria-label="Accounts" className="rounded-[16px] border border-[#E3E8EF] bg-white p-3.5">
          <div className="flex flex-wrap items-center gap-2.5 pb-3">
            <input
              type="search"
              value={q}
              maxLength={100}
              onChange={(e) => { setQ(e.target.value); setPage(1); }}
              placeholder="Search by name or address"
              aria-label="Search accounts"
              className="min-h-[44px] min-w-0 flex-[1_1_240px] rounded-[10px] border border-[#CBD5E1] px-3.5 text-[14px]"
            />
            {KINDS.map(([k, label]) => (
              <button key={k} type="button" aria-pressed={kind === k} onClick={() => { setKind(k); setPage(1); }}
                className={`min-h-[44px] rounded-full border px-3.5 text-[13.5px] font-semibold ${kind === k ? "border-[#0B4A7A] bg-[#0B4A7A] text-white" : "border-[#CBD5E1] bg-white text-[#334155]"}`}>
                {label}
              </button>
            ))}
          </div>

          {error ? (
            <div role="alert" className="flex flex-wrap items-center gap-3 rounded-[12px] bg-[#FEF2F2] px-4 py-3 text-[14px] text-[#7F1D1D]">
              <span className="grow">{error}</span>
              <button type="button" onClick={() => setTries((t) => t + 1)} className="min-h-[44px] rounded-[10px] border border-[#FCA5A5] bg-white px-4 font-semibold">Try again</button>
            </div>
          ) : !list ? (
            <p role="status" className="m-0 px-1 py-6 text-[14px] text-[#5B6B80]">Loading control panels…</p>
          ) : list.rows.length === 0 ? (
            <p role="status" className="m-0 rounded-[12px] bg-[#F4F6FA] px-4 py-5 text-[14px] text-[#475569]">
              {q.trim() || kind !== "all" ? "No account matches. Try a different name or filter." : "No panels yet. They are added within 10 minutes of the server starting."}
            </p>
          ) : (
            <div className={`relative overflow-x-auto ${busy ? "opacity-60" : ""}`} aria-busy={busy}>
              <table className="w-full min-w-[680px] border-collapse text-left text-[14px]">
                <thead>
                  <tr className="border-b border-[#E3E8EF] bg-[#F8FAFC] text-[12.5px] text-[#475569]">
                    <th scope="col" className="px-3.5 py-2.5 font-semibold">Account</th>
                    <th scope="col" className="px-3.5 py-2.5 font-semibold">Type</th>
                    <th scope="col" className="px-3.5 py-2.5 font-semibold">Panel since</th>
                    <th scope="col" className="px-3.5 py-2.5"><span className="sr-only">Open</span></th>
                  </tr>
                </thead>
                <tbody>
                  {list.rows.map((r) => (
                    <tr key={r.id} className="border-b border-[#EEF2F6] last:border-b-0">
                      <th scope="row" className="px-3.5 py-2.5 font-normal">
                        <span className="block font-semibold">{r.name}</span>
                        {r.detail && <span className="block text-[12.5px] text-[#5B6B80]">{r.detail}</span>}
                      </th>
                      <td className="px-3.5 py-2.5">{kindLabel(r.kind, r.signIn)}</td>
                      <td className="whitespace-nowrap px-3.5 py-2.5">{day(r.createdAt)}</td>
                      <td className="px-3.5 py-1 text-right">
                        <Link href={`/master/control-panels/${r.id}`} aria-label={`Open ${r.name}`} className="inline-flex min-h-[44px] items-center font-semibold text-[#0B4A7A] underline">Open</Link>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          {!error && list && list.total > 0 && (
            <div className="flex flex-wrap items-center justify-between gap-3 px-1 pt-3 text-[13px] text-[#5B6B80]">
              <span role="status">{n((page - 1) * LIMIT + 1)} to {n(Math.min(page * LIMIT, list.total))} of {n(list.total)}</span>
              {pages > 1 && (
                <span className="flex gap-2">
                  <button type="button" disabled={page <= 1 || busy} onClick={() => setPage((p) => p - 1)} className="min-h-[44px] rounded-[10px] border border-[#CBD5E1] bg-white px-4 font-semibold text-[#0F172A] disabled:opacity-50">Previous</button>
                  <button type="button" disabled={page >= pages || busy} onClick={() => setPage((p) => p + 1)} className="min-h-[44px] rounded-[10px] border border-[#CBD5E1] bg-white px-4 font-semibold text-[#0F172A] disabled:opacity-50">Next</button>
                </span>
              )}
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
