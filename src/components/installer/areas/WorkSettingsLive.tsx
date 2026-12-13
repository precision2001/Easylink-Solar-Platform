"use client";

import { useEffect, useState } from "react";
import { State } from "@/components/installer/live/Shell";
import { useLive } from "@/components/installer/live/useLive";

type Settings = {
  basePostcode: string | null; baseSuburb: string | null; radiusKm: number; jobTypes: string[];
  crews: { name: string; perDay: number[] }[]; timeOff: { from: string; to: string; who: string }[];
};
type D = {
  myRole: string; settings: Settings; weeklyCapacity: number; updatedAt: string | null;
  jobTypes: { key: string; label: string; note: string; locked: boolean; lockedReason: string | null }[];
  team: { name: string; role: string }[];
};

const DAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
const LOAD = ["Off", "1 job", "2 jobs", "3 jobs"];
const input = "rounded-lg border border-[#DCE2EE] px-2 py-1.5 text-[13px]";
const primary = "rounded-lg bg-[#1E3A8A] px-3 py-1.5 text-[13px] font-semibold text-white disabled:opacity-50";

/** Service areas › how far you travel, what jobs you take, weekly capacity and time off. Saved to your business. */
export function WorkSettingsLive() {
  const { data, error, reload } = useLive<D>("/api/installers/org/me/work-settings");
  const [s, setS] = useState<Settings | null>(null);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  const [off, setOff] = useState({ from: "", to: "", who: "" });
  const owner = data?.myRole === "owner";

  useEffect(() => {
    if (data) setS(data.settings);
  }, [data]);

  const edit = (next: Partial<Settings>) => {
    if (!s) return;
    setS({ ...s, ...next });
    setMsg(null);
  };

  async function save() {
    if (!s) return;
    setBusy(true);
    setMsg(null);
    try {
      const r = await fetch("/api/installers/org/me/work-settings", { method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify(s) });
      const b = await r.json().catch(() => ({}));
      if (!r.ok) throw new Error(b?.message || "That didn't save");
      setMsg("Saved. EasyLink uses these when it offers you jobs.");
      reload();
    } catch (e) {
      setMsg(e instanceof Error ? e.message : "That didn't save");
    } finally {
      setBusy(false);
    }
  }

  const capacity = s ? s.crews.reduce((a, c) => a + c.perDay.reduce((x, y) => x + y, 0), 0) : 0;

  return (
    <div className="mx-auto mt-4 flex max-w-[1180px] flex-col gap-4 text-[#0B1324]">
      <State error={error} loading={!data && !error} />
      {data && s && (
        <>
          <section aria-labelledby="ws-where" className="rounded-2xl border border-[#DCE2EE] bg-white p-4">
            <h2 id="ws-where" className="m-0 text-[16px] font-bold">How far you travel</h2>
            <div className="mt-2 flex flex-wrap items-end gap-3 text-[13px]">
              <label className="flex flex-col gap-1"><span className="font-semibold">Base postcode</span>
                <input className={`${input} w-24`} inputMode="numeric" maxLength={4} value={s.basePostcode ?? ""} disabled={!owner} onChange={(e) => edit({ basePostcode: e.target.value.replace(/\D/g, "") || null })} /></label>
              <label className="flex flex-col gap-1"><span className="font-semibold">Suburb</span>
                <input className={input} maxLength={80} value={s.baseSuburb ?? ""} disabled={!owner} onChange={(e) => edit({ baseSuburb: e.target.value || null })} /></label>
              <label className="flex min-w-[220px] grow flex-col gap-1"><span className="font-semibold">Travel up to {s.radiusKm} km</span>
                <input type="range" min={5} max={150} step={5} value={s.radiusKm} disabled={!owner} onChange={(e) => edit({ radiusKm: Number(e.target.value) })} /></label>
            </div>
          </section>

          <section aria-labelledby="ws-types" className="rounded-2xl border border-[#DCE2EE] bg-white p-4">
            <h2 id="ws-types" className="m-0 text-[16px] font-bold">Jobs you take</h2>
            <ul className="m-0 mt-2 grid list-none gap-2 p-0 sm:grid-cols-2">
              {data.jobTypes.map((t) => (
                <li key={t.key}>
                  <label className={`flex gap-2 rounded-xl border border-[#EEF1F7] p-2.5 text-[13px] ${t.locked ? "opacity-60" : ""}`} title={t.lockedReason ?? undefined}>
                    <input type="checkbox" disabled={!owner || t.locked} checked={s.jobTypes.includes(t.key)}
                      onChange={(e) => edit({ jobTypes: e.target.checked ? [...s.jobTypes, t.key] : s.jobTypes.filter((k) => k !== t.key) })} />
                    <span><strong>{t.label}</strong><br /><span className="text-[#5A6478]">{t.lockedReason ?? t.note}</span></span>
                  </label>
                </li>
              ))}
            </ul>
          </section>

          <section aria-labelledby="ws-week" className="rounded-2xl border border-[#DCE2EE] bg-white p-4">
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <h2 id="ws-week" className="m-0 text-[16px] font-bold">Weekly capacity</h2>
              <span className="text-[13px] text-[#5A6478]">{capacity} installs a week · click a day to change it</span>
            </div>
            {s.crews.length === 0 && <p className="m-0 mt-2 text-[13px] text-[#5A6478]">No crews yet. Add one for each team that installs together.</p>}
            <div className="overflow-x-auto">
              <table className="mt-2 w-full min-w-[640px] border-collapse text-[13px]">
                {s.crews.length > 0 && <thead><tr><th className="py-1 text-left">Crew</th>{DAYS.map((d) => <th key={d} className="py-1">{d}</th>)}<th /></tr></thead>}
                <tbody>
                  {s.crews.map((c, ci) => (
                    <tr key={ci} className="border-t border-[#EEF1F7]">
                      <td className="py-1.5 pr-2"><input className={`${input} w-full`} value={c.name} maxLength={80} disabled={!owner} aria-label="Crew name"
                        onChange={(e) => edit({ crews: s.crews.map((x, i) => (i === ci ? { ...x, name: e.target.value } : x)) })} /></td>
                      {c.perDay.map((n, di) => (
                        <td key={di} className="px-0.5 py-1.5 text-center">
                          <button type="button" disabled={!owner} aria-label={`${c.name || "Crew"}, ${DAYS[di]}: ${LOAD[n]}`}
                            className={`w-full rounded-md px-1 py-1 text-[12px] font-semibold ${n === 0 ? "bg-[#F1F5F9] text-[#5B6B80]" : n === 1 ? "bg-[#DBEAFE] text-[#1E40AF]" : "bg-[#1976D2] text-white"}`}
                            onClick={() => edit({ crews: s.crews.map((x, i) => (i === ci ? { ...x, perDay: x.perDay.map((v, j) => (j === di ? (v + 1) % 4 : v)) } : x)) })}>{LOAD[n]}</button>
                        </td>
                      ))}
                      <td className="pl-2">{owner && <button type="button" className="text-[#B42318]" onClick={() => edit({ crews: s.crews.filter((_, i) => i !== ci) })}>Remove</button>}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            {owner && s.crews.length < 10 && (
              <button type="button" className="mt-2 text-[13px] font-semibold text-[#1E3A8A]" onClick={() => edit({ crews: [...s.crews, { name: `Crew ${s.crews.length + 1}`, perDay: [1, 1, 1, 1, 1, 0, 0] }] })}>+ Add a crew</button>
            )}
          </section>

          <section aria-labelledby="ws-off" className="rounded-2xl border border-[#DCE2EE] bg-white p-4">
            <h2 id="ws-off" className="m-0 text-[16px] font-bold">Time off</h2>
            {s.timeOff.length === 0 ? <p className="m-0 mt-2 text-[13px] text-[#5A6478]">No time off booked.</p> : (
              <ul className="m-0 mt-2 list-none p-0 text-[13px]">
                {s.timeOff.map((t, i) => (
                  <li key={i} className="flex justify-between gap-2 border-t border-[#EEF1F7] py-1.5">
                    <span><strong>{t.from === t.to ? t.from : `${t.from} to ${t.to}`}</strong> · {t.who || "Whole team"}</span>
                    {owner && <button type="button" className="text-[#B42318]" onClick={() => edit({ timeOff: s.timeOff.filter((_, j) => j !== i) })}>Remove</button>}
                  </li>
                ))}
              </ul>
            )}
            {owner && (
              <div className="mt-2 flex flex-wrap items-end gap-2 text-[13px]">
                <label className="flex flex-col gap-1"><span className="font-semibold">From</span><input type="date" className={input} value={off.from} onChange={(e) => setOff({ ...off, from: e.target.value })} /></label>
                <label className="flex flex-col gap-1"><span className="font-semibold">To</span><input type="date" className={input} value={off.to} onChange={(e) => setOff({ ...off, to: e.target.value })} /></label>
                <label className="flex flex-col gap-1"><span className="font-semibold">Who</span><input className={input} placeholder="Whole team" value={off.who} maxLength={80} onChange={(e) => setOff({ ...off, who: e.target.value })} /></label>
                <button type="button" className="rounded-lg border border-[#DCE2EE] px-3 py-1.5 font-semibold" disabled={!off.from}
                  onClick={() => { edit({ timeOff: [...s.timeOff, { from: off.from, to: off.to || off.from, who: off.who }] }); setOff({ from: "", to: "", who: "" }); }}>Add</button>
              </div>
            )}
          </section>

          {owner ? (
            <div className="flex items-center gap-3">
              <button type="button" className={primary} disabled={busy} onClick={save}>{busy ? "Saving…" : "Save changes"}</button>
              {msg && <span role="status" className="text-[13px] font-semibold text-[#1E3A8A]">{msg}</span>}
            </div>
          ) : <p className="m-0 text-[12.5px] text-[#5A6478]">Only the business owner can change these.</p>}
        </>
      )}
    </div>
  );
}
