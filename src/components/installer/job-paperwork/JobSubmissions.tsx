"use client";

import { useLive, day } from "@/components/installer/live/useLive";

type Sub = { id: string; label: string; status: string; state: string; dueAt: string; reference: string | null; submittedAt: string | null };

/**
 * The steps EasyLink submits by hand on outside websites for this job (network
 * application, notice of completion, STC claim): where each is up to and its
 * reference number. EasyLink owns these; the installer sees the status.
 */
export function JobSubmissions({ leadId }: { leadId: string }) {
  const { data, error } = useLive<Sub[]>(`/api/installers/submissions/jobs/${encodeURIComponent(leadId)}`);
  if (error || !data || data.length === 0) return null;
  return (
    <section aria-labelledby={`subs-${leadId}`} className="rounded-2xl border border-[#DCE2EE] bg-white p-4">
      <h2 id={`subs-${leadId}`} className="m-0 text-[15px] font-bold">Submissions by EasyLink</h2>
      <p className="m-0 mt-1 text-[12.5px] text-[#5A6478]">EasyLink submits these by hand on the network's and the STC registry's websites.</p>
      <ul className="m-0 mt-2 list-none p-0 text-[13px]">
        {data.map((s) => (
          <li key={s.id} className="flex flex-wrap justify-between gap-2 border-t border-[#EEF1F7] py-2">
            <span className="font-semibold">{s.label}</span>
            <span className="text-[#5A6478]">
              {s.status === "submitted"
                ? `Submitted ${day(s.submittedAt)}${s.reference ? ` · ref ${s.reference}` : ""}`
                : s.state === "on_time" ? `In progress · due ${day(s.dueAt)}` : `Running late · EasyLink is on it`}
            </span>
          </li>
        ))}
      </ul>
    </section>
  );
}
