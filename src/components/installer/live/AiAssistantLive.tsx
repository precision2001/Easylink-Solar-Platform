"use client";

import Link from "next/link";
import { useState } from "react";
import { AiProposals } from "./AiProposals";
import { Kpi, LiveShell, State } from "./Shell";
import { day, useLive } from "./useLive";

type D = {
  kpis: { waiting: number; doneThisWeek: number; checkedThisWeek: number; overriddenThisWeek: number };
  waiting: { id: string; leadId: string | null; customer: string; file: string; url: string; document: string; issues: string[]; at: string | null; rule: string }[];
  cocCandidates: { leadId: string; customer: string; address: string | null }[];
  log: { id: string; at: string; by: string; action: string; summary: string; file: string | null; ref: string }[];
};

/** One review per job: the AI's flags grouped by the job they belong to, the job with most flags first. */
function byJob(waiting: D["waiting"]) {
  const m = new Map<string, { key: string; leadId: string | null; customer: string; docs: D["waiting"] }>();
  for (const w of waiting) {
    const key = w.leadId ?? `none-${w.customer}`;
    const j = m.get(key) ?? { key, leadId: w.leadId, customer: w.customer, docs: [] };
    j.docs.push(w);
    m.set(key, j);
  }
  return [...m.values()].sort((a, b) => b.docs.length - a.docs.length);
}

const record = (leadId: string | null) => (leadId ? `/installers/dashboard/customers/record/${leadId}` : "/installers/dashboard/customers");

/** AI assistant on real data: what EasyLink AI checked for you, what it needs you to decide, and its log. */
export function AiAssistantLive() {
  const { data, error, reload } = useLive<D>("/api/installers/doc-checks/assistant");
  const [busy, setBusy] = useState<string | null>(null);
  const [msg, setMsg] = useState<string | null>(null);

  async function accept(id: string, document: string) {
    const reason = window.prompt(`Accept "${document}" anyway? Say why. This is recorded.`);
    if (!reason || reason.trim().length < 3) return;
    setBusy(id);
    setMsg(null);
    try {
      const r = await fetch(`/api/installers/doc-checks/documents/${id}/accept`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ reason: reason.trim() }) });
      if (!r.ok) throw new Error((await r.json().catch(() => ({})))?.message || "Couldn't accept it");
      setMsg("Accepted. It's in the log with your reason.");
      reload();
    } catch (e) {
      setMsg(e instanceof Error ? e.message : "Couldn't accept it");
    } finally {
      setBusy(null);
    }
  }

  return (
    <LiveShell eyebrow="Sales & customers" title="AI assistant" intro="EasyLink AI reads every document you upload and checks it against the job, and suggests changes on your jobs. When it finds a problem or wants to change something, it waits for you. Open a job and use Ask why to see what it decided and why. It never signs or submits for you.">
      <AiProposals />
      <State error={error} loading={!data && !error} />
      {msg && <p role="status" className="m-0 text-[13px] font-semibold text-[#1E3A8A]">{msg}</p>}
      {data && (
        <>
          <div className="grid gap-3 sm:grid-cols-4">
            <Kpi k="Waiting for you" v={String(data.kpis.waiting)} s="Documents the AI flagged" tone={data.kpis.waiting ? "warn" : undefined} />
            <Kpi k="Ticked complete" v={String(data.kpis.doneThisWeek)} s="By the AI this week" />
            <Kpi k="Checked" v={String(data.kpis.checkedThisWeek)} s="Documents read this week" />
            <Kpi k="Accepted by a person" v={String(data.kpis.overriddenThisWeek)} s="Despite the AI's findings, this week" />
          </div>

          <section aria-labelledby="wait-h" className="rounded-2xl border border-[#DCE2EE] bg-white p-4">
            <h2 id="wait-h" className="m-0 text-[15px] font-bold">Waiting for you</h2>
            {data.waiting.length === 0 ? <p className="m-0 mt-2 text-[13px] text-[#5A6478]">Nothing waiting. Every document the AI has read is complete or already decided.</p> : (
              <ul className="m-0 mt-2 list-none p-0">
                {byJob(data.waiting).map((job) => (
                  <li key={job.key} className="border-t border-[#EEF1F7] py-3 text-[13px]">
                    <div className="flex flex-wrap items-baseline justify-between gap-2">
                      <strong>{job.customer} · {job.docs.length} document{job.docs.length === 1 ? "" : "s"} to review</strong>
                      <Link href={record(job.leadId)} className="text-[12.5px] font-semibold">Open the job to replace</Link>
                    </div>
                    <ul className="m-0 mt-2 list-none space-y-2 p-0">
                      {job.docs.map((w) => (
                        <li key={w.id} className="rounded-lg bg-[#F7F9FC] p-2.5">
                          <div className="flex flex-wrap items-baseline justify-between gap-2">
                            <span className="font-semibold">{w.document}</span>
                            <span className="text-[12px] text-[#5A6478]">{w.at ? `Checked ${day(w.at)}` : ""}</span>
                          </div>
                          <ul className="m-0 mt-1 pl-5 text-[#B42318]">{w.issues.map((i) => <li key={i}>{i}</li>)}</ul>
                          <div className="mt-1 flex flex-wrap items-center justify-between gap-2 text-[12px] text-[#5A6478]">
                            <span>File: <a href={w.url} target="_blank" rel="noopener">{w.file}</a> · {w.rule}</span>
                            <button type="button" className="rounded-lg border border-[#DCE2EE] bg-white px-3 py-1 text-[12.5px] font-semibold text-[#0B1324]" disabled={busy === w.id} onClick={() => accept(w.id, w.document)}>Accept anyway</button>
                          </div>
                        </li>
                      ))}
                    </ul>
                  </li>
                ))}
              </ul>
            )}
          </section>

          {data.cocCandidates.length > 0 && (
            <section aria-labelledby="coc-h" className="rounded-2xl border border-[#DCE2EE] bg-white p-4">
              <h2 id="coc-h" className="m-0 text-[15px] font-bold">Installs under way: CoC to sign</h2>
              <p className="m-0 mt-1 text-[12.5px] text-[#5A6478]">Only a licensed electrician in your team can sign. The AI prepares; a person signs (POL-SIGN-01).</p>
              <ul className="m-0 mt-2 list-none p-0 text-[13px]">
                {data.cocCandidates.map((c) => (
                  <li key={c.leadId} className="flex justify-between gap-2 border-t border-[#EEF1F7] py-2">
                    <span><strong>{c.customer}</strong>{c.address ? ` · ${c.address}` : ""}</span>
                    <Link href={record(c.leadId)}>Open to sign</Link>
                  </li>
                ))}
              </ul>
            </section>
          )}

          <section aria-labelledby="log-h" className="rounded-2xl border border-[#DCE2EE] bg-white p-4">
            <h2 id="log-h" className="m-0 text-[15px] font-bold">Decision log</h2>
            {data.log.length === 0 ? <p className="m-0 mt-2 text-[13px] text-[#5A6478]">No AI checks yet. Upload documents on a job to start.</p> : (
              <div className="overflow-x-auto">
                <table className="mt-2 w-full min-w-[680px] border-collapse text-[13px]">
                  <tbody>
                    {data.log.map((l) => (
                      <tr key={l.id} className="border-t border-[#EEF1F7] align-top">
                        <td className="whitespace-nowrap py-2 pr-3 text-[#5A6478]">{day(l.at)}</td>
                        <td className="whitespace-nowrap pr-3">{l.by}</td>
                        <td className="pr-3">{l.file ?? "—"}</td>
                        <td className="pr-3">{l.summary}</td>
                        <td className="whitespace-nowrap text-[12px] text-[#5A6478]">{l.ref}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        </>
      )}
    </LiveShell>
  );
}
