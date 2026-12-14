"use client";

import { useEffect, useState } from "react";

type View = {
  plan: { title: string; plan: string; reasoning: string; status: string } | null;
  memory: { summary: string; notes: string } | null;
};

/** Draft plan and memory for one lead. Read-only. The agent does not send from here. */
export function SignalMasterPanel({ leadId, portal }: { leadId: string; portal: "admin" | "installer" }) {
  const [view, setView] = useState<View | null>(null);
  useEffect(() => {
    let live = true;
    const path = portal === "admin" ? `/api/admin/leads/${encodeURIComponent(leadId)}/signal-master` : `/api/installers/leads/${encodeURIComponent(leadId)}/signal-master`;
    fetch(path, { cache: "no-store" })
      .then((r) => r.json())
      .then((body: { success?: boolean; data?: View }) => {
        if (live && body?.success && body.data) setView(body.data);
      })
      .catch(() => {});
    return () => {
      live = false;
    };
  }, [leadId, portal]);
  if (!view?.plan && !view?.memory) return null;
  return (
    <section aria-label="Signal Master" className="flex flex-col gap-1 rounded-[12px] border border-[#E2E8F0] bg-[#F8FAFC] px-3 py-2">
      <h3 className="m-0 text-[13px] font-bold text-[#0D47A1]">Signal Master</h3>
      {view.plan ? (
        <>
          <p className="m-0 text-[14px] font-semibold text-[#0F172A]">{view.plan.title}</p>
          <p className="m-0 text-[13px] text-[#334155]">{view.plan.plan}</p>
          {portal === "admin" && view.plan.reasoning ? <p className="m-0 text-[12.5px] text-[#64748B]">{view.plan.reasoning}</p> : null}
        </>
      ) : null}
      {portal === "admin" && view.memory?.summary ? <p className="m-0 text-[12.5px] text-[#64748B]">Memory: {view.memory.summary}</p> : null}
    </section>
  );
}
