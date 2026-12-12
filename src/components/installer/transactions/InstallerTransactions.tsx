"use client";

import { useEffect, useState } from "react";
import Link from "next/link";

/**
 * Installer Portal: Transactions & audit. Every deposit, payment, refund and
 * payout from the installer's real payment records, with a trail for each.
 * Read-only: nothing here moves money.
 */

type Tx = {
  id: string;
  paymentId: string;
  date: string;
  type: "Deposit" | "Payment" | "Order" | "Refund" | "Payout";
  reference: string;
  customer: string;
  description: string;
  amountMinor: number;
  currency: string;
  method: string;
  status: string;
  approvedBy: string | null;
};
type Data = { totals: { inMinor: number; refundedMinor: number; paidOutMinor: number }; transactions: Tx[] };
type Trail = { reference: string; events: { at: string; who: string; what: string }[] };

const TYPES = ["All", "Deposit", "Payment", "Order", "Refund", "Payout"] as const;
const money = (minor: number) =>
  (minor < 0 ? "−" : "") + "$" + (Math.abs(minor) / 100).toLocaleString("en-AU", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const day = (iso: string) => new Date(iso).toLocaleDateString("en-AU", { day: "numeric", month: "short", year: "numeric", timeZone: "Australia/Sydney" });
const when = (iso: string) => new Date(iso).toLocaleString("en-AU", { dateStyle: "medium", timeStyle: "short", timeZone: "Australia/Sydney" });

function chip(status: string) {
  if (status === "Received" || status === "Paid") return "bg-[#DCFCE7] text-[#14532D]";
  if (status === "Refunded") return "bg-[#FEE2E2] text-[#7F1D1D]";
  if (status === "Pending") return "bg-[#EEF1F7] text-[#39445A]";
  return "bg-[#E0F2FE] text-[#0C4A6E]";
}

export function InstallerTransactions() {
  const [data, setData] = useState<Data | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [filter, setFilter] = useState<(typeof TYPES)[number]>("All");
  const [sel, setSel] = useState<Tx | null>(null);
  const [trail, setTrail] = useState<Trail | null>(null);

  useEffect(() => {
    fetch("/api/installers/transactions", { cache: "no-store" })
      .then(async (r) => {
        const b = await r.json().catch(() => ({}));
        if (!r.ok) throw new Error(b?.message || `Request failed (${r.status})`);
        setData(b.data as Data);
      })
      .catch((e: unknown) => setError(e instanceof Error ? e.message : "Couldn't load transactions"));
  }, []);

  useEffect(() => {
    if (!sel) return;
    setTrail(null);
    fetch(`/api/installers/transactions/${sel.paymentId}/audit`, { cache: "no-store" })
      .then(async (r) => {
        const b = await r.json().catch(() => ({}));
        if (r.ok) setTrail(b.data as Trail);
      })
      .catch(() => setTrail(null));
  }, [sel]);

  const rows = (data?.transactions ?? []).filter((t) => filter === "All" || t.type === filter);

  return (
    <div className="mx-auto flex max-w-[1180px] flex-col gap-4">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <div className="text-[12px] font-extrabold uppercase tracking-[.14em] text-[#5A6478]">EasyLink Jobs</div>
          <h1 className="m-0 mt-1 text-[28px] font-bold tracking-tight text-[#0B1324]">Transactions &amp; audit</h1>
          <p className="m-0 mt-1 text-[13.5px] text-[#39445A]">
            Every deposit, payment, refund and payout, with who did what. Nothing here moves money.{" "}
            <Link href="/installers/dashboard/payouts">Payouts &amp; RCTIs</Link>
          </p>
        </div>
        <a
          href="/api/installers/transactions/export"
          className="inline-flex h-10 items-center rounded-xl border border-[#DCE2EE] bg-white px-4 text-[13px] font-bold text-[#0B1324] no-underline"
        >
          Export CSV for your accountant
        </a>
      </div>

      {error && <p className="rounded-xl bg-[#FEE2E2] px-4 py-3 text-[13px] text-[#7F1D1D]">{error}</p>}

      {data && (
        <div className="grid gap-3 sm:grid-cols-3">
          {[
            ["Money in", money(data.totals.inMinor), "Deposits and payments received"],
            ["Refunded", money(data.totals.refundedMinor), "Back to customers"],
            ["Paid out to you", money(data.totals.paidOutMinor), "Released by EasyLink Ops"],
          ].map(([k, v, s]) => (
            <div key={k} className="rounded-2xl border border-[#DCE2EE] bg-white px-4 py-3">
              <div className="text-[12px] font-semibold text-[#5A6478]">{k}</div>
              <div className="text-[22px] font-extrabold">{v}</div>
              <div className="text-[11.5px] text-[#5A6478]">{s}</div>
            </div>
          ))}
        </div>
      )}

      <section className="rounded-2xl border border-[#DCE2EE] bg-white">
        <div className="flex flex-wrap gap-1.5 px-3 pt-3">
          {TYPES.map((t) => (
            <button
              key={t}
              type="button"
              onClick={() => setFilter(t)}
              className={`h-8 rounded-full border px-3 text-[12.5px] font-bold ${
                filter === t ? "border-[#0B1A2E] bg-[#0B1A2E] text-white" : "border-[#DCE2EE] bg-white text-[#39445A]"
              }`}
            >
              {t}
            </button>
          ))}
        </div>
        <div className="overflow-x-auto">
          <table className="mt-2 w-full min-w-[820px] border-collapse text-[12.5px]">
            <thead>
              <tr className="bg-[#F8FAFD] text-left text-[10.5px] uppercase tracking-[.08em] text-[#5A6478]">
                {["Date", "Reference", "Type", "Customer", "Amount", "Method", "Status", "Approved by"].map((h) => (
                  <th key={h} scope="col" className="px-3 py-2.5 font-bold">
                    {h}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {!data && !error && (
                <tr>
                  <td colSpan={8} className="px-3 py-4 text-[#5A6478]">Loading…</td>
                </tr>
              )}
              {data && rows.length === 0 && (
                <tr>
                  <td colSpan={8} className="px-3 py-4 text-[#5A6478]">No transactions yet.</td>
                </tr>
              )}
              {rows.map((t) => (
                <tr
                  key={t.id}
                  onClick={() => setSel(t)}
                  className={`cursor-pointer border-t border-[#EEF1F7] ${sel?.id === t.id ? "bg-[#FFF7D1]" : ""}`}
                >
                  <td className="px-3 py-2">{day(t.date)}</td>
                  <th scope="row" className="px-3 py-2 text-left">{t.reference}</th>
                  <td className="px-3 py-2">{t.type}</td>
                  <td className="px-3 py-2">{t.customer}</td>
                  <td className={`whitespace-nowrap px-3 py-2 font-extrabold ${t.amountMinor < 0 ? "text-[#B91C1C]" : "text-[#047857]"}`}>
                    {money(t.amountMinor)}
                  </td>
                  <td className="px-3 py-2">{t.method}</td>
                  <td className="px-3 py-2">
                    <span className={`whitespace-nowrap rounded-full px-2 py-0.5 text-[11px] font-extrabold ${chip(t.status)}`}>{t.status}</span>
                  </td>
                  <td className="px-3 py-2">{t.approvedBy ?? "—"}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {sel && (
        <section aria-label="Audit trail" className="rounded-2xl border border-[#DCE2EE] bg-white px-4 py-3">
          <div className="text-[11px] font-extrabold uppercase tracking-[.12em] text-[#5A6478]">Audit trail · {sel.reference}</div>
          <b className="text-[16px]">
            {sel.type} · {money(sel.amountMinor)}
          </b>
          <div className="text-[12.5px] text-[#5A6478]">
            {sel.customer} · {sel.description}
          </div>
          <ol className="mt-3 list-none p-0">
            {!trail && <li className="text-[12.5px] text-[#5A6478]">Loading…</li>}
            {trail?.events.map((e, i) => (
              <li key={i} className="grid grid-cols-[150px_160px_1fr] gap-3 border-t border-[#EEF1F7] py-2 text-[12.5px]">
                <span className="text-[#5A6478]">{when(e.at)}</span>
                <b>{e.who}</b>
                <span>{e.what}</span>
              </li>
            ))}
          </ol>
          <p className="mt-2 text-[11.5px] text-[#5A6478]">
            AI agents prepare and match. Only people approve, and only EasyLink Ops releases money.
          </p>
        </section>
      )}
    </div>
  );
}
