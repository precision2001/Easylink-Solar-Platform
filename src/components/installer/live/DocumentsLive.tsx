"use client";

import Link from "next/link";
import { useState } from "react";
import { InstallerAccountTabs } from "@/components/installer/dashboard/InstallerAccountTabs";
import { LiveShell, State } from "./Shell";
import { day, useLive } from "./useLive";

type D = {
  myRole: string;
  business: { name: string; abn: string | null; abnValid: boolean; phone: string | null; email: string | null; address: string | null; gstRegistered: boolean | null };
  kinds: { key: string; label: string; required: boolean }[];
  documents: { id: string; kind: string; label: string; fileUrl: string | null; fileName: string | null; number: string | null; expiresAt: string | null; state: string; addedAt: string }[];
  missing: string[];
  agreements: { rcti: { acceptedBy: string; acceptedAt: string } | null };
};

const STATE: Record<string, [string, string]> = {
  valid: ["Current", "bg-[#DCFCE7] text-[#166534]"],
  no_expiry: ["On file", "bg-[#E0E7FF] text-[#3730A3]"],
  expiring: ["Expires soon", "bg-[#FEF3C7] text-[#92400E]"],
  expired: ["Expired", "bg-[#FEE2E2] text-[#991B1B]"],
};
const input = "rounded-lg border border-[#DCE2EE] px-2 py-1.5 text-[13px]";
const primary = "rounded-lg bg-[#1E3A8A] px-3 py-1.5 text-[13px] font-semibold text-white disabled:opacity-50";

/** Documents & profile on real data: business details, agreements, and insurance and other documents with expiry. */
export function DocumentsLive() {
  const { data, error, reload } = useLive<D>("/api/installers/org/me/documents");
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  const [biz, setBiz] = useState<Record<string, string> | null>(null);
  const owner = data?.myRole === "owner";

  async function addDoc(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = e.currentTarget;
    setBusy(true);
    setMsg(null);
    try {
      const r = await fetch("/api/installers/org/me/documents", { method: "POST", body: new FormData(form) });
      const b = await r.json().catch(() => ({}));
      if (!r.ok) throw new Error(b?.message || "That didn't upload");
      form.reset();
      setMsg("Document added.");
      reload();
    } catch (err) {
      setMsg(err instanceof Error ? err.message : "That didn't upload");
    } finally {
      setBusy(false);
    }
  }

  async function remove(id: string, label: string) {
    if (!window.confirm(`Remove ${label}? The file is deleted too.`)) return;
    setBusy(true);
    const r = await fetch(`/api/installers/org/me/documents/${id}`, { method: "DELETE" });
    if (!r.ok) setMsg("That didn't remove");
    setBusy(false);
    reload();
  }

  async function saveBiz() {
    if (!biz) return;
    setBusy(true);
    setMsg(null);
    try {
      const r = await fetch("/api/installers/org/me", { method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify(biz) });
      const b = await r.json().catch(() => ({}));
      if (!r.ok) throw new Error(b?.message || "That didn't save");
      setBiz(null);
      setMsg("Business details saved.");
      reload();
    } catch (err) {
      setMsg(err instanceof Error ? err.message : "That didn't save");
    } finally {
      setBusy(false);
    }
  }

  return (
    <LiveShell eyebrow="Installer account" title="Documents & profile" intro="Your business details, agreements with EasyLink, and the insurance and other documents EasyLink needs on file to keep sending you jobs.">
      <InstallerAccountTabs active="docs" />
      <State error={error} loading={!data && !error} />
      {msg && <p role="status" className="m-0 text-[13px] font-semibold text-[#1E3A8A]">{msg}</p>}
      {data && (
        <>
          {data.missing.length > 0 && (
            <div className="rounded-xl border border-[#F5C26B] bg-[#FFF8EB] p-3 text-[13px]">
              <strong>Still needed before EasyLink sends job offers:</strong> {data.missing.join(", ")}.
            </div>
          )}

          <section className="rounded-2xl border border-[#DCE2EE] bg-white p-4" aria-labelledby="biz-h">
            <div className="flex items-baseline justify-between gap-2">
              <h2 id="biz-h" className="m-0 text-[15px] font-bold">Business details</h2>
              {owner && !biz && (
                <button type="button" className="text-[13px] font-semibold text-[#1E3A8A]" onClick={() => setBiz({ name: data.business.name, abn: data.business.abn ?? "", phone: data.business.phone ?? "", email: data.business.email ?? "", address: data.business.address ?? "" })}>Edit</button>
              )}
            </div>
            {biz ? (
              <div className="mt-2 grid gap-2 sm:grid-cols-2">
                {([["name", "Business name"], ["abn", "ABN"], ["phone", "Phone"], ["email", "Email"], ["address", "Address"]] as const).map(([k, l]) => (
                  <label key={k} className="flex flex-col gap-1 text-[13px]"><span className="font-semibold">{l}</span>
                    <input className={input} value={biz[k] ?? ""} onChange={(e) => setBiz({ ...biz, [k]: e.target.value })} />
                  </label>
                ))}
                <div className="flex gap-2 sm:col-span-2">
                  <button type="button" className={primary} disabled={busy} onClick={saveBiz}>Save</button>
                  <button type="button" className="text-[13px]" onClick={() => setBiz(null)}>Cancel</button>
                </div>
              </div>
            ) : (
              <dl className="mt-2 grid gap-x-6 gap-y-1 text-[13px] sm:grid-cols-2">
                <div><dt className="text-[#5A6478]">Business name</dt><dd className="m-0 font-semibold">{data.business.name}</dd></div>
                <div><dt className="text-[#5A6478]">ABN</dt><dd className="m-0 font-semibold">{data.business.abn ? `${data.business.abn}${data.business.abnValid ? "" : " (check the digits)"}` : "Not added"}</dd></div>
                <div><dt className="text-[#5A6478]">Phone</dt><dd className="m-0">{data.business.phone ?? "—"}</dd></div>
                <div><dt className="text-[#5A6478]">Email</dt><dd className="m-0">{data.business.email ?? "—"}</dd></div>
                <div className="sm:col-span-2"><dt className="text-[#5A6478]">Address</dt><dd className="m-0">{data.business.address ?? "—"}</dd></div>
                <div><dt className="text-[#5A6478]">Registered for GST</dt><dd className="m-0">{data.business.gstRegistered == null ? "Not answered (Payouts & RCTIs)" : data.business.gstRegistered ? "Yes" : "No"}</dd></div>
              </dl>
            )}
          </section>

          <section className="rounded-2xl border border-[#DCE2EE] bg-white p-4" aria-labelledby="agr-h">
            <h2 id="agr-h" className="m-0 text-[15px] font-bold">Agreements with EasyLink</h2>
            <ul className="m-0 mt-2 list-none p-0 text-[13px]">
              <li className="flex flex-wrap justify-between gap-2 border-t border-[#EEF1F7] py-2">
                <span>RCTI agreement</span>
                {data.agreements.rcti ? <span className="text-[#166534]">Accepted by {data.agreements.rcti.acceptedBy}, {day(data.agreements.rcti.acceptedAt)}</span>
                  : <Link href="/installers/dashboard/payouts">Not accepted · open Payouts &amp; RCTIs</Link>}
              </li>
              <li className="flex flex-wrap justify-between gap-2 border-t border-[#EEF1F7] py-2">
                <span>Licences and accreditations</span>
                <Link href="/installers/dashboard/crew">Kept per person in Crew &amp; accreditations</Link>
              </li>
            </ul>
          </section>

          <section className="rounded-2xl border border-[#DCE2EE] bg-white p-4" aria-labelledby="docs-h">
            <h2 id="docs-h" className="m-0 text-[15px] font-bold">Insurance and business documents</h2>
            {data.documents.length === 0 ? <p className="m-0 mt-2 text-[13px] text-[#5A6478]">Nothing uploaded yet.</p> : (
              <ul className="m-0 mt-2 list-none p-0 text-[13px]">
                {data.documents.map((d) => {
                  const s = STATE[d.state] ?? STATE.no_expiry!;
                  return (
                    <li key={d.id} className="flex flex-wrap items-center gap-2 border-t border-[#EEF1F7] py-2">
                      <span className="grow"><strong>{d.label}</strong>{d.number ? ` · ${d.number}` : ""}{d.expiresAt ? ` · expires ${day(d.expiresAt)}` : ""}</span>
                      <span className={`rounded px-1.5 py-0.5 text-[11px] font-bold ${s[1]}`}>{s[0]}</span>
                      {d.fileUrl && <a href={d.fileUrl} target="_blank" rel="noopener">View</a>}
                      {owner && <button type="button" className="text-[#B42318]" disabled={busy} onClick={() => remove(d.id, d.label)}>Remove</button>}
                    </li>
                  );
                })}
              </ul>
            )}
            {owner ? (
              <form onSubmit={addDoc} className="mt-3 grid gap-2 rounded-xl bg-[#F8FAFC] p-3 sm:grid-cols-2">
                <label className="flex flex-col gap-1 text-[13px]"><span className="font-semibold">Document</span>
                  <select name="kind" className={input} required defaultValue="">
                    <option value="" disabled>Choose…</option>
                    {data.kinds.map((k) => <option key={k.key} value={k.key}>{k.label}{k.required ? " (needed)" : ""}</option>)}
                  </select>
                </label>
                <label className="flex flex-col gap-1 text-[13px]"><span className="font-semibold">Policy or certificate number</span><input name="number" className={input} maxLength={60} /></label>
                <label className="flex flex-col gap-1 text-[13px]"><span className="font-semibold">Expiry date</span><input type="date" name="expiresAt" className={input} /></label>
                <label className="flex flex-col gap-1 text-[13px]"><span className="font-semibold">File (PDF or photo)</span><input type="file" name="file" accept="application/pdf,image/*" className="text-[13px]" /></label>
                <div className="sm:col-span-2"><button type="submit" className={primary} disabled={busy}>{busy ? "Uploading…" : "Add document"}</button>
                  <span className="ml-2 text-[12px] text-[#5A6478]">Files are private to your business and EasyLink. You get reminders 60, 30 and 7 days before expiry.</span></div>
              </form>
            ) : <p className="m-0 mt-2 text-[12.5px] text-[#5A6478]">Only the business owner can add or remove documents.</p>}
          </section>
        </>
      )}
    </LiveShell>
  );
}
