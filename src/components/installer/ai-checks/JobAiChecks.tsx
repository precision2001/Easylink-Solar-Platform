"use client";

import { NSW_CER_PORTAL } from "@/lib/paperwork/portals";
import { useCallback, useEffect, useState } from "react";

/**
 * Installer Portal, customer record: what EasyLink AI found in this job's
 * documents, and whether the STC pack is ready to send.
 *
 * Reads /api/installers/doc-checks/jobs/:leadId/{documents,stc-pack}. Nothing
 * here is sample data: an empty list means no documents have arrived yet.
 */

type DocItem = {
  key: string;
  label: string;
  status: "Waiting" | "Arrived · AI checking" | "Needs fix" | "Complete" | "Accepted by a person";
  complete: boolean;
  documentId: string | null;
  fileName: string | null;
  issues: string[];
  stepLabel?: string;
};
type StateSteps = { state: string; networks: string[]; beforeInstall: string; certificate: string; lodgedWith: string; within: string; afterInstall: string[]; confirmed: boolean };
type Checklist = { done: number; total: number; items: DocItem[]; unlabelled: { documentId: string; fileName: string }[]; state?: StateSteps | null };
type StcCheck = {
  key: string;
  rule: string;
  result: "pass" | "fix" | "check";
  finding: string;
  acceptance?: { byName: string; at: string; note: string };
};
type StcPack = { ready: boolean; fix: number; check: number; canSend?: boolean; blockReason?: string | null; checks: StcCheck[] };

const CHIP: Record<string, string> = {
  Waiting: "bg-[#EEF1F7] text-[#39445A]",
  "Arrived · AI checking": "bg-[#E0F2FE] text-[#0C4A6E]",
  "Needs fix": "bg-[#FEE2E2] text-[#7F1D1D]",
  Complete: "bg-[#DCFCE7] text-[#14532D]",
  "Accepted by a person": "bg-[#CCFBF1] text-[#134E4A]",
  pass: "bg-[#DCFCE7] text-[#14532D]",
  fix: "bg-[#FEE2E2] text-[#7F1D1D]",
  check: "bg-[#FEF3C7] text-[#78350F]",
};
const RESULT = { pass: "Pass", fix: "Fix", check: "Check" } as const;

async function getJson<T>(url: string): Promise<T> {
  const res = await fetch(url, { cache: "no-store" });
  const body = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(body?.message || `Request failed (${res.status})`);
  return body.data as T;
}

export function JobAiChecks({ leadId }: { leadId: string }) {
  const [docs, setDocs] = useState<Checklist | null>(null);
  const [pack, setPack] = useState<StcPack | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [sent, setSent] = useState<string | null>(null);

  const load = useCallback(async () => {
    setError(null);
    try {
      const [d, p] = await Promise.all([
        getJson<Checklist>(`/api/installers/doc-checks/jobs/${leadId}/documents`),
        getJson<StcPack>(`/api/installers/doc-checks/jobs/${leadId}/stc-pack`),
      ]);
      setDocs(d);
      setPack(p);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Couldn't load the AI checks");
    }
  }, [leadId]);

  useEffect(() => {
    void load();
  }, [load]);

  async function signCoc() {
    if (!window.confirm("Sign the Certificate of Compliance for this job with your electrical licence? This is recorded.")) return;
    setBusy("coc-sign");
    try {
      const res = await fetch(`/api/installers/doc-checks/jobs/${leadId}/coc-sign`, { method: "POST" });
      if (!res.ok) throw new Error((await res.json().catch(() => ({})))?.message || "Couldn't sign the CoC");
      await load();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Couldn't sign the CoC");
    } finally {
      setBusy(null);
    }
  }

  async function acceptCheck(check: StcCheck) {
    const reason = window.prompt(`Accept "${check.rule}"? Say why. This is recorded.`);
    if (!reason || reason.trim().length < 3) return;
    setBusy(check.key);
    setSent(null);
    try {
      const res = await fetch(`/api/installers/doc-checks/jobs/${leadId}/stc-pack/accept`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ruleKey: check.key, reason: reason.trim() }),
      });
      if (!res.ok) throw new Error((await res.json().catch(() => ({})))?.message || "Couldn't accept it");
      await load();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Couldn't accept it");
    } finally {
      setBusy(null);
    }
  }

  async function emailPack() {
    if (!pack?.canSend) return;
    if (!window.confirm("Clear this pack so EasyLink Ops can email it to the STC partner? Fixes still block this.")) return;
    setBusy("send-pack");
    setSent(null);
    try {
      const res = await fetch(`/api/installers/doc-checks/jobs/${leadId}/stc-pack/send`, { method: "POST" });
      const body = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(body?.message || "The pack cannot be sent");
      setSent("Cleared to email. The acceptance is logged.");
      await load();
    } catch (e) {
      setError(e instanceof Error ? e.message : "The pack cannot be sent");
    } finally {
      setBusy(null);
    }
  }

  async function accept(item: DocItem) {
    if (!item.documentId) return;
    const reason = window.prompt(`Accept "${item.label}" anyway? Say why. This is recorded.`);
    if (!reason || reason.trim().length < 3) return;
    setBusy(item.key);
    try {
      const res = await fetch(`/api/installers/doc-checks/documents/${item.documentId}/accept`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ reason: reason.trim() }),
      });
      if (!res.ok) throw new Error((await res.json().catch(() => ({})))?.message || "Couldn't accept it");
      await load();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Couldn't accept it");
    } finally {
      setBusy(null);
    }
  }

  return (
    <div className="grid gap-4 lg:grid-cols-2">
      <section aria-label="Job documents" className="rounded-2xl border border-[#DCE2EE] bg-white p-4">
        <div className="flex items-center justify-between gap-2">
          <h2 className="m-0 text-[15px] font-bold text-[#0B1324]">Job documents</h2>
          {docs && (
            <span className="text-[12px] font-bold text-[#047857]">
              {docs.done} of {docs.total} complete
            </span>
          )}
        </div>
        <p className="mt-1 text-[12px] text-[#5A6478]">EasyLink AI spots each arrival, checks what&apos;s inside and ticks it.</p>
        {error && <p className="mt-2 rounded-lg bg-[#FEE2E2] px-3 py-2 text-[12.5px] text-[#7F1D1D]">{error}</p>}
        {!docs && !error && <p className="mt-3 text-[13px] text-[#5A6478]">Loading…</p>}
        <ul className="mt-3 flex list-none flex-col gap-2 p-0">
          {docs?.items.map((it) => (
            <li key={it.key} className="rounded-xl border border-[#EEF1F7] px-3 py-2">
              <div className="flex items-center gap-2">
                <span
                  aria-hidden="true"
                  className={`flex h-5 w-5 flex-none items-center justify-center rounded-md text-[12px] font-extrabold ${
                    it.complete ? "bg-[#047857] text-white" : "border-[1.5px] border-[#CBD5E1]"
                  }`}
                >
                  {it.complete ? "✓" : ""}
                </span>
                <b className="flex-1 text-[13px]">
                  {it.label}
                  {it.stepLabel && <span className="ml-1.5 text-[11px] font-semibold text-[#5A6478]">· {it.stepLabel}</span>}
                </b>
                <span className={`whitespace-nowrap rounded-full px-2 py-0.5 text-[10.5px] font-extrabold ${CHIP[it.status]}`}>{it.status}</span>
              </div>
              {(it.fileName || it.issues.length > 0) && (
                <div className="ml-7 mt-1 text-[12px] text-[#5A6478]">
                  {it.fileName}
                  {it.issues.length > 0 && <span className="block text-[#7F1D1D]">{it.issues.join(" · ")}</span>}
                </div>
              )}
              {it.key === "coc" && it.documentId && !it.complete && (
                <button
                  type="button"
                  disabled={busy === "coc-sign"}
                  onClick={() => void signCoc()}
                  className="ml-7 mt-1.5 mr-2 h-8 rounded-lg bg-[#0B1A2E] px-2.5 text-[12px] font-bold text-white disabled:opacity-50"
                >
                  Sign as licensed electrician
                </button>
              )}
              {it.status === "Needs fix" && (
                <button
                  type="button"
                  disabled={busy === it.key}
                  onClick={() => void accept(it)}
                  className="ml-7 mt-1.5 h-8 rounded-lg border border-[#DCE2EE] bg-white px-2.5 text-[12px] font-bold text-[#0369A1] disabled:opacity-50"
                >
                  Accept anyway
                </button>
              )}
            </li>
          ))}
        </ul>
        {docs && docs.unlabelled.length > 0 && (
          <p className="mt-2 text-[12px] text-[#78350F]">
            {docs.unlabelled.length} file(s) the AI couldn&apos;t identify: {docs.unlabelled.map((u) => u.fileName).join(", ")}
          </p>
        )}
        {docs?.state && (
          <details className="mt-3 rounded-lg border border-[#E3E8EF] bg-[#F8FAFC] p-3 text-[12.5px]">
            <summary className="cursor-pointer font-semibold">Paperwork in {docs.state.state}{docs.state.confirmed ? "" : " · being confirmed by EasyLink"}</summary>
            <dl className="m-0 mt-2 grid grid-cols-[auto_1fr] gap-x-3 gap-y-1">
              <dt className="font-semibold text-[#5B6B80]">Network</dt><dd className="m-0">{docs.state.networks.join(", ")}</dd>
              <dt className="font-semibold text-[#5B6B80]">Before install</dt><dd className="m-0">{docs.state.beforeInstall}</dd>
              <dt className="font-semibold text-[#5B6B80]">Certificate</dt><dd className="m-0">{docs.state.certificate}: {docs.state.lodgedWith}. {docs.state.within}.</dd>
              <dt className="font-semibold text-[#5B6B80]">After install</dt><dd className="m-0">{docs.state.afterInstall.join("; ")}</dd>
            </dl>
            {docs.state.state === "NSW" && (
              <p className="m-0 mt-2">
                <a href={NSW_CER_PORTAL.url} target="_blank" rel="noopener noreferrer" className="font-semibold text-[#1D4ED8] underline">{NSW_CER_PORTAL.label} ↗</a>
                <span className="text-[#5B6B80]"> · Installation Notification and CCEW. <a href={NSW_CER_PORTAL.help} target="_blank" rel="noopener noreferrer" className="underline">Help</a></span>
              </p>
            )}
          </details>
        )}
      </section>

      <section aria-label="STC pack" className="rounded-2xl border border-[#DCE2EE] bg-white p-4">
        <div className="flex items-center justify-between gap-2">
          <h2 className="m-0 text-[15px] font-bold text-[#0B1324]">STC pack check</h2>
          {pack && (
            <span
              className={`rounded-full px-2.5 py-0.5 text-[11px] font-extrabold ${
                pack.ready ? CHIP.pass : pack.fix ? CHIP.fix : CHIP.check
              }`}
            >
              {pack.ready ? "Ready to send" : `Not ready · ${pack.fix} to fix, ${pack.check} to check`}
            </span>
          )}
        </div>
        <p className="mt-1 text-[12px] text-[#5A6478]">
          Checked before EasyLink Ops emails the pack to the STC partner. A Fix blocks sending. A Check can be accepted, and that is logged.
        </p>
        {sent && <p className="mt-2 rounded-lg bg-[#DCFCE7] px-3 py-2 text-[12.5px] text-[#14532D]">{sent}</p>}
        {!pack && !error && <p className="mt-3 text-[13px] text-[#5A6478]">Loading…</p>}
        <table className="mt-3 w-full border-collapse text-[12.5px]">
          <tbody>
            {pack?.checks.map((c) => (
              <tr key={c.key} className="border-t border-[#EEF1F7] align-top">
                <td className="py-1.5 pr-2 font-semibold">{c.rule}</td>
                <td className="py-1.5 pr-2">
                  <span className={`rounded-full px-2 py-0.5 text-[10.5px] font-extrabold ${CHIP[c.result]}`}>{RESULT[c.result]}</span>
                </td>
                <td className="py-1.5 text-[#39445A]">
                  {c.finding}
                  {c.acceptance && (
                    <span className="mt-0.5 block text-[11.5px] text-[#134E4A]">
                      Accepted by {c.acceptance.byName} · {new Date(c.acceptance.at).toLocaleString("en-AU", { day: "numeric", month: "short", hour: "numeric", minute: "2-digit", timeZone: "Australia/Sydney" })}
                    </span>
                  )}
                  {c.result === "check" && !c.acceptance && (
                    <button
                      type="button"
                      disabled={busy === c.key}
                      onClick={() => void acceptCheck(c)}
                      className="mt-1.5 block h-8 rounded-lg border border-[#DCE2EE] bg-white px-2.5 text-[12px] font-bold text-[#0369A1] disabled:opacity-50"
                    >
                      Accept this check
                    </button>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        {pack && (
          <div className="mt-3 flex flex-wrap items-center gap-2">
            <button
              type="button"
              disabled={!pack.canSend || busy === "send-pack"}
              onClick={() => void emailPack()}
              className="h-9 rounded-lg bg-[#0B1A2E] px-3 text-[12.5px] font-bold text-white disabled:opacity-50"
            >
              Clear pack for the STC partner
            </button>
            {pack.blockReason && <span className="text-[12px] text-[#7F1D1D]">{pack.blockReason}</span>}
          </div>
        )}
      </section>
    </div>
  );
}
