"use client";

import { useCallback, useEffect, useState } from "react";

type KindResult = { rows: number; ok: boolean; error?: string; at?: string };
type Status = { at: string | null; kinds: Partial<Record<"module" | "inverter" | "battery", KindResult>> };
type Hit = { kind: string; manufacturer: string; brand: string | null; series: string | null; model: string; ratingKw: number | null; usableKwh: number | null; fireTested: boolean | null; approvedAt: string | null; expiresAt: string | null };

const API = "/api/admin/cc/cec";
const LABEL = { module: "Panels", inverter: "Inverters", battery: "Batteries" } as const;
const day = (iso: string | null | undefined) => (iso ? new Date(iso).toLocaleDateString("en-AU", { day: "numeric", month: "short", year: "numeric", timeZone: "Australia/Sydney" }) : "—");
const btn = "rounded-[8px] border border-[#CBD5E1] bg-white px-3 py-1.5 text-[13px] font-semibold disabled:opacity-50";

/**
 * Ops: the CEC approved product lists (panels, inverters, batteries) imported
 * weekly from the Clean Energy Regulator. The STC pack check looks models up
 * here. Search to find the exact CEC model number for a price-book item.
 */
export function CecListsOps() {
  const [status, setStatus] = useState<Status | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [q, setQ] = useState("");
  const [hits, setHits] = useState<Hit[] | null>(null);

  const load = useCallback(async () => {
    try {
      const r = await fetch(`${API}/status`, { cache: "no-store" });
      const b = await r.json().catch(() => ({}));
      if (!r.ok) throw new Error(b?.message || "Couldn't load the CEC lists");
      setStatus(b.data);
      setErr(null);
    } catch (e) { setErr(e instanceof Error ? e.message : "Couldn't load the CEC lists"); }
  }, []);
  useEffect(() => { void load(); }, [load]);

  async function importNow() {
    setBusy(true);
    try {
      const r = await fetch(`${API}/import`, { method: "POST" });
      const b = await r.json().catch(() => ({}));
      if (!r.ok) throw new Error(b?.message || "Import failed");
      setStatus(b.data);
    } catch (e) { setErr(e instanceof Error ? e.message : "Import failed"); } finally { setBusy(false); }
  }

  async function search(e: React.FormEvent) {
    e.preventDefault();
    if (q.trim().length < 2) return;
    try {
      const r = await fetch(`${API}/search?q=${encodeURIComponent(q.trim())}`, { cache: "no-store" });
      const b = await r.json().catch(() => ({}));
      if (!r.ok) throw new Error(b?.message || "Search failed");
      setHits(b.data);
    } catch (e2) { setErr(e2 instanceof Error ? e2.message : "Search failed"); }
  }

  const now = Date.now();
  return (
    <section aria-labelledby="cec-h" className="m-4 rounded-2xl border border-[#E3E8EF] bg-white p-4 sm:m-6">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h2 id="cec-h" className="m-0 text-[17px] font-bold">CEC approved product lists</h2>
        <button type="button" className={btn} disabled={busy} onClick={importNow}>{busy ? "Importing…" : "Import now"}</button>
      </div>
      <p className="m-0 mt-1 max-w-[860px] text-[13px] text-[#475569]">
        Imported every week from the Clean Energy Regulator&apos;s published lists. The STC pack check looks each panel, inverter and battery model up for the install date.
      </p>
      {err && <p role="alert" className="mt-2 rounded-lg bg-[#FEE2E2] px-3 py-2 text-[13px] text-[#7F1D1D]">{err}</p>}
      {status && (
        <div className="mt-3 grid gap-3 sm:grid-cols-3">
          {(["module", "inverter", "battery"] as const).map((k) => {
            const r = status.kinds[k];
            return (
              <div key={k} className={`rounded-xl border px-3 py-2 ${r && !r.ok ? "border-[#FCA5A5] bg-[#FEF2F2]" : "border-[#E3E8EF]"}`}>
                <div className="text-[12px] font-semibold text-[#5B6B80]">{LABEL[k]}</div>
                <div className="text-[20px] font-extrabold">{r?.rows ? r.rows.toLocaleString("en-AU") : "—"}</div>
                <div className="text-[11.5px] text-[#5B6B80]">{r?.ok ? `Imported ${day(r.at)}` : r?.error ? `Last import failed: ${r.error}` : "Not imported yet"}</div>
              </div>
            );
          })}
        </div>
      )}
      <form onSubmit={search} className="mt-3 flex flex-wrap gap-2">
        <label className="sr-only" htmlFor="cec-q">Search the CEC lists</label>
        <input id="cec-q" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search by brand or model, e.g. Trina Vertex 440" className="min-w-[280px] flex-1 rounded-[8px] border border-[#CBD5E1] px-3 py-1.5 text-[13px]" />
        <button type="submit" className={btn} disabled={q.trim().length < 2}>Search</button>
      </form>
      {hits && (hits.length === 0 ? <p className="mt-2 text-[13px] text-[#5B6B80]">No match on the lists.</p> : (
        <div className="mt-2 overflow-x-auto">
          <table className="w-full min-w-[760px] border-collapse text-[13px]">
            <thead><tr className="text-left text-[12px] text-[#5B6B80]"><th className="py-1.5 pr-3">Type</th><th className="pr-3">Manufacturer</th><th className="pr-3">Model number</th><th className="pr-3">Rating</th><th>Listed until</th></tr></thead>
            <tbody>
              {hits.map((h, i) => {
                const expired = h.expiresAt && new Date(h.expiresAt).getTime() < now;
                return (
                  <tr key={i} className="border-t border-[#EEF1F7]">
                    <td className="py-1.5 pr-3">{LABEL[h.kind as keyof typeof LABEL] ?? h.kind}</td>
                    <td className="pr-3">{h.brand ? `${h.brand} · ` : ""}{h.manufacturer}</td>
                    <td className="pr-3 font-mono text-[12.5px]">{h.model}</td>
                    <td className="pr-3">{h.ratingKw != null ? `${h.ratingKw} kW` : h.usableKwh != null ? `${h.usableKwh} kWh usable` : "—"}</td>
                    <td className={expired ? "font-semibold text-[#B42318]" : ""}>{day(h.expiresAt)}{expired ? " (expired)" : ""}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      ))}
    </section>
  );
}
