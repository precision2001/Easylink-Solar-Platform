"use client";

import { useCallback, useEffect, useState } from "react";

type Status = { listed: boolean; reason: string; expiresAt: string | null } | null;
type Item = { id: string; section: string; kind: "module" | "inverter" | "battery"; name: string; size: string | null; model: string | null; status: Status };
type Flag = { quoteId: string; number: string; product: string; problem: string };
type Hit = { manufacturer: string; brand: string | null; model: string; expiresAt: string | null };

const API = "/api/admin/cc/cec";
const day = (iso: string | null | undefined) => (iso ? new Date(iso).toLocaleDateString("en-AU", { day: "numeric", month: "short", year: "numeric", timeZone: "Australia/Sydney" }) : "—");
const btn = "rounded-[8px] border border-[#CBD5E1] bg-white px-2.5 py-1 text-[12.5px] font-semibold disabled:opacity-50";
const SECTION: Record<string, string> = { panels: "Panels", inverters: "Inverters", batteries: "Batteries" };

/**
 * Ops: the CEC model number behind each Pricing Engine panel, inverter and
 * battery. With it set, open quotes are checked every day and the installer is
 * told when a product is off the CEC list or comes off within 30 days.
 */
export function CecPriceBookOps() {
  const [items, setItems] = useState<Item[] | null>(null);
  const [flags, setFlags] = useState<Flag[]>([]);
  const [err, setErr] = useState<string | null>(null);
  const [editing, setEditing] = useState<string | null>(null);
  const [q, setQ] = useState("");
  const [hits, setHits] = useState<Hit[] | null>(null);
  const [busy, setBusy] = useState(false);
  const [showAll, setShowAll] = useState(false);

  const load = useCallback(async () => {
    try {
      const r = await fetch(`${API}/price-book`, { cache: "no-store" });
      const b = await r.json().catch(() => ({}));
      if (!r.ok) throw new Error(b?.message || "Couldn't load the price book");
      setItems(b.data.items);
      setFlags(b.data.quotes);
      setErr(null);
    } catch (e) { setErr(e instanceof Error ? e.message : "Couldn't load the price book"); }
  }, []);
  useEffect(() => { void load(); }, [load]);

  async function search(kind: string) {
    if (q.trim().length < 2) return;
    const r = await fetch(`${API}/search?kind=${kind}&q=${encodeURIComponent(q.trim())}`, { cache: "no-store" });
    const b = await r.json().catch(() => ({}));
    setHits(r.ok ? b.data : []);
  }

  async function save(id: string, model: string | null) {
    setBusy(true);
    try {
      const r = await fetch(`${API}/price-book/${encodeURIComponent(id)}`, { method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ model }) });
      const b = await r.json().catch(() => ({}));
      if (!r.ok) throw new Error(b?.message || "Not saved");
      setItems(b.data);
      setEditing(null);
      setHits(null);
      setQ("");
      void load();
    } catch (e) { setErr(e instanceof Error ? e.message : "Not saved"); } finally { setBusy(false); }
  }

  const missing = (items ?? []).filter((i) => !i.model).length;
  const shown = (items ?? []).filter((i) => showAll || !i.model || (i.status && !i.status.listed));
  return (
    <section aria-labelledby="cecpb-h" className="m-4 rounded-2xl border border-[#E3E8EF] bg-white p-4 sm:m-6">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h2 id="cecpb-h" className="m-0 text-[17px] font-bold">CEC model numbers for the price book</h2>
        <span className="text-[12.5px] text-[#5B6B80]">{items ? `${missing} of ${items.length} still to set` : ""}</span>
      </div>
      <p className="m-0 mt-1 max-w-[860px] text-[13px] text-[#475569]">Pick the exact CEC model for each panel, inverter and battery. Open quotes are then checked every day, and the installer is told when a product is off the list or comes off it within 30 days.</p>
      {err && <p role="alert" className="mt-2 rounded-lg bg-[#FEE2E2] px-3 py-2 text-[13px] text-[#7F1D1D]">{err}</p>}

      {flags.length > 0 && (
        <div className="mt-3 rounded-xl border-l-4 border-[#DC2626] bg-[#FEF2F2] p-3 text-[13px]">
          <strong>Open quotes with a problem product ({new Set(flags.map((f) => f.quoteId)).size})</strong>
          <ul className="m-0 mt-1 pl-5">{flags.slice(0, 20).map((f, i) => <li key={i}>{f.number}: {f.problem}</li>)}</ul>
        </div>
      )}

      <label className="mt-3 flex items-center gap-2 text-[13px]"><input type="checkbox" checked={showAll} onChange={(e) => setShowAll(e.target.checked)} /> Show items already set</label>
      {!items && !err && <p className="mt-2 text-[13px] text-[#5B6B80]">Loading…</p>}
      {items && shown.length === 0 && <p className="mt-2 text-[13px] text-[#166534]">Every price-book product has a CEC model, and all are listed.</p>}
      {shown.length > 0 && (
        <div className="mt-2 overflow-x-auto">
          <table className="w-full min-w-[820px] border-collapse text-[13px]">
            <thead><tr className="text-left text-[12px] text-[#5B6B80]"><th className="py-1.5 pr-3">Type</th><th className="pr-3">Price-book product</th><th className="pr-3">CEC model</th><th className="pr-3">On the list</th><th /></tr></thead>
            <tbody>
              {shown.map((i) => (
                <tr key={i.id} className="border-t border-[#EEF1F7] align-top">
                  <td className="py-2 pr-3">{SECTION[i.section] ?? i.section}</td>
                  <td className="pr-3">{i.name}{i.size ? <span className="text-[#5B6B80]"> · {i.size}</span> : null}</td>
                  <td className="pr-3 font-mono text-[12.5px]">{i.model ?? <span className="font-sans text-[#B45309]">Not set</span>}</td>
                  <td className={`pr-3 ${i.status && !i.status.listed ? "font-semibold text-[#B42318]" : ""}`}>{i.status ? (i.status.listed ? `Until ${day(i.status.expiresAt)}` : i.status.reason) : "—"}</td>
                  <td className="whitespace-nowrap">
                    {editing === i.id ? (
                      <div className="grid w-[340px] gap-1.5">
                        <form className="flex gap-1.5" onSubmit={(e) => { e.preventDefault(); void search(i.kind); }}>
                          <input autoFocus aria-label={`Search the CEC list for ${i.name}`} className="flex-1 rounded-[8px] border border-[#CBD5E1] px-2 py-1" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Brand or model" />
                          <button type="submit" className={btn}>Search</button>
                          <button type="button" className={btn} onClick={() => { setEditing(null); setHits(null); }}>Cancel</button>
                        </form>
                        {hits && (hits.length === 0 ? <span className="text-[12px] text-[#5B6B80]">No match.</span> : (
                          <ul className="m-0 max-h-[200px] list-none overflow-y-auto rounded-lg border border-[#E3E8EF] p-0">
                            {hits.map((h, k) => (
                              <li key={k}><button type="button" disabled={busy} onClick={() => void save(i.id, h.model)} className="w-full px-2 py-1.5 text-left text-[12.5px] hover:bg-[#EFF6FF]"><span className="font-mono">{h.model}</span> <span className="text-[#5B6B80]">· {h.brand ?? h.manufacturer} · until {day(h.expiresAt)}</span></button></li>
                            ))}
                          </ul>
                        ))}
                        {i.model && <button type="button" className={btn} disabled={busy} onClick={() => void save(i.id, null)}>Clear the CEC model</button>}
                      </div>
                    ) : (
                      <button type="button" className={btn} onClick={() => { setEditing(i.id); setQ(i.name.split(" ").slice(0, 2).join(" ")); setHits(null); }}>{i.model ? "Change" : "Set CEC model"}</button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}
