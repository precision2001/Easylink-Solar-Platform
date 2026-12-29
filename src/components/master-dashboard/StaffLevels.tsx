"use client";

import { useCallback, useEffect, useState } from "react";
import { Dialog, day, para, send, time } from "@/components/master-dashboard/installers/shared";
import { LEVELS, levelLabel, type StaffLevel } from "@/lib/admin/staff-levels";

const API = "/api/admin/staff-levels";
type Person = { id: string; name: string; email: string; level: StaffLevel; lastActiveAt: string | null };
type Data = { staff: Person[]; history: { id: string; at: string; what: string; who: string }[] };

/** Admin > Staff & roles: who works at EasyLink and what they may do. Only owners change it. */
export function StaffLevels() {
  const [data, setData] = useState<Data | null>(null);
  const [me, setMe] = useState<{ id: string; level: StaffLevel } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [change, setChange] = useState<{ p: Person; level: StaffLevel } | null>(null);
  const load = useCallback(() => Promise.all([send<Data>(API), send<{ id: string; level: StaffLevel }>(`${API}/me`)]).then(([d, m]) => (setData(d), setMe(m)), (e: Error) => setError(e.message)), []);
  useEffect(() => void load(), [load]);
  const owner = me?.level === "OWNER";

  return (
    <section aria-label="Staff access" className="mx-4 mb-14 mt-4 flex flex-col gap-4 rounded-[14px] border border-[#E3E8EF] bg-white p-[18px] sm:mx-8">
      <div>
        <h2 className="m-0 text-[18px] font-bold text-[#0F172A]">Staff access</h2>
        <p className="m-0 mt-1 text-[14px] text-[#475569]">What each EasyLink login can do. {me && !owner ? "Only an owner can change this." : "A new staff login can only look until you choose a level."}</p>
      </div>
      {error ? <p role="alert" className="m-0 text-[14px] text-[#B42318]">{error}</p> : null}
      {notice ? <p role="status" className="m-0 rounded-[10px] border border-[#A7E3BD] bg-[#F0FDF4] px-3 py-2 text-[14px] font-semibold text-[#166534]">{notice}</p> : null}
      {!data ? (error ? null : <p className="m-0 text-[14px] text-[#5B6B80]">Loading…</p>) : (
        <ul className="m-0 list-none p-0" data-clarity-mask="true">
          {data.staff.map((p) => (
            <li key={p.id} className="flex flex-wrap items-center gap-x-4 gap-y-2 border-t border-[#EEF2F6] py-3">
              <span className="min-w-0 flex-[1_1_240px]"><b className="block text-[15px]">{p.name}{p.id === me?.id ? " (you)" : ""}</b><span className="block break-words text-[13px] text-[#5B6B80]">{p.email}{p.lastActiveAt ? `, last active ${day(p.lastActiveAt)}` : ""}</span></span>
              {owner && p.id !== me?.id ? (
                <select aria-label={`Access for ${p.name}`} value={p.level} onChange={(e) => setChange({ p, level: e.target.value as StaffLevel })} className="min-h-11 rounded-[10px] border border-[#CBD5E1] bg-white px-3 text-[16px]">
                  {LEVELS.map((l) => <option key={l.key} value={l.key}>{l.label}</option>)}
                </select>
              ) : <span className="text-[14px] font-semibold">{levelLabel(p.level)}</span>}
            </li>
          ))}
        </ul>
      )}
      <dl className="m-0 grid gap-x-4 gap-y-2 rounded-[10px] bg-[#F8FAFC] p-3 text-[14px] sm:grid-cols-[auto_minmax(0,1fr)]">
        {LEVELS.map((l) => <div key={l.key} className="contents"><dt className="font-bold">{l.label}</dt><dd className="m-0 text-[#475569]">{l.can}</dd></div>)}
      </dl>
      {data?.history.length ? (
        <div>
          <h3 className="m-0 mb-1 text-[16px] font-bold">Changes</h3>
          <ul className="m-0 list-none p-0" data-clarity-mask="true">{data.history.map((h) => <li key={h.id} className="border-t border-[#EEF2F6] py-2 text-[14px]">{h.what}<span className="block text-[13px] text-[#5B6B80]">{h.who}, {time(h.at)}</span></li>)}</ul>
        </div>
      ) : null}
      {change ? (
        <Dialog title={`Make ${change.p.name} ${levelLabel(change.level)}?`} submit="Change access" red={change.level === "OWNER"} onClose={() => setChange(null)} onSubmit={async () => { await send(`${API}/${change.p.id}`, "PUT", { level: change.level }); setNotice(`${change.p.name} is now ${levelLabel(change.level)}.`); setChange(null); await load(); }}>
          <p className={para}>{LEVELS.find((l) => l.key === change.level)?.can} It applies straight away.</p>
        </Dialog>
      ) : null}
    </section>
  );
}
