"use client";

import { useEffect, useRef, useState } from "react";

/** Chance of closing per stage and the quarter target. Staff only; saved changes are audited. */

export type SalesSettings = {
  stageChances: Record<string, number>;
  suggested: boolean;
  quarterTargetCents: number | null;
  updatedAt: string | null;
  updatedBy: string | null;
};

const STAGES: [string, string][] = [
  ["NEW_LEAD", "New lead"], ["APPOINTMENT", "Appointment"], ["SITE_ASSESSMENT", "Site assessment"], ["DESIGNING", "Designing"],
  ["PROPOSAL_SENT", "Proposal sent"], ["DEPOSIT_PAID", "Deposit paid"], ["INSTALLING", "Installing"],
];

export function SalesSettingsDialog({ initial, onClose, onSaved }: { initial: SalesSettings; onClose: () => void; onSaved: () => void }) {
  const [chances, setChances] = useState<Record<string, string>>(() => Object.fromEntries(STAGES.map(([k]) => [k, String(initial.stageChances[k] ?? 0)])));
  const [target, setTarget] = useState(initial.quarterTargetCents ? String(Math.round(initial.quarterTargetCents / 100)) : "");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const first = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    first.current?.focus();
    const k = (e: KeyboardEvent) => { if (e.key === "Escape") onClose(); };
    document.addEventListener("keydown", k);
    return () => document.removeEventListener("keydown", k);
  }, [onClose]);

  const save = async () => {
    setErr("");
    const stageChances: Record<string, number> = {};
    for (const [k, l] of STAGES) {
      const n = Number(chances[k]);
      if (!Number.isFinite(n) || n < 0 || n > 100) { setErr(`${l}: enter a number from 0 to 100.`); return; }
      stageChances[k] = Math.round(n);
    }
    const t = target.trim() === "" ? null : Number(target.replace(/[$,\s]/g, ""));
    if (t !== null && (!Number.isFinite(t) || t < 0)) { setErr("Quarter target: enter dollars, or leave it empty."); return; }
    setBusy(true);
    try {
      const r = await fetch("/api/admin/drill/settings", { method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ stageChances, quarterTargetCents: t === null ? null : Math.round(t * 100) }) });
      if (!r.ok) throw new Error((await r.json().catch(() => ({})))?.message || `Couldn’t save (${r.status})`);
      onSaved();
    } catch (e) {
      setErr(e instanceof Error ? e.message : "Couldn’t save");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="fixed inset-0 z-[1000] flex items-center justify-center bg-[rgba(10,15,25,.45)] p-4" onClick={onClose}>
      <div role="dialog" aria-modal="true" aria-labelledby="ss-title" className="w-full max-w-[520px] rounded-2xl bg-white p-5 text-[#0B1324] shadow-2xl" onClick={(e) => e.stopPropagation()}>
        <h2 id="ss-title" className="m-0 text-[20px] font-bold">Sales settings</h2>
        <p className="m-0 mt-1 text-[13.5px] text-[#39445A]">
          The chance that a lead at each stage ends up paying. The weighted pipeline and the quarter forecast use these.
          {initial.suggested ? " These are suggested starting values until you save your own." : initial.updatedAt ? ` Last changed ${new Date(initial.updatedAt).toLocaleDateString("en-AU")}${initial.updatedBy ? ` by ${initial.updatedBy}` : ""}.` : ""}
        </p>
        <div className="mt-3 grid grid-cols-2 gap-2">
          {STAGES.map(([k, l], i) => (
            <label key={k} className="flex items-center justify-between gap-2 rounded-xl bg-[#F4F6FA] px-3 py-2 text-[14px]">
              <span>{l}</span>
              <span className="flex items-center gap-1">
                <input ref={i === 0 ? first : undefined} id={`chance-${k}`} inputMode="numeric" value={chances[k]} onChange={(e) => setChances((c) => ({ ...c, [k]: e.target.value }))} className="h-10 w-16 rounded-lg border border-[#CBD5E1] bg-white px-2 text-right text-[16px]" aria-label={`${l} chance of closing, percent`} />%
              </span>
            </label>
          ))}
        </div>
        <label className="mt-3 flex items-center justify-between gap-2 text-[14px]">
          <span>Quarter sales target</span>
          <span className="flex items-center gap-1">$<input id="quarter-target" inputMode="numeric" value={target} onChange={(e) => setTarget(e.target.value)} placeholder="Not set" className="h-10 w-36 rounded-lg border border-[#CBD5E1] px-2 text-right text-[16px]" /></span>
        </label>
        {err && <p role="alert" className="m-0 mt-2 text-[13.5px] text-[#991B1B]">{err}</p>}
        <div className="mt-4 flex justify-end gap-2">
          <button type="button" onClick={onClose} className="h-11 rounded-xl border border-[#CBD5E1] bg-white px-4 font-semibold">Cancel</button>
          <button type="button" onClick={save} disabled={busy} className="h-11 rounded-xl bg-[#F68A0A] px-4 font-bold text-[#2A1500] disabled:opacity-60">{busy ? "Saving…" : "Save"}</button>
        </div>
        <p className="m-0 mt-2 text-[12px] text-[#5A6478]">Saving changes the weighted figures for everyone in Operations. The change is recorded in the audit trail.</p>
      </div>
    </div>
  );
}
