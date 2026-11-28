"use client";

import { useEffect, useMemo, useState } from "react";

/**
 * Battery ↔ inverter compatibility for the Master and Installer portals:
 * every battery range with the inverters it runs on, family first (the
 * battery maker's own), then other makers on its approved list, and the CEC
 * status of both. The pricing engine quotes in the same order. Data: GET
 * /api/pricing/compatibility (no prices).
 */
type CecInv = "listed" | "not listed" | "check";
type Inv = { model: string; kw: number; phase: 1 | 3; kind: string; cec: CecInv };
type Row = {
  id: string;
  brand: string;
  range: string;
  cecStatus: string;
  cec: string;
  builtIn: boolean;
  family: Inv[];
  other: Inv[];
  rule: string;
  sources: string[];
};
type Data = {
  checked: string;
  inverterCecList: string;
  ranges: Row[];
  inverters: { series: string; status: CecInv; expires: string | null }[];
};

const BATTERY_CEC: Record<string, { label: string; cls: string }> = {
  listed: { label: "CEC listed", cls: "bg-[#E3F4EA] text-[#1D7A46] border-[#B5DEC5]" },
  "not listed": { label: "Not CEC listed", cls: "bg-[#FDE8E7] text-[#B3261E] border-[#F3B8B4]" },
  expired: { label: "CEC expired", cls: "bg-[#FDE8E7] text-[#B3261E] border-[#F3B8B4]" },
  expiring: { label: "CEC listing ending", cls: "bg-[#FDF0DC] text-[#8A4B00] border-[#F1CF9A]" },
  unknown: { label: "CEC to confirm", cls: "bg-[#EEF2F6] text-[#475569] border-[#CBD5E1]" },
};
const INV_CEC: Record<CecInv, { label: string; cls: string }> = {
  listed: { label: "CEC listed", cls: "text-[#1D7A46]" },
  "not listed": { label: "Not CEC listed", cls: "text-[#B3261E]" },
  check: { label: "CEC to confirm", cls: "text-[#64748B]" },
};

const auDate = (iso: string) => {
  const [y, m, d] = iso.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d)).toLocaleDateString("en-AU", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });
};

/** Inverters grouped by series so a range with 11 sizes reads as one line. */
function seriesOf(list: Inv[]) {
  const map = new Map<string, { name: string; sizes: string[]; cec: CecInv }>();
  for (const i of list) {
    const name = i.model.replace(/\s+\d+(\.\d+)?\s?kW.*$/i, "").replace(/\s+\d+(\.\d+)?\s?(SP|TP)$/i, "").trim() || i.model;
    const key = `${name}|${i.phase}`;
    const e = map.get(key) ?? { name: `${name} · ${i.phase === 1 ? "1-phase" : "3-phase"}`, sizes: [], cec: i.cec };
    e.sizes.push(`${+i.kw}`);
    map.set(key, e);
  }
  return [...map.values()].map((e) => ({ ...e, sizes: [...new Set(e.sizes)].sort((a, b) => +a - +b) }));
}

function InverterList({ list, tone }: { list: Inv[]; tone: "family" | "other" }) {
  if (!list.length) return <span className="text-[13px] text-[#94A3B8]">—</span>;
  return (
    <ul className="m-0 flex list-none flex-col gap-1 p-0">
      {seriesOf(list).map((s) => (
        <li key={s.name} className="text-[13px] leading-snug text-[#0F172A]">
          <span className={`mr-1.5 inline-block size-1.5 rounded-full align-middle ${tone === "family" ? "bg-[#1D7A46]" : "bg-[#1560B8]"}`} />
          {s.name} <span className="text-[#64748B]">({s.sizes.join(", ")} kW)</span>{" "}
          <span className={`text-[11.5px] font-semibold ${INV_CEC[s.cec].cls}`}>{INV_CEC[s.cec].label}</span>
        </li>
      ))}
    </ul>
  );
}

export function CompatibilityBoard({ portal }: { portal: "admin" | "installer" }) {
  const [data, setData] = useState<Data | null>(null);
  const [error, setError] = useState("");
  const [query, setQuery] = useState("");
  const [onlyOthers, setOnlyOthers] = useState(false);

  useEffect(() => {
    let live = true;
    fetch("/api/pricing/compatibility")
      .then(async (res) => {
        const body = (await res.json().catch(() => null)) as { data?: Data; message?: string } | null;
        if (!res.ok || !body?.data) throw new Error(body?.message || `Couldn't load compatibility (${res.status}).`);
        if (live) setData(body.data);
      })
      .catch((e: unknown) => live && setError(e instanceof Error ? e.message : "Couldn't load compatibility."));
    return () => {
      live = false;
    };
  }, []);

  const rows = useMemo(() => {
    const q = query.trim().toLowerCase();
    return (data?.ranges ?? []).filter((r) => {
      if (onlyOthers && !r.other.length) return false;
      if (!q) return true;
      return [r.brand, r.range, ...r.family.map((i) => i.model), ...r.other.map((i) => i.model)].join(" ").toLowerCase().includes(q);
    });
  }, [data, query, onlyOthers]);

  return (
    <section className="mx-auto w-full max-w-[1200px] px-4 py-6 md:px-6">
      <header className="mb-4 flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-[22px] font-semibold text-[#0F172A]">Battery ↔ inverter compatibility</h1>
          <p className="mt-1 max-w-[760px] text-[14px] leading-snug text-[#475569]">
            The inverters each battery runs on. <strong className="text-[#1D7A46]">Family</strong> (the battery maker&apos;s own inverters) comes first;{" "}
            <strong className="text-[#1560B8]">other</strong> makers on the battery maker&apos;s approved list are used only when no family inverter fits.
            {portal === "installer" ? " Anything not listed here won't run the battery and can't be quoted." : " Quotes and proposals are priced in this order, and a battery on any other inverter is refused."}
          </p>
        </div>
        {data ? (
          <p className="text-[12.5px] text-[#64748B]">
            Checked {auDate(data.checked)} ·{" "}
            <a href={data.inverterCecList} target="_blank" rel="noreferrer" className="font-medium text-[#1560B8] underline">
              CEC approved inverters
            </a>
          </p>
        ) : null}
      </header>

      {error ? <p className="rounded-lg border border-[#F3B8B4] bg-[#FDE8E7] px-3 py-2 text-[14px] text-[#B3261E]">{error}</p> : null}
      {!data && !error ? <p className="text-[14px] text-[#64748B]">Loading…</p> : null}

      {data ? (
        <>
          <div className="mb-3 flex flex-wrap items-center gap-4 text-[13.5px] text-[#334155]">
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search a battery or inverter (e.g. Sigenergy, SH10RT)"
              aria-label="Search batteries and inverters"
              className="h-10 w-full max-w-[380px] rounded-[10px] border border-[#CBD5E1] bg-white px-3 text-[14px]"
            />
            <label className="flex items-center gap-2">
              <input type="checkbox" checked={onlyOthers} onChange={(e) => setOnlyOthers(e.target.checked)} />
              Only batteries that run on other makers&apos; inverters
            </label>
          </div>

          <div className="overflow-x-auto rounded-xl border border-[#E2E8F0] bg-white shadow-sm">
            <table className="w-full min-w-[880px] border-collapse text-[14px]">
              <thead>
                <tr className="bg-[#F8FAFC] text-left text-[11.5px] font-semibold uppercase tracking-wide text-[#64748B]">
                  <th className="w-[22%] px-3 py-2">Battery</th>
                  <th className="w-[33%] px-3 py-2">1 · Family inverters</th>
                  <th className="w-[27%] px-3 py-2">2 · Other approved</th>
                  <th className="px-3 py-2">Rule</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((r) => (
                  <tr key={r.id} className="border-t border-[#EEF2F6] align-top">
                    <td className="px-3 py-2.5">
                      <span className="font-semibold text-[#0F172A]">{r.brand}</span> {r.range}
                      <span className={`mt-1 block w-max rounded-full border px-2 py-0.5 text-[11.5px] font-semibold ${(BATTERY_CEC[r.cecStatus] ?? BATTERY_CEC.listed).cls}`}>
                        {(BATTERY_CEC[r.cecStatus] ?? { label: r.cecStatus }).label}
                      </span>
                    </td>
                    <td className="px-3 py-2.5">
                      {r.builtIn ? <span className="text-[13px] text-[#334155]">Inverter built in</span> : <InverterList list={r.family} tone="family" />}
                    </td>
                    <td className="px-3 py-2.5">{r.builtIn ? <span className="text-[13px] text-[#94A3B8]">—</span> : <InverterList list={r.other} tone="other" />}</td>
                    <td className="px-3 py-2.5 text-[13px] leading-snug text-[#334155]">{r.rule}</td>
                  </tr>
                ))}
                {!rows.length ? (
                  <tr>
                    <td colSpan={4} className="px-3 py-4 text-[14px] text-[#64748B]">
                      No batteries match.
                    </td>
                  </tr>
                ) : null}
              </tbody>
            </table>
          </div>
          <p className="mt-3 text-[12.5px] leading-snug text-[#64748B]">
            Sources: each battery maker&apos;s compatibility list and datasheets, and the CEC approved battery and inverter lists. &ldquo;CEC to
            confirm&rdquo; inverters are quoted as normal until the weekly CEC check confirms them; an inverter found not listed gets no solar STCs.
          </p>
        </>
      ) : null}
    </section>
  );
}
