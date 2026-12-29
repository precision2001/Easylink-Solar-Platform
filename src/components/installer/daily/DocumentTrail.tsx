"use client";

import { useState } from "react";
import { useLive } from "@/components/installer/live/useLive";
import { shortFileName } from "@/lib/installers/site-documents";
import { Panel, secondary } from "./ui";

type Row = { id: string; leadId: string | null; action: "added" | "removed" | "restored"; fileName: string; reason: string | null; who: string; at: string; canRestore: boolean };
const DID = { added: "added", removed: "removed", restored: "put back" };
const when = (iso: string) => new Date(iso).toLocaleString("en-AU", { day: "numeric", month: "short", year: "numeric", hour: "numeric", minute: "2-digit", timeZone: "Australia/Sydney" });

/** Every document added, removed or put back for this customer, by whom. Nobody can edit it. */
export function DocumentTrail({ customerId, onChanged }: { customerId: string; onChanged: () => void }) {
  const { data, error, reload } = useLive<Row[]>(`/api/installers/customer-documents/history?customerId=${encodeURIComponent(customerId)}`);
  const [busy, setBusy] = useState<string | null>(null);
  const [msg, setMsg] = useState<string | null>(null);
  const [all, setAll] = useState(false);

  async function restore(r: Row) {
    setBusy(r.id);
    setMsg(null);
    const res = await fetch(`/api/installers/customer-documents/history/${encodeURIComponent(r.id)}/restore`, { method: "POST" }).catch(() => null);
    if (res?.ok) onChanged();
    else setMsg(((await res?.json().catch(() => null)) as { message?: string } | null)?.message ?? "That didn't work. Try again.");
    setBusy(null);
    reload();
  }

  const rows = data ?? [];
  return (
    <Panel title="Document trail" note="Anyone in your team can add or remove paperwork. Every change is kept here and can't be edited. It starts from 30 December 2026.">
      {error ? <p role="alert" className="m-0 text-[14px] text-[#B42318]">{error}</p> : !data ? <p className="m-0 text-[14px] text-[#5B6B80]">Loading…</p> : rows.length === 0 ? <p className="m-0 text-[14px] text-[#5B6B80]">No changes recorded yet.</p> : (
        <ul className="m-0 list-none p-0">
          {(all ? rows : rows.slice(0, 8)).map((r) => (
            <li key={r.id} className="flex flex-wrap items-center gap-x-3 gap-y-1 border-t border-[#EEF2F6] py-2.5 text-[14px]">
              <span className="min-w-0 flex-[1_1_240px]">
                <b className="break-all">{shortFileName(r.fileName)}</b> {DID[r.action]}
                <span className="block text-[13px] text-[#5B6B80]">{r.who}, {when(r.at)}{r.reason ? `. Reason: ${r.reason}` : ""}</span>
              </span>
              {r.canRestore ? <button type="button" className={secondary} disabled={busy === r.id} onClick={() => void restore(r)} aria-label={`Put back ${shortFileName(r.fileName)}`}>{busy === r.id ? "Working…" : "Put back"}</button> : null}
            </li>
          ))}
        </ul>
      )}
      {msg ? <p role="alert" className="m-0 mt-2 text-[14px] text-[#B42318]">{msg}</p> : null}
      {rows.length > 8 ? <button type="button" className={`${secondary} mt-3`} onClick={() => setAll(!all)}>{all ? "Show fewer" : `Show all ${rows.length}`}</button> : null}
    </Panel>
  );
}
