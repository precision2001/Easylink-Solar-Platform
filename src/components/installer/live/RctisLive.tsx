"use client";

import { useState } from "react";
import { State } from "./Shell";
import { day, useLive } from "./useLive";

type R = {
  myRole: string | null;
  business: { name: string; abn: string | null; abnValid: boolean; gstRegistered: boolean | null } | null;
  agreement: { version: string; terms: string[]; accepted: boolean; acceptedBy: string | null; acceptedAt: string | null };
  blockers: string[];
  payoutsWithoutRcti: number;
  rctis: { id: string; number: string; title: string; status: string; issuedAt: string; payoutReference: string; customer: string | null; description: string; exGstMinor: number; gstMinor: number; totalMinor: number; cancelReason: string | null }[];
};

const cents = (c: number) => "$" + (c / 100).toLocaleString("en-AU", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const btn = "rounded-lg border border-[#DCE2EE] px-3 py-1.5 text-[13px] font-semibold disabled:opacity-50";
const primary = "rounded-lg bg-[#1E3A8A] px-3 py-1.5 text-[13px] font-semibold text-white disabled:opacity-50";

/** RCTIs: EasyLink issues the tax invoice for each payout, so the installer doesn't have to. */
export function RctisLive() {
  const { data, error, reload } = useLive<R>("/api/installers/transactions/rctis");
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  const owner = data?.myRole === "owner";

  async function send(url: string, method: string, body?: unknown) {
    setBusy(true);
    setMsg(null);
    try {
      const r = await fetch(url, { method, headers: body ? { "Content-Type": "application/json" } : undefined, body: body ? JSON.stringify(body) : undefined });
      const b = await r.json().catch(() => ({}));
      if (!r.ok) throw new Error(b?.message || "That didn't save");
      if (b?.data?.justIssued) setMsg(`${b.data.justIssued} RCTI${b.data.justIssued === 1 ? "" : "s"} issued for earlier payouts.`);
      reload();
    } catch (e) {
      setMsg(e instanceof Error ? e.message : "That didn't save");
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="rounded-2xl border border-[#DCE2EE] bg-white" aria-labelledby="rcti-h">
      <div className="flex flex-wrap items-baseline justify-between gap-2 px-4 pt-3">
        <h2 id="rcti-h" className="m-0 text-[15px] font-bold">RCTIs</h2>
        <span className="text-[12.5px] text-[#5A6478]">EasyLink issues the tax invoice for each payout, so you don&apos;t send us one.</span>
      </div>
      <div className="px-4 py-3">
        <State error={error} loading={!data && !error} />
        {msg && <p role="status" className="mb-2 text-[13px] font-semibold text-[#1E3A8A]">{msg}</p>}
        {data && (
          <>
            {data.blockers.length > 0 && (
              <div className="mb-4 rounded-xl border border-[#F5C26B] bg-[#FFF8EB] p-3 text-[13px]">
                <p className="m-0 font-bold">Before EasyLink can issue your RCTIs</p>
                <ul className="mb-0 mt-1 pl-5">
                  {data.blockers.map((b) => <li key={b}>{b}</li>)}
                </ul>
                {data.payoutsWithoutRcti > 0 && <p className="mb-0 mt-2">{data.payoutsWithoutRcti} payout{data.payoutsWithoutRcti === 1 ? " is" : "s are"} waiting for an RCTI. They&apos;re issued as soon as this is done.</p>}
                {!owner && <p className="mb-0 mt-2 text-[#5A6478]">Only the business owner can complete this.</p>}
                {(!data.business?.abn || !data.business.abnValid) && owner && <p className="mb-0 mt-2">Add your ABN in <a href="/installers/dashboard/crew">Crew &amp; accreditations</a>.</p>}
              </div>
            )}

            {owner && (
              <div className="mb-4 grid gap-3 md:grid-cols-2">
                <div className="rounded-xl border border-[#EEF1F7] p-3 text-[13px]">
                  <p className="m-0 font-bold">Is your business registered for GST?</p>
                  <p className="m-0 mt-1 text-[#5A6478]">
                    {data.business?.gstRegistered == null ? "Not answered yet." : data.business.gstRegistered ? "Yes. RCTIs show GST of 1/11 of each payout." : "No. You get a recipient-created invoice with no GST, which isn't a tax invoice."}
                  </p>
                  <div className="mt-2 flex gap-2">
                    <button type="button" className={data.business?.gstRegistered === true ? primary : btn} disabled={busy} onClick={() => send("/api/installers/transactions/rctis/gst", "PUT", { gstRegistered: true })}>Yes, registered</button>
                    <button type="button" className={data.business?.gstRegistered === false ? primary : btn} disabled={busy} onClick={() => send("/api/installers/transactions/rctis/gst", "PUT", { gstRegistered: false })}>Not registered</button>
                  </div>
                </div>
                <div className="rounded-xl border border-[#EEF1F7] p-3 text-[13px]">
                  <p className="m-0 font-bold">RCTI agreement</p>
                  {data.agreement.accepted ? (
                    <>
                      <p className="m-0 mt-1 text-[#5A6478]">Accepted by {data.agreement.acceptedBy} on {day(data.agreement.acceptedAt)}.</p>
                      <details className="mt-1"><summary className="cursor-pointer">Read the terms</summary><ol className="mb-0 mt-1 pl-5">{data.agreement.terms.map((t) => <li key={t}>{t}</li>)}</ol></details>
                      <button type="button" className={`${btn} mt-2`} disabled={busy} onClick={() => { if (window.confirm("End the RCTI agreement? Payouts after today won't get an RCTI, and you'll need to send EasyLink your own tax invoices.")) send("/api/installers/transactions/rctis/agreement", "DELETE"); }}>End agreement</button>
                    </>
                  ) : (
                    <>
                      <ol className="mb-0 mt-1 pl-5">{data.agreement.terms.map((t) => <li key={t}>{t}</li>)}</ol>
                      <button type="button" className={`${primary} mt-2`} disabled={busy} onClick={() => send("/api/installers/transactions/rctis/agreement", "POST")}>Accept the RCTI agreement</button>
                    </>
                  )}
                </div>
              </div>
            )}

            {data.rctis.length === 0 ? (
              <p className="m-0 text-[13px] text-[#5A6478]">No RCTIs yet. One is issued each time EasyLink records a payout to you.</p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full min-w-[760px] border-collapse text-[13px]">
                  <thead>
                    <tr className="text-left text-[12px] text-[#5A6478]">
                      <th className="py-2 pr-3">RCTI</th><th className="px-3">Issued</th><th className="px-3">Payout</th><th className="px-3">Customer</th>
                      <th className="px-3 text-right">Ex GST</th><th className="px-3 text-right">GST</th><th className="px-3 text-right">Total</th><th className="px-3" />
                    </tr>
                  </thead>
                  <tbody>
                    {data.rctis.map((r) => (
                      <tr key={r.id} className="border-t border-[#EEF1F7]">
                        <th scope="row" className="py-2 pr-3 text-left">
                          {r.number}
                          {r.status === "cancelled" && <span className="ml-2 rounded bg-[#FDECEA] px-1.5 py-0.5 text-[11px] font-bold text-[#B42318]" title={r.cancelReason ?? undefined}>Cancelled</span>}
                        </th>
                        <td className="px-3">{day(r.issuedAt)}</td>
                        <td className="px-3">{r.payoutReference}</td>
                        <td className="px-3">{r.customer ?? "—"}</td>
                        <td className="px-3 text-right">{cents(r.exGstMinor)}</td>
                        <td className="px-3 text-right">{cents(r.gstMinor)}</td>
                        <td className="px-3 text-right font-bold">{cents(r.totalMinor)}</td>
                        <td className="px-3 text-right"><a href={`/api/installers/transactions/rctis/${r.id}/document`} target="_blank" rel="noopener">View / print</a></td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </>
        )}
      </div>
    </section>
  );
}
