"use client";

import { useEffect, useState } from "react";
import Link from "next/link";

/** Installer Portal: Activity log. Every recorded action by people, EasyLink AI and the system. */

type Row = { id: string; at: string; who: string; kind: "person" | "ai" | "system"; what: string; area: string; leadId: string | null; customer: string | null };

const AREA: Record<string, string> = {
  lead: "Job", stc_pack: "STC pack", document: "Document", payment: "Payment", signature: "Signature", organisation: "Business",
};
const KIND: Record<string, string> = {
  person: "bg-[#E0F2FE] text-[#0C4A6E]", ai: "bg-[#EDE9FE] text-[#4C1D95]", system: "bg-[#EEF1F7] text-[#39445A]",
};
const when = (iso: string) => new Date(iso).toLocaleString("en-AU", { dateStyle: "medium", timeStyle: "short", timeZone: "Australia/Sydney" });

export default function InstallerActivityPage() {
  const [rows, setRows] = useState<Row[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [filter, setFilter] = useState<"all" | "person" | "ai" | "system">("all");
  const [more, setMore] = useState(true);

  async function load(before?: string) {
    try {
      const r = await fetch(`/api/installers/org/me/activity?take=100${before ? `&before=${encodeURIComponent(before)}` : ""}`, { cache: "no-store" });
      const b = await r.json().catch(() => ({}));
      if (!r.ok) throw new Error(b?.message || `Request failed (${r.status})`);
      const next = b.data as Row[];
      setMore(next.length === 100);
      setRows((prev) => (before && prev ? [...prev, ...next] : next));
    } catch (e) {
      setError(e instanceof Error ? e.message : "Couldn't load the activity log");
    }
  }
  useEffect(() => {
    void load();
  }, []);

  const shown = (rows ?? []).filter((r) => filter === "all" || r.kind === filter);

  return (
    <div className="min-h-screen bg-[#F4F6FA] px-6 py-6 pb-14">
      <div className="mx-auto flex max-w-[1180px] flex-col gap-4 text-[#0B1324]">
        <div>
          <div className="text-[12px] font-extrabold uppercase tracking-[.14em] text-[#5A6478]">Installer account</div>
          <h1 className="m-0 mt-1 text-[28px] font-bold tracking-tight">Activity log</h1>
          <p className="m-0 mt-1 text-[13.5px] text-[#39445A]">Who did what on your jobs, documents, payments and STC packs: your team, EasyLink AI and the system. Entries can&apos;t be edited.</p>
        </div>
        <div className="flex flex-wrap gap-1.5">
          {(["all", "person", "ai", "system"] as const).map((f) => (
            <button key={f} type="button" onClick={() => setFilter(f)}
              className={`h-8 rounded-full border px-3 text-[12.5px] font-bold ${filter === f ? "border-[#0B1A2E] bg-[#0B1A2E] text-white" : "border-[#DCE2EE] bg-white text-[#39445A]"}`}>
              {f === "all" ? "Everything" : f === "person" ? "People" : f === "ai" ? "EasyLink AI" : "System"}
            </button>
          ))}
        </div>
        {error && <p className="rounded-xl bg-[#FEE2E2] px-4 py-3 text-[13px] text-[#7F1D1D]">{error}</p>}
        <section className="rounded-2xl border border-[#DCE2EE] bg-white">
          <ol className="m-0 list-none p-0">
            {!rows && !error && <li className="px-4 py-4 text-[13px] text-[#5A6478]">Loading…</li>}
            {rows && shown.length === 0 && <li className="px-4 py-4 text-[13px] text-[#5A6478]">Nothing recorded yet.</li>}
            {shown.map((r) => (
              <li key={r.id} className="grid grid-cols-[150px_130px_1fr] gap-3 border-t border-[#EEF1F7] px-4 py-2.5 text-[13px] first:border-t-0 max-md:grid-cols-1 max-md:gap-1">
                <span className="text-[#5A6478]">{when(r.at)}</span>
                <span>
                  <span className={`rounded-full px-2 py-0.5 text-[11px] font-extrabold ${KIND[r.kind]}`}>{r.who}</span>
                </span>
                <span>
                  {r.what}
                  <span className="ml-2 text-[12px] text-[#5A6478]">
                    {AREA[r.area] ?? r.area}
                    {r.customer ? " · " : ""}
                    {r.leadId && r.customer ? (
                      <Link href={`/installers/dashboard/customers/record/${r.leadId}`}>{r.customer}</Link>
                    ) : (
                      r.customer
                    )}
                  </span>
                </span>
              </li>
            ))}
          </ol>
          {rows && more && filter === "all" && (
            <button type="button" className="m-3 h-9 rounded-lg border border-[#DCE2EE] bg-white px-4 text-[13px] font-bold"
              onClick={() => void load(rows[rows.length - 1]?.at)}>
              Load older
            </button>
          )}
        </section>
      </div>
    </div>
  );
}
