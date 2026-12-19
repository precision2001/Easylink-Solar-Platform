"use client";

import { useCallback, useEffect, useState } from "react";

/**
 * The optional meter change step on a job (C31, C32). Ops sees labelled actions
 * (request documents, email the retailer, email the customer, once more if the
 * retailer doesn't confirm, mark not needed) and the automation, all visible
 * with a status and a log. Installers see where it stands and can be asked for documents.
 */
type LogEntry = { at: string; action: string; by: string; detail?: string };
type Meter = {
  status: "open" | "not_needed" | "done";
  auto: boolean;
  requestState: string;
  step: string;
  notNeededReason: string | null;
  lastError: string | null;
  requestTo: string | null;
  requestSentAt: string | null;
  customerAskedAt: string | null;
  acknowledgedAt: string | null;
  meterDate: string | null;
  retailerRemindedAt: string | null;
  swappedAt: string | null;
  followUpBusinessDays: number;
  log: LogEntry[];
  job: { customer: string; address: string | null; nmi: string | null; nmiValid: boolean; meterNumber: string | null; hasCertificate: boolean; hasMeterPhoto: boolean; installedAt: string | null; customerEmail: boolean; customerEmailOn: boolean };
  retailer: { name: string | null; email: string | null; problem: string | null };
};

const when = (iso: string | null) => (iso ? new Date(iso).toLocaleString("en-AU", { timeZone: "Australia/Sydney", dateStyle: "medium", timeStyle: "short" }) : null);
const dateOnly = (iso: string | null) => (iso ? new Date(iso).toLocaleDateString("en-AU", { timeZone: "Australia/Sydney", dateStyle: "medium" }) : null);

function Label({ kind, children }: { kind: "docs" | "mail" | "skip" | "auto"; children: React.ReactNode }) {
  const cls = { docs: "bg-[#FFD37A] text-[#1B1300]", mail: "bg-[#5CC8FF] text-[#021A2A]", skip: "bg-[#33447A] text-[#DFE6FA]", auto: "bg-[#2EE59D] text-[#03251A]" }[kind];
  return <span className={`inline-flex items-center rounded-[6px] px-2 py-0.5 text-[12px] font-bold ${cls}`}>{children}</span>;
}

export function MeterChangePanel({ portal, leadId }: { portal: "admin" | "installer"; leadId: string }) {
  const [m, setM] = useState<Meter | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [reason, setReason] = useState("");
  const [date, setDate] = useState("");
  const staff = portal === "admin";

  const load = useCallback(async () => {
    const res = await fetch(`/api/meter-change/${portal}/jobs/${leadId}`, { credentials: "include", cache: "no-store" });
    const body = (await res.json().catch(() => ({}))) as { data?: Meter; message?: string };
    if (!res.ok) throw new Error(body.message || "Couldn't load the meter change");
    setM(body.data ?? null);
  }, [portal, leadId]);

  useEffect(() => {
    load().catch((e: unknown) => setError(e instanceof Error ? e.message : "Couldn't load the meter change"));
  }, [load]);

  const act = async (action: string, body: Record<string, unknown> = {}) => {
    setBusy(action);
    setError(null);
    try {
      const res = await fetch(`/api/meter-change/${portal}/jobs/${leadId}/${action}`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body), credentials: "include" });
      const out = (await res.json().catch(() => ({}))) as { data?: Meter; message?: string };
      if (!res.ok) throw new Error(out.message || "That didn't work");
      if (out.data) setM(out.data);
    } catch (e) {
      setError(e instanceof Error ? e.message : "That didn't work");
    } finally {
      setBusy(null);
    }
  };

  if (!m) return error ? <p className="m-0 rounded-[10px] bg-[#FFF1F4] p-3 text-[13.5px] text-[#A1002F]">{error}</p> : null;

  const open = m.status === "open";
  const failed = m.requestState === "failed";
  const btn = "min-h-[40px] rounded-[10px] border border-[#C9D2E6] bg-white px-3.5 text-[13.5px] font-semibold text-[#0B1F4B] disabled:opacity-50";
  const btnDark = "min-h-[40px] rounded-[10px] border-0 bg-[#0B1F4B] px-3.5 text-[13.5px] font-semibold text-white disabled:opacity-50";
  const TRACK = ["Queued", "Sent", "Customer asked (once)", "Acknowledged", "Date set", "Meter swapped"];
  const reached = [
    true,
    !!m.requestSentAt,
    !!m.customerAskedAt,
    !!m.acknowledgedAt,
    !!m.meterDate,
    !!m.swappedAt,
  ];

  return (
    <section aria-label="Meter change" className="flex flex-col gap-3 rounded-[14px] border border-dashed border-[#7FD4FF] bg-white p-5 text-[#0F172A]">
      <div className="flex flex-wrap items-center gap-2">
        <h2 className="m-0 flex-1 font-source-sans text-[19px] font-bold">Meter change <span className="ml-1 rounded-full border border-dashed border-[#2F8FC4] px-2 py-0.5 align-middle text-[12px] font-bold text-[#2F8FC4]">Optional step</span></h2>
        <span className={`rounded-full px-2.5 py-0.5 text-[12px] font-bold ${failed ? "bg-[#FFE3EA] text-[#A1002F]" : m.status === "done" ? "bg-[#E3F6EC] text-[#0A6B3D]" : m.status === "not_needed" ? "bg-[#EEF1F7] text-[#334155]" : "bg-[#E8EEFC] text-[#1F3A8A]"}`}>{m.step}</span>
      </div>
      <p className="m-0 text-[13.5px] text-[#5B6B80]">
        Only when the meter needs changing. Retailer: <b className="text-[#0F172A]">{m.retailer.name ?? "not known yet"}</b>{m.retailer.email ? ` (${m.retailer.email})` : ""} · NMI: <b className="text-[#0F172A]">{m.job.nmi ?? "missing"}</b>{m.job.nmi && !m.job.nmiValid ? " (check digit doesn't match)" : ""} · Certificate: <b className="text-[#0F172A]">{m.job.hasCertificate ? "on file" : "missing"}</b> · Meter photo: <b className="text-[#0F172A]">{m.job.hasMeterPhoto ? "on file" : "missing"}</b>
      </p>
      {(m.retailer.problem || m.lastError) && open && (
        <p className="m-0 rounded-[10px] bg-[#FFF1F4] p-2.5 text-[13.5px] text-[#A1002F]">{m.lastError ?? m.retailer.problem}</p>
      )}
      {m.status === "not_needed" && <p className="m-0 text-[13.5px]">Marked not needed: {m.notNeededReason}</p>}

      <ol aria-label="Status shown on the job" className="m-0 flex list-none flex-wrap gap-1.5 p-0">
        {TRACK.map((t, i) => (
          <li key={t} className={`rounded-full border px-2.5 py-1 text-[12px] font-semibold ${reached[i] ? "border-[#2EE59D] bg-[#E3F6EC] text-[#0A6B3D]" : "border-[#D5DCEA] text-[#5B6B80]"}`}>{t}</li>
        ))}
        {failed && <li className="rounded-full border border-[#FF3366] px-2.5 py-1 text-[12px] font-semibold text-[#A1002F]">Failed · Retry</li>}
      </ol>

      {open && (
        <div className="flex flex-col gap-2.5">
          <div className="flex flex-wrap items-center gap-2">
            <Label kind="docs">Request documents</Label>
            <span className="text-[13px] text-[#334155]">Customer bill with NMI and retailer; installer&apos;s safety certificate and meter photo. Only what&apos;s missing is asked for.</span>
            <button type="button" className={btn} disabled={!!busy} onClick={() => void act("request_documents")}>Request{m.job.nmi && m.job.hasCertificate && m.job.hasMeterPhoto ? " (nothing missing)" : ""}</button>
          </div>
          {staff && (
            <>
              <div className="flex flex-wrap items-center gap-2">
                <Label kind="mail">Email retailer</Label>
                <span className="text-[13px] text-[#334155]">Meter change request with the NMI, meter number and address.</span>
                <button type="button" className={btnDark} disabled={!!busy} onClick={() => void act("email_retailer")}>{failed ? "Retry" : m.requestSentAt ? "Send again" : "Send request"}</button>
                {m.requestState === "sent" && <button type="button" className={btn} disabled={!!busy} onClick={() => void act("retailer_confirmed")}>Retailer confirmed</button>}
                {m.requestState === "acknowledged" && !m.meterDate && !m.retailerRemindedAt && <button type="button" className={btn} disabled={!!busy} onClick={() => void act("remind_retailer")}>Remind retailer</button>}
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <Label kind="mail">Email customer</Label>
                <span className="text-[13px] text-[#334155]">Tell them the request has gone and what happens next.{!m.job.customerEmailOn ? " (Customer has email switched off.)" : ""}</span>
                <button type="button" className={btn} disabled={!!busy || !m.job.customerEmail} onClick={() => void act("email_customer")}>Email customer</button>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <Label kind="mail">Email customer again (once)</Label>
                <span className="text-[13px] text-[#334155]">If the retailer hasn&apos;t confirmed, ask the customer to contact their retailer.</span>
                <button type="button" className={btn} disabled={!!busy || !!m.customerAskedAt || !m.job.customerEmail} onClick={() => void act("email_customer_again")}>{m.customerAskedAt ? `Sent ${dateOnly(m.customerAskedAt)}` : "Send once"}</button>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <Label kind="skip">Meter date</Label>
                <input type="date" value={date} onChange={(e) => setDate(e.target.value)} aria-label="Meter date" className="min-h-[40px] rounded-[10px] border border-[#C9D2E6] px-2 text-[14px]" />
                <button type="button" className={btn} disabled={!!busy || !date} onClick={() => void act("set_meter_date", { date })}>Set date</button>
                {m.meterDate && <span className="text-[13px]">Set for {dateOnly(m.meterDate)}</span>}
                <button type="button" className={btn} disabled={!!busy} onClick={() => void act("mark_swapped")}>Meter swapped</button>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <Label kind="skip">Mark not needed</Label>
                <input value={reason} onChange={(e) => setReason(e.target.value)} placeholder="Reason, e.g. meter already bi-directional" aria-label="Reason it is not needed" className="min-h-[40px] min-w-[220px] flex-1 rounded-[10px] border border-[#C9D2E6] px-3 text-[14px]" />
                <button type="button" className={btn} disabled={!!busy || reason.trim().length < 3} onClick={() => void act("mark_not_needed", { reason })}>Mark not needed</button>
              </div>
            </>
          )}
          <div className="flex flex-wrap items-center gap-2 border-t border-[#EEF1F7] pt-2.5">
            <Label kind="auto">Automation: {m.auto ? "on" : "off"}</Label>
            <span className="text-[13px] text-[#334155]">
              Sends the request at sign-off (installation completed and safety certificate on file). If the retailer hasn&apos;t confirmed after {m.followUpBusinessDays} business days, emails the customer once. Reminds the retailer once if no meter date comes, and tells the customer the date.
            </span>
            {staff && <button type="button" className={btn} disabled={!!busy} onClick={() => void act("set_auto", { auto: !m.auto })}>{m.auto ? "Switch off for this job" : "Switch on"}</button>}
          </div>
        </div>
      )}
      {staff && !open && <button type="button" className={`${btn} self-start`} disabled={!!busy} onClick={() => void act("reopen")}>Reopen</button>}

      {m.log.length > 0 && (
        <details className="text-[13px]">
          <summary className="cursor-pointer font-semibold text-[#1F4FD8]">Activity ({m.log.length})</summary>
          <ul className="m-0 mt-2 flex list-none flex-col gap-1 p-0">
            {[...m.log].reverse().map((l, i) => (
              <li key={`${l.at}-${i}`} className="text-[#334155]"><span className="text-[#5B6B80]">{when(l.at)}</span> · <b>{l.action}</b> · {l.by}{l.detail ? ` · ${l.detail}` : ""}</li>
            ))}
          </ul>
        </details>
      )}
      {busy && <p role="status" className="m-0 text-[13px] text-[#5B6B80]">Working…</p>}
      {error && <p role="alert" className="m-0 rounded-[10px] bg-[#FFF1F4] p-2.5 text-[13.5px] text-[#A1002F]">{error}</p>}
    </section>
  );
}
