"use client";

import { useCallback, useEffect, useState } from "react";

type State = {
  state: string; networks: string[]; beforeInstall: string; certificate: { name: string; lodgedWith: string; within: string };
  afterInstall: string[]; sources: string[]; confirmed: { name: string; at: string } | null;
};

const API = "/api/admin/cc/ops/docs-by-state";
const btn = "rounded-[8px] border border-[#CBD5E1] bg-white px-3 py-1.5 text-[12.5px] font-semibold disabled:opacity-50";

/**
 * Ops: confirm each state's paperwork (certificate and network steps) before the
 * document checks rely on it. Researched from regulators' and networks' pages;
 * installers see "being confirmed" on a job until its state is confirmed here.
 */
export function StatesConfirmOps() {
  const [rows, setRows] = useState<State[] | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const load = useCallback(async () => {
    const r = await fetch(API, { cache: "no-store" });
    const b = await r.json().catch(() => ({}));
    if (r.ok) setRows(b.data); else setErr(b?.message || "Couldn't load the states");
  }, []);
  useEffect(() => { void load(); }, [load]);

  async function set(state: string, confirmed: boolean) {
    setBusy(state);
    const r = await fetch(`${API}/${state}`, { method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ confirmed }) });
    const b = await r.json().catch(() => ({}));
    if (r.ok) setRows(b.data); else setErr(b?.message || "Not saved");
    setBusy(null);
  }

  const left = (rows ?? []).filter((r) => !r.confirmed).length;
  return (
    <section id="states" aria-labelledby="states-h" className="m-4 rounded-2xl border border-[#E3E8EF] bg-white p-4 sm:m-6">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h2 id="states-h" className="m-0 text-[17px] font-bold">Paperwork by state</h2>
        <span className="text-[12.5px] text-[#5B6B80]">{rows ? (left ? `${left} of ${rows.length} to confirm` : "All confirmed") : ""}</span>
      </div>
      <p className="m-0 mt-1 max-w-[860px] text-[13px] text-[#475569]">Check each state against your own experience and the sources, then confirm it. Queensland&apos;s certificate name especially needs checking.</p>
      {err && <p role="alert" className="mt-2 rounded-lg bg-[#FEE2E2] px-3 py-2 text-[13px] text-[#7F1D1D]">{err}</p>}
      <div className="mt-3 grid gap-2">
        {(rows ?? []).map((s) => (
          <details key={s.state} className={`rounded-xl border p-3 text-[13px] ${s.confirmed ? "border-[#BBF7D0] bg-[#F0FDF4]" : "border-[#FDE68A] bg-[#FFFBEB]"}`}>
            <summary className="flex cursor-pointer flex-wrap items-center justify-between gap-2">
              <span><strong>{s.state}</strong> · {s.certificate.name}</span>
              <span className="text-[12px]">{s.confirmed ? `Confirmed by ${s.confirmed.name}, ${new Date(s.confirmed.at).toLocaleDateString("en-AU", { timeZone: "Australia/Sydney" })}` : "Not confirmed"}</span>
            </summary>
            <dl className="m-0 mt-2 grid grid-cols-[auto_1fr] gap-x-3 gap-y-1">
              <dt className="font-semibold text-[#5B6B80]">Networks</dt><dd className="m-0">{s.networks.join(", ")}</dd>
              <dt className="font-semibold text-[#5B6B80]">Before install</dt><dd className="m-0">{s.beforeInstall}</dd>
              <dt className="font-semibold text-[#5B6B80]">Certificate</dt><dd className="m-0">{s.certificate.name}. {s.certificate.lodgedWith}. {s.certificate.within}.</dd>
              <dt className="font-semibold text-[#5B6B80]">After install</dt><dd className="m-0">{s.afterInstall.join("; ")}</dd>
              <dt className="font-semibold text-[#5B6B80]">Sources</dt><dd className="m-0">{s.sources.map((u) => <a key={u} href={u} target="_blank" rel="noopener noreferrer" className="mr-3 break-all">{new URL(u).hostname}</a>)}</dd>
            </dl>
            <div className="mt-2">
              {s.confirmed
                ? <button type="button" className={btn} disabled={busy === s.state} onClick={() => void set(s.state, false)}>Undo confirmation</button>
                : <button type="button" className="rounded-[8px] bg-[#166534] px-3 py-1.5 text-[12.5px] font-semibold text-white disabled:opacity-50" disabled={busy === s.state} onClick={() => void set(s.state, true)}>Confirm {s.state}</button>}
            </div>
          </details>
        ))}
      </div>
    </section>
  );
}
