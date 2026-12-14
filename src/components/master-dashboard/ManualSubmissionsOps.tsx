"use client";

import { NSW_CER_PORTAL, isNswAddress } from "@/lib/paperwork/portals";
import { useCallback, useEffect, useState } from "react";

type Person = { id: string; name: string | null } | null;
type Item = {
  id: string; leadId: string; customer: string; address: string | null; kind: string; label: string; status: string;
  state: "on_time" | "overdue" | "overdue_backup" | "escalated" | "done"; openedAt: string; dueAt: string;
  reference: string | null; submittedAt: string | null; owner: Person; backupOwner: Person; alertCount: number;
};
type Data = { items: Item[]; staff: { id: string; name: string | null }[]; defaults: Record<string, { ownerId: string | null; backupOwnerId: string | null }>; kinds: Record<string, { label: string; slaDays: number }> };

const API = "/api/admin/cc/submissions";
const day = (iso: string | null) => (iso ? new Date(iso).toLocaleDateString("en-AU", { day: "numeric", month: "short", timeZone: "Australia/Sydney" }) : "—");
const STATE: Record<Item["state"], { text: string; cls: string }> = {
  on_time: { text: "On time", cls: "bg-[#DCFCE7] text-[#166534]" },
  overdue: { text: "Overdue · owner alerted", cls: "bg-[#FEF3C7] text-[#92400E]" },
  overdue_backup: { text: "Overdue · backup alerted", cls: "bg-[#FFEDD5] text-[#9A3412]" },
  escalated: { text: "Stuck · alerts used up", cls: "bg-[#FEE2E2] text-[#991B1B]" },
  done: { text: "Submitted", cls: "bg-[#E0E7FF] text-[#3730A3]" },
};
const sel = "rounded-[8px] border border-[#CBD5E1] bg-white px-2 py-1 text-[12.5px]";
const btn = "rounded-[8px] border border-[#CBD5E1] bg-white px-2.5 py-1 text-[12.5px] font-semibold disabled:opacity-50";

/**
 * Ops: steps a person does by hand on outside websites (network application,
 * notice of completion and meter change, STC claim). Each has an owner and a
 * backup; overdue ones alert the owner, then the backup two days later, at most
 * once a day and five times. Entering the reference number closes it.
 */
export function ManualSubmissionsOps() {
  const [data, setData] = useState<Data | null>(null);
  const [status, setStatus] = useState<"waiting" | "submitted" | "all">("waiting");
  const [err, setErr] = useState<string | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [refs, setRefs] = useState<Record<string, string>>({});

  const load = useCallback(async () => {
    try {
      const r = await fetch(`${API}?status=${status}`, { cache: "no-store" });
      const b = await r.json().catch(() => ({}));
      if (!r.ok) throw new Error(b?.message || "Couldn't load manual submissions");
      setData(b.data);
      setErr(null);
    } catch (e) { setErr(e instanceof Error ? e.message : "Couldn't load manual submissions"); }
  }, [status]);
  useEffect(() => { void load(); }, [load]);

  async function call(key: string, url: string, method: string, body: unknown) {
    setBusy(key);
    try {
      const r = await fetch(url, { method, headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
      if (!r.ok) throw new Error((await r.json().catch(() => ({})))?.message || "That didn't save");
      await load();
    } catch (e) { setErr(e instanceof Error ? e.message : "That didn't save"); } finally { setBusy(null); }
  }

  const staffOptions = (value: string | null | undefined) => (
    <>
      <option value="">— nobody —</option>
      {(data?.staff ?? []).map((s) => <option key={s.id} value={s.id}>{s.name ?? s.id}</option>)}
      {value && !(data?.staff ?? []).some((s) => s.id === value) ? <option value={value}>{value}</option> : null}
    </>
  );

  const waiting = (data?.items ?? []).filter((i) => i.status === "waiting");
  const stuck = waiting.filter((i) => i.state !== "on_time").length;

  return (
    <section aria-labelledby="subs-h" className="m-4 rounded-2xl border border-[#E3E8EF] bg-white p-4 sm:m-6">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h2 id="subs-h" className="m-0 text-[17px] font-bold">Manual submissions</h2>
        <span className="text-[12.5px] text-[#5B6B80]">{waiting.length} waiting · {stuck} overdue</span>
      </div>
      <p className="m-0 mt-1 max-w-[860px] text-[13px] text-[#475569]">
        Network applications, notices of completion and STC claims are submitted by a person on the outside website. Each has an owner and a backup.
        When one is overdue the owner is alerted, and the backup too after two days (at most once a day, five times). Enter the reference number to close it.
      </p>
      {err && <p role="alert" className="mt-2 rounded-lg bg-[#FEE2E2] px-3 py-2 text-[13px] text-[#7F1D1D]">{err}</p>}

      {data && (
        <details className="mt-3 rounded-xl border border-[#E3E8EF] p-3 text-[13px]">
          <summary className="cursor-pointer font-semibold">Default owners for new submissions</summary>
          <div className="mt-2 grid gap-2">
            {Object.entries(data.kinds).map(([k, def]) => {
              const d = data.defaults[k] ?? { ownerId: null, backupOwnerId: null };
              return (
                <div key={k} className="flex flex-wrap items-center gap-2">
                  <span className="min-w-[260px] font-semibold">{def.label} <span className="font-normal text-[#5B6B80]">· due {def.slaDays} days after the step</span></span>
                  <label className="flex items-center gap-1">Owner
                    <select className={sel} value={d.ownerId ?? ""} disabled={busy === `def-${k}`} onChange={(e) => call(`def-${k}`, `${API}/defaults`, "PUT", { [k]: { ...d, ownerId: e.target.value || null } })}>{staffOptions(d.ownerId)}</select>
                  </label>
                  <label className="flex items-center gap-1">Backup
                    <select className={sel} value={d.backupOwnerId ?? ""} disabled={busy === `def-${k}`} onChange={(e) => call(`def-${k}`, `${API}/defaults`, "PUT", { [k]: { ...d, backupOwnerId: e.target.value || null } })}>{staffOptions(d.backupOwnerId)}</select>
                  </label>
                </div>
              );
            })}
          </div>
        </details>
      )}

      <div className="mt-3 flex gap-2" role="group" aria-label="Show">
        {(["waiting", "submitted", "all"] as const).map((s) => (
          <button key={s} type="button" aria-pressed={status === s} onClick={() => setStatus(s)} className={`rounded-full px-3 py-1 text-[12.5px] font-semibold ${status === s ? "bg-[#0F172A] text-white" : "border border-[#CBD5E1] bg-white"}`}>
            {s === "waiting" ? "Waiting" : s === "submitted" ? "Submitted" : "All"}
          </button>
        ))}
      </div>

      {!data && !err && <p className="mt-3 text-[13px] text-[#5B6B80]">Loading…</p>}
      {data && data.items.length === 0 && <p className="mt-3 text-[13px] text-[#5B6B80]">Nothing here. Submissions open when a job reaches Proposal accepted or Installation completed.</p>}
      {data && data.items.length > 0 && (
        <div className="mt-3 overflow-x-auto">
          <table className="w-full min-w-[980px] border-collapse text-[13px]">
            <thead>
              <tr className="text-left text-[12px] text-[#5B6B80]">
                <th className="py-1.5 pr-3">Job</th><th className="pr-3">Submission</th><th className="pr-3">Due</th><th className="pr-3">State</th><th className="pr-3">Owner</th><th className="pr-3">Backup</th><th>Reference</th>
              </tr>
            </thead>
            <tbody>
              {data.items.map((i) => (
                <tr key={i.id} className="border-t border-[#EEF1F7] align-top">
                  <td className="py-2 pr-3"><strong>{i.customer}</strong>{i.address ? <div className="text-[12px] text-[#5B6B80]">{i.address}</div> : null}</td>
                  <td className="pr-3">{i.label}{i.kind === "notice_of_completion" && isNswAddress(i.address) ? (
                    <div><a href={NSW_CER_PORTAL.url} target="_blank" rel="noopener noreferrer" className="text-[12px] font-semibold text-[#1D4ED8] underline">NSW CER Installer Portal ↗</a></div>
                  ) : null}</td>
                  <td className="whitespace-nowrap pr-3">{day(i.dueAt)}</td>
                  <td className="pr-3"><span className={`rounded px-1.5 py-0.5 text-[11.5px] font-bold ${STATE[i.state].cls}`}>{STATE[i.state].text}</span></td>
                  <td className="pr-3">
                    {i.status === "waiting"
                      ? <select aria-label={`Owner for ${i.label}, ${i.customer}`} className={sel} value={i.owner?.id ?? ""} disabled={busy === i.id} onChange={(e) => call(i.id, `${API}/${i.id}`, "PATCH", { ownerId: e.target.value || null })}>{staffOptions(i.owner?.id)}</select>
                      : i.owner?.name ?? "—"}
                  </td>
                  <td className="pr-3">
                    {i.status === "waiting"
                      ? <select aria-label={`Backup for ${i.label}, ${i.customer}`} className={sel} value={i.backupOwner?.id ?? ""} disabled={busy === i.id} onChange={(e) => call(i.id, `${API}/${i.id}`, "PATCH", { backupOwnerId: e.target.value || null })}>{staffOptions(i.backupOwner?.id)}</select>
                      : i.backupOwner?.name ?? "—"}
                  </td>
                  <td>
                    {i.status === "waiting" ? (
                      <form className="flex gap-1.5" onSubmit={(e) => { e.preventDefault(); const v = (refs[i.id] ?? "").trim(); if (v.length >= 2) void call(i.id, `${API}/${i.id}/reference`, "POST", { reference: v }); }}>
                        <input aria-label={`Reference number for ${i.label}, ${i.customer}`} className={sel} placeholder="Reference number" value={refs[i.id] ?? ""} onChange={(e) => setRefs({ ...refs, [i.id]: e.target.value })} maxLength={80} />
                        <button type="submit" className={btn} disabled={busy === i.id || (refs[i.id] ?? "").trim().length < 2}>Submitted</button>
                      </form>
                    ) : (
                      <span>{i.reference ?? "Next step reached"} · {day(i.submittedAt)}</span>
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
