"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";

/**
 * Installer Portal: Quotes. Every quote version on the installer's jobs, from
 * the real quotes table: status, total, deposit, expiry and reminders. Opening
 * one goes to the customer record, where quotes are created and sent.
 */

type Quote = {
  id: string;
  reference: string;
  version: number;
  status: "DRAFT" | "SENT" | "VIEWED" | "ACCEPTED" | "DECLINED" | "EXPIRED" | "SUPERSEDED";
  title: string;
  leadId: string | null;
  sourceDesignId?: string | null;
  systemKw: number | null;
  batteryKwh: number | null;
  totalCents: number;
  depositCents: number;
  validUntil: string;
  sentAt: string | null;
  viewedAt: string | null;
  acceptedAt: string | null;
  depositPaidAt: string | null;
  reminderCount: number;
  lead: { customerName: string } | null;
  customer: { firstName: string; lastName: string } | null;
};

const TABS = ["Open", "Accepted", "Drafts", "Closed", "All"] as const;
const OPEN = new Set(["SENT", "VIEWED"]);
const CLOSED = new Set(["DECLINED", "EXPIRED", "SUPERSEDED"]);
const CHIP: Record<string, string> = {
  DRAFT: "bg-[#EEF1F7] text-[#39445A]",
  SENT: "bg-[#E0F2FE] text-[#0C4A6E]",
  VIEWED: "bg-[#EDE9FE] text-[#4C1D95]",
  ACCEPTED: "bg-[#DCFCE7] text-[#14532D]",
  DECLINED: "bg-[#FEE2E2] text-[#7F1D1D]",
  EXPIRED: "bg-[#FEF3C7] text-[#78350F]",
  SUPERSEDED: "bg-[#EEF1F7] text-[#5A6478]",
};
const money = (c: number) => "$" + (c / 100).toLocaleString("en-AU", { minimumFractionDigits: 0, maximumFractionDigits: 0 });
const day = (iso: string | null) => (iso ? new Date(iso).toLocaleDateString("en-AU", { day: "numeric", month: "short", timeZone: "Australia/Sydney" }) : "—");
const who = (q: Quote) => q.lead?.customerName ?? (q.customer ? `${q.customer.firstName} ${q.customer.lastName}` : "—");
const label = (s: string) => s.charAt(0) + s.slice(1).toLowerCase();

export function InstallerQuotesList() {
  const [rows, setRows] = useState<Quote[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [tab, setTab] = useState<(typeof TABS)[number]>("Open");
  const [q, setQ] = useState("");

  useEffect(() => {
    fetch("/api/installers/quotes", { cache: "no-store" })
      .then(async (r) => {
        const b = await r.json().catch(() => ({}));
        if (!r.ok) throw new Error(b?.message || `Request failed (${r.status})`);
        setRows(b.data as Quote[]);
      })
      .catch((e: unknown) => setError(e instanceof Error ? e.message : "Couldn't load quotes"));
  }, []);

  const shown = useMemo(() => {
    const t = q.trim().toLowerCase();
    return (rows ?? [])
      .filter((r) =>
        tab === "All" ? true : tab === "Open" ? OPEN.has(r.status) : tab === "Accepted" ? r.status === "ACCEPTED" : tab === "Drafts" ? r.status === "DRAFT" : CLOSED.has(r.status),
      )
      .filter((r) => !t || `${who(r)} ${r.reference} ${r.title}`.toLowerCase().includes(t));
  }, [rows, tab, q]);

  const now = Date.now();
  const open = (rows ?? []).filter((r) => OPEN.has(r.status));
  const kpis = [
    ["Open quotes", String(open.length), money(open.reduce((s, r) => s + r.totalCents, 0)) + " in total"],
    ["Expiring in 7 days", String(open.filter((r) => new Date(r.validUntil).getTime() - now < 7 * 864e5).length), "Follow up before they lapse"],
    ["Accepted", String((rows ?? []).filter((r) => r.status === "ACCEPTED").length), "Deposit paid on " + (rows ?? []).filter((r) => r.depositPaidAt).length],
    ["Viewed, not answered", String((rows ?? []).filter((r) => r.status === "VIEWED").length), "The customer has opened it"],
  ];

  return (
    <div className="mx-auto flex max-w-[1180px] flex-col gap-4 text-[#0B1324]">
      <div>
        <div className="text-[12px] font-extrabold uppercase tracking-[.14em] text-[#5A6478]">Sales &amp; customers</div>
        <h1 className="m-0 mt-1 text-[28px] font-bold tracking-tight">Quotes</h1>
        <p className="m-0 mt-1 text-[13.5px] text-[#39445A]">Every quote version on your jobs. Open one to revise, resend or remind from the customer record.</p>
      </div>
      {error && <p className="rounded-xl bg-[#FEE2E2] px-4 py-3 text-[13px] text-[#7F1D1D]">{error}</p>}
      {rows && (
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {kpis.map(([k, v, s]) => (
            <div key={k} className="rounded-2xl border border-[#DCE2EE] bg-white px-4 py-3">
              <div className="text-[12px] font-semibold text-[#5A6478]">{k}</div>
              <div className="text-[22px] font-extrabold">{v}</div>
              <div className="text-[11.5px] text-[#5A6478]">{s}</div>
            </div>
          ))}
        </div>
      )}
      <section className="rounded-2xl border border-[#DCE2EE] bg-white">
        <div className="flex flex-wrap items-center gap-2 px-3 pt-3">
          {TABS.map((t) => (
            <button
              key={t}
              type="button"
              onClick={() => setTab(t)}
              className={`h-8 rounded-full border px-3 text-[12.5px] font-bold ${tab === t ? "border-[#0B1A2E] bg-[#0B1A2E] text-white" : "border-[#DCE2EE] bg-white text-[#39445A]"}`}
            >
              {t}
            </button>
          ))}
          <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search customer or Q-number" className="ml-auto h-9 min-w-[220px] rounded-lg border border-[#CBD5E1] px-3 text-[13px]" />
        </div>
        <div className="overflow-x-auto">
          <table className="mt-2 w-full min-w-[900px] border-collapse text-[13px]">
            <thead>
              <tr className="bg-[#F8FAFD] text-left text-[10.5px] uppercase tracking-[.08em] text-[#5A6478]">
                {["Quote", "Customer", "System", "Total", "Deposit", "Status", "Sent", "Valid until", "Reminders", "Proposal"].map((h) => (
                  <th key={h} scope="col" className="px-3 py-2.5 font-bold">{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {!rows && !error && (
                <tr><td colSpan={10} className="px-3 py-4 text-[#5A6478]">Loading…</td></tr>
              )}
              {rows && shown.length === 0 && (
                <tr><td colSpan={10} className="px-3 py-4 text-[#5A6478]">No quotes here.</td></tr>
              )}
              {shown.map((r) => {
                const lapsing = OPEN.has(r.status) && new Date(r.validUntil).getTime() - now < 7 * 864e5;
                return (
                  <tr key={r.id} className="border-t border-[#EEF1F7]">
                    <th scope="row" className="px-3 py-2 text-left">
                      {r.leadId ? (
                        <Link href={`/installers/dashboard/customers/record/${r.leadId}`}>{r.reference}</Link>
                      ) : (
                        r.reference
                      )}{" "}
                      <span className="font-normal text-[#5A6478]">v{r.version}</span>
                    </th>
                    <td className="px-3 py-2">{who(r)}</td>
                    <td className="px-3 py-2">
                      {r.systemKw ? `${r.systemKw} kW` : ""}
                      {r.batteryKwh ? `${r.systemKw ? " + " : ""}${r.batteryKwh} kWh` : ""}
                      {!r.systemKw && !r.batteryKwh ? r.title : ""}
                    </td>
                    <td className="px-3 py-2 font-bold">{money(r.totalCents)}</td>
                    <td className="px-3 py-2">
                      {money(r.depositCents)}
                      {r.depositPaidAt && <span className="ml-1 text-[11.5px] font-bold text-[#047857]">paid</span>}
                    </td>
                    <td className="px-3 py-2">
                      <span className={`rounded-full px-2 py-0.5 text-[11px] font-extrabold ${CHIP[r.status]}`}>{label(r.status)}</span>
                    </td>
                    <td className="px-3 py-2">{day(r.sentAt)}</td>
                    <td className={`px-3 py-2 ${lapsing ? "font-bold text-[#B45309]" : ""}`}>{day(r.validUntil)}</td>
                    <td className="px-3 py-2">{r.reminderCount}</td>
                    <td className="px-3 py-2">{r.sourceDesignId ? <ProposalPdfButton designId={r.sourceDesignId} /> : <span className="text-[#5A6478]">—</span>}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}

/** The quote's proposal as a PDF, built from its design with the same template customers get (P3-14). */
function ProposalPdfButton({ designId }: { designId: string }) {
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  return (
    <span className="whitespace-nowrap">
      <button type="button" className="font-semibold text-[#1565C0] disabled:opacity-50" disabled={busy} onClick={async () => {
        setBusy(true);
        setErr(null);
        try {
          const res = await fetch(`/api/installers/designs/${encodeURIComponent(designId)}`, { cache: "no-store" });
          const json = await res.json().catch(() => ({}));
          if (!res.ok || !json?.data) throw new Error(json?.message || "Couldn't load the design");
          const { downloadDesignProposalPdf } = await import("@/lib/customers/design-pdf");
          await downloadDesignProposalPdf(json.data);
        } catch (e) {
          setErr(e instanceof Error ? e.message : "Couldn't make the PDF");
        } finally {
          setBusy(false);
        }
      }}>{busy ? "Making PDF…" : "Download PDF"}</button>
      {err && <span className="block text-[11.5px] text-[#B42318]">{err}</span>}
    </span>
  );
}
