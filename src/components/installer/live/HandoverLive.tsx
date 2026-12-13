"use client";

import Link from "next/link";
import { LiveShell, State } from "./Shell";
import { useLive } from "./useLive";

type H = {
  leadId: string; customerName: string; address: string | null; step: string | null;
  documents: { done: number; total: number; needsFix: string[]; waiting: string[] };
  stcPack: { ready: boolean; fix: number; check: number };
}[];

/** Handover packs on real data: every job from installation onwards. */
export function HandoverLive() {
  const { data, error } = useLive<H>("/api/installers/reports/handover");
  return (
    <LiveShell eyebrow="EasyLink Jobs" title="Handover packs" intro="Every job from installation onwards: which documents are in, what needs fixing, and whether the STC pack is ready. EasyLink AI ticks documents as they arrive.">
      <State error={error} loading={!data && !error} empty={!!data && data.length === 0} emptyText="No jobs at installation yet." />
      {data && data.length > 0 && (
        <ul className="m-0 flex list-none flex-col gap-3 p-0">
          {data.map((j) => {
            const pct = j.documents.total ? Math.round((j.documents.done / j.documents.total) * 100) : 0;
            return (
              <li key={j.leadId} className="rounded-2xl border border-[#DCE2EE] bg-white p-4">
                <div className="flex flex-wrap items-center gap-2">
                  <Link href={`/installers/dashboard/customers/record/${j.leadId}`} className="text-[15px] font-bold">{j.customerName}</Link>
                  <span className="text-[12.5px] text-[#5A6478]">{j.address}</span>
                  <span className={`ml-auto rounded-full px-2.5 py-0.5 text-[11px] font-extrabold ${j.stcPack.ready ? "bg-[#DCFCE7] text-[#14532D]" : j.stcPack.fix ? "bg-[#FEE2E2] text-[#7F1D1D]" : "bg-[#FEF3C7] text-[#78350F]"}`}>
                    STC pack: {j.stcPack.ready ? "ready" : `${j.stcPack.fix} to fix, ${j.stcPack.check} to check`}
                  </span>
                </div>
                <div className="mt-2 flex items-center gap-2 text-[12.5px]">
                  <span className="h-2.5 w-48 rounded-full bg-[#EEF1F7]"><span className="block h-2.5 rounded-full bg-[#047857]" style={{ width: `${pct}%` }} /></span>
                  <span><b>{j.documents.done}</b> of {j.documents.total} documents complete</span>
                </div>
                {j.documents.needsFix.length > 0 && <p className="m-0 mt-1.5 text-[12.5px] text-[#7F1D1D]">Needs fix: {j.documents.needsFix.join(", ")}</p>}
                {j.documents.waiting.length > 0 && <p className="m-0 mt-1 text-[12.5px] text-[#5A6478]">Waiting for: {j.documents.waiting.join(", ")}</p>}
              </li>
            );
          })}
        </ul>
      )}
    </LiveShell>
  );
}
