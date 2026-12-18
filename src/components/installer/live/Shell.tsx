import type { ReactNode } from "react";
import { DrillFigure } from "@/components/shared/DrillFigure";
import type { DrillStart } from "@/lib/drill";

/** Page heading and frame shared by the live installer screens. */
export function LiveShell({ eyebrow, title, intro, children, right }: { eyebrow: string; title: string; intro?: string; children: ReactNode; right?: ReactNode }) {
  return (
    <div className="min-h-screen bg-[#F4F6FA] px-6 py-6 pb-14">
      <div className="mx-auto flex max-w-[1180px] flex-col gap-4 text-[#0B1324]">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <div className="text-[12px] font-extrabold uppercase tracking-[.14em] text-[#5A6478]">{eyebrow}</div>
            <h1 className="m-0 mt-1 text-[28px] font-bold tracking-tight">{title}</h1>
            {intro && <p className="m-0 mt-1 max-w-[860px] text-[13.5px] text-[#39445A]">{intro}</p>}
          </div>
          {right}
        </div>
        {children}
      </div>
    </div>
  );
}

export function Kpi({ k, v, s, tone, drill }: { k: string; v: string; s?: string; tone?: "warn"; drill?: DrillStart | null }) {
  return (
    <div className={`rounded-2xl border px-4 py-3 ${tone === "warn" ? "border-[#FDE68A] bg-[#FFFBEB]" : "border-[#DCE2EE] bg-white"}`}>
      <div className="text-[12px] font-semibold text-[#5A6478]">{k}</div>
      <div className="text-[24px] font-extrabold"><DrillFigure start={drill ?? null}>{v}</DrillFigure></div>
      {s && <div className="text-[11.5px] text-[#5A6478]">{s}</div>}
    </div>
  );
}

export function State({ error, loading, empty, emptyText }: { error: string | null; loading: boolean; empty?: boolean; emptyText?: string }) {
  if (error) return <p className="rounded-xl bg-[#FEE2E2] px-4 py-3 text-[13px] text-[#7F1D1D]">{error}</p>;
  if (loading) return <p className="text-[13px] text-[#5A6478]">Loading…</p>;
  if (empty) return <p className="rounded-2xl border border-[#DCE2EE] bg-white px-4 py-4 text-[13px] text-[#5A6478]">{emptyText}</p>;
  return null;
}
