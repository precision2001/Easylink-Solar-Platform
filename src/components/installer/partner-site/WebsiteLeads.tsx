"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { customerRecordHref } from "@/components/contact-centre/api";

type Lead = { id: string; customerName: string; address: string | null; status: string; createdAt: string; protectedUntil: string | null };
const day = (iso: string) => new Date(iso).toLocaleDateString("en-AU", { day: "numeric", month: "short", year: "numeric", timeZone: "Australia/Sydney" });

/** Leads that came from the designer on your website: they go straight to you and stay yours for 90 days (POL-PROTECT-01). */
export function WebsiteLeads() {
  const [rows, setRows] = useState<Lead[] | null>(null);
  const [failed, setFailed] = useState(false);
  const load = useCallback(() => {
    setFailed(false);
    setRows(null);
    fetch("/api/installers/partner-sites/leads", { cache: "no-store" })
      .then((r) => { if (!r.ok) throw new Error(); return r.json(); })
      .then((b) => setRows(Array.isArray(b?.data) ? b.data : []))
      .catch(() => setFailed(true));
  }, []);
  useEffect(() => { load(); }, [load]);
  return (
    <section aria-labelledby="wl-h" className="mx-4 mb-8 rounded-2xl border border-[#DCE2EE] bg-white p-5 text-[13px] sm:mx-7">
      <h2 id="wl-h" className="m-0 text-[16px] font-bold">Leads from your website</h2>
      <p className="m-0 mt-1 text-[#5A6478]">Every design made on your website becomes your lead straight away, already designed. EasyLink can&apos;t pass it to another installer for 90 days.</p>
      {failed ? (
        <p className="m-0 mt-2 flex flex-wrap items-center gap-2 rounded-lg bg-[#FEF2F2] px-3 py-2 text-[#7F1D1D]" role="alert">
          Couldn&apos;t load your website leads.
          <button type="button" onClick={load} className="rounded-md border border-[#FCA5A5] bg-white px-2 py-0.5 font-semibold">Try again</button>
        </p>
      ) : rows === null ? <p className="m-0 mt-2" role="status">Loading…</p> : rows.length === 0 ? <p className="m-0 mt-2 text-[#5A6478]">No leads from your website yet. When someone designs their roof on your website, they appear here straight away.</p> : (
        <ul className="m-0 mt-2 list-none p-0">
          {rows.map((l) => {
            const left = l.protectedUntil ? Math.ceil((new Date(l.protectedUntil).getTime() - Date.now()) / 86_400_000) : 0;
            return (
              <li key={l.id} className="flex flex-wrap items-center gap-2 border-t border-[#EEF1F7] py-2">
                <span className="grow"><strong>{l.customerName}</strong>{l.address ? <span className="text-[#5A6478]"> · {l.address}</span> : null}<span className="text-[#5A6478]"> · {day(l.createdAt)}</span></span>
                <span className={left > 0 ? "text-[#166534]" : "text-[#5A6478]"}>{left > 0 ? `Protected · ${left} days left` : "Protection ended"}</span>
                <Link href={customerRecordHref("installers", l.id)} className="font-semibold">Open</Link>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
