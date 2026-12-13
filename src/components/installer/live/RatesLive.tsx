"use client";

import { useEffect, useState } from "react";
import { useLive } from "./useLive";

type R = { labourPerKwCents: number | null; batteryInstallCents: number | null; travelPerKmCents: number | null; minimumJobCents: number | null; targetMarginPct: number | null } | null;

const FIELDS: [keyof NonNullable<R>, string, string][] = [
  ["labourPerKwCents", "Labour per kW of solar", "$"],
  ["batteryInstallCents", "Battery install (each)", "$"],
  ["travelPerKmCents", "Travel per km", "$"],
  ["minimumJobCents", "Minimum job price", "$"],
  ["targetMarginPct", "Target margin", "%"],
];

/** My rates & margin: saved to your account (owner). */
export function RatesLive() {
  const { data, error, reload } = useLive<R>("/api/installers/reports/rates");
  const [form, setForm] = useState<Record<string, string>>({});
  const [msg, setMsg] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (data === null && !error) return;
    const f: Record<string, string> = {};
    for (const [k] of FIELDS) {
      const v = data?.[k];
      f[k] = v == null ? "" : k === "targetMarginPct" ? String(v) : (v / 100).toFixed(2);
    }
    setForm(f);
  }, [data, error]);

  async function save() {
    setBusy(true);
    setMsg(null);
    const body: Record<string, number | null> = {};
    for (const [k] of FIELDS) {
      const raw = form[k]?.trim();
      body[k] = !raw ? null : k === "targetMarginPct" ? Number(raw) : Math.round(Number(raw) * 100);
    }
    try {
      const r = await fetch("/api/installers/reports/rates", { method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
      const b = await r.json().catch(() => ({}));
      if (!r.ok) throw new Error(b?.message || "Couldn't save");
      setMsg("Saved.");
      reload();
    } catch (e) {
      setMsg(e instanceof Error ? e.message : "Couldn't save");
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="mx-auto mb-4 mt-4 max-w-[1180px] rounded-2xl border border-[#DCE2EE] bg-white p-4 text-[#0B1324]">
      <h2 className="m-0 text-[16px] font-bold">Your rates and margin</h2>
      <p className="m-0 mt-1 text-[13px] text-[#5A6478]">Saved to your account. Only the business owner can change them.</p>
      {error && <p className="text-[13px] text-[#B91C1C]">{error}</p>}
      <div className="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
        {FIELDS.map(([k, label, unit]) => (
          <label key={k} className="flex flex-col gap-1 text-[12.5px] text-[#5A6478]">
            {label}
            <span className="flex items-center gap-1 rounded-lg border border-[#CBD5E1] px-2">
              {unit === "$" && <span>$</span>}
              <input inputMode="decimal" className="h-10 w-full border-0 text-[14px] text-[#0B1324] outline-none" value={form[k] ?? ""} onChange={(e) => setForm({ ...form, [k]: e.target.value.replace(/[^0-9.]/g, "") })} />
              {unit === "%" && <span>%</span>}
            </span>
          </label>
        ))}
      </div>
      <div className="mt-3 flex items-center gap-3">
        <button type="button" disabled={busy} onClick={() => void save()} className="h-10 rounded-lg bg-[#F68A0A] px-4 text-[13.5px] font-bold text-[#1A1208] disabled:opacity-40">Save rates</button>
        {msg && <span className="text-[12.5px]">{msg}</span>}
      </div>
    </section>
  );
}
