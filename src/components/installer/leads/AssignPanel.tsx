"use client";

import { useCallback, useEffect, useState } from "react";
import { Modal } from "@/components/jobs/ui";
import { field, primary, secondary } from "@/components/installer/daily/ui";
import { assignInstallerLead, fetchAssignableUsersForLeads, type AssignableUser } from "@/lib/installers/leads";

const nameOf = (u: AssignableUser) => `${u.firstName ?? ""} ${u.lastName ?? ""}`.trim() || u.email;
type Terms = { version: string; terms: string[]; acknowledgement: string };

async function json<T>(url: string, init?: RequestInit): Promise<T> {
  const r = await fetch(url, { cache: "no-store", ...init });
  const b = (await r.json().catch(() => ({}))) as { data?: T; message?: string };
  if (!r.ok) throw new Error(b.message || "That didn't work. Try again.");
  return b.data as T;
}

/** Who in the business looks after this customer, and the way to hand the customer to EasyLink Operations. */
export function AssignPanel({ leadId, customerName, assignedToId, onAssigned, onHandedOver }: { leadId: string; customerName: string; assignedToId: string | null; onAssigned: () => void | Promise<void>; onHandedOver: () => void }) {
  const [team, setTeam] = useState<AssignableUser[] | null>(null);
  const [draft, setDraft] = useState(assignedToId ?? "");
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [handing, setHanding] = useState(false);

  useEffect(() => {
    fetchAssignableUsersForLeads().then(setTeam, () => setTeam([]));
  }, []);

  async function apply() {
    setBusy(true);
    setMsg(null);
    try {
      await assignInstallerLead(leadId, draft);
      await onAssigned();
      setMsg({ ok: true, text: "Assigned. They've been notified." });
    } catch (e) {
      setMsg({ ok: false, text: e instanceof Error ? e.message : "That didn't save" });
    } finally {
      setBusy(false);
    }
  }
  const close = useCallback(() => setHanding(false), []);

  return (
    <div>
      <label className="flex flex-col gap-1 text-[13.5px] font-semibold text-[#334155]">
        Looked after by
        <select className={field} value={draft} onChange={(e) => (setDraft(e.target.value), setMsg(null))} disabled={!team}>
          {team && !team.some((u) => u.id === draft) ? <option value={draft}>{draft ? "Someone no longer in your team" : "Choose…"}</option> : null}
          {(team ?? []).map((u) => <option key={u.id} value={u.id}>{nameOf(u)}</option>)}
        </select>
      </label>
      <p className="m-0 mt-1 text-[13px] text-[#5B6B80]">Only your own team is listed. Everyone in the team can still open the job and its paperwork.</p>
      <div className="mt-3 flex flex-wrap items-center gap-2">
        <button type="button" className={primary} disabled={busy || !draft || draft === assignedToId} onClick={() => void apply()}>{busy ? "Saving…" : "Assign"}</button>
        <button type="button" className={secondary} onClick={() => setHanding(true)}>Hand to EasyLink Operations</button>
      </div>
      <p role="status" className={`m-0 mt-2 text-[14px] font-semibold ${msg?.ok ? "text-[#166534]" : "text-[#B42318]"}`}>{msg?.text}</p>
      {handing ? <HandOver leadId={leadId} customerName={customerName} onClose={close} onDone={onHandedOver} /> : null}
    </div>
  );
}

function HandOver({ leadId, customerName, onClose, onDone }: { leadId: string; customerName: string; onClose: () => void; onDone: () => void }) {
  const [terms, setTerms] = useState<Terms | null>(null);
  const [reason, setReason] = useState("");
  const [agreed, setAgreed] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  useEffect(() => {
    json<Terms>("/api/installers/handback-terms").then(setTerms, (e: Error) => setError(e.message));
  }, []);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!terms) return;
    setBusy(true);
    setError(null);
    try {
      await json(`/api/installers/leads/${encodeURIComponent(leadId)}/handback`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ reason: reason.trim(), acknowledged: agreed, version: terms.version }) });
      onDone();
    } catch (err) {
      setError(err instanceof Error ? err.message : "That didn't work. Try again.");
      setBusy(false);
    }
  }

  return (
    <Modal title={`Hand ${customerName} to EasyLink Operations?`} onClose={onClose}>
      <form onSubmit={(e) => void submit(e)} className="flex flex-col gap-4 text-[14.5px] leading-[1.5] text-[#0F172A]">
        {!terms && !error ? <p className="m-0">Loading…</p> : null}
        {terms ? (
          <>
            <div>
              <h3 className="m-0 text-[15px] font-bold">Read this first</h3>
              <ul className="m-0 mt-2 flex list-disc flex-col gap-2 pl-5">{terms.terms.map((t) => <li key={t}>{t}</li>)}</ul>
            </div>
            <label className="flex flex-col gap-1 text-[13.5px] font-semibold text-[#334155]">Why are you handing this customer over?
              <textarea className={`${field} h-auto min-h-20 py-2 font-normal`} required minLength={3} maxLength={500} value={reason} onChange={(e) => setReason(e.target.value)} />
            </label>
            <label className="flex items-start gap-2.5">
              <input type="checkbox" className="mt-0.5 size-5 shrink-0 accent-[#B45F00]" checked={agreed} onChange={(e) => setAgreed(e.target.checked)} />
              <span>{terms.acknowledgement}</span>
            </label>
          </>
        ) : null}
        {error ? <p role="alert" className="m-0 text-[#B42318]">{error}</p> : null}
        <div className="flex flex-wrap gap-2">
          <button type="submit" className={primary} disabled={!terms || !agreed || reason.trim().length < 3 || busy}>{busy ? "Handing over…" : "Agree and hand over"}</button>
          <button type="button" className={secondary} onClick={onClose}>Cancel</button>
        </div>
      </form>
    </Modal>
  );
}
