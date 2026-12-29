"use client";

import Link from "next/link";
import { useLive } from "@/components/installer/live/useLive";
import type { DocCheck } from "@/lib/admin/installer-accounts";

const WORD: Record<DocCheck["status"], string> = { valid: "current", expiring: "expires soon", expired: "expired", missing: "missing" };
export const docProblems = (docs: DocCheck[] | undefined) => (docs ?? []).filter((d) => d.status !== "valid").map((d) => `${d.label} ${WORD[d.status]}`);

/** A glowing badge for compliance problems. */
export function AttentionBadge({ children = "Needs attention" }: { children?: React.ReactNode }) {
  return <span className="attention-glow inline-flex items-center whitespace-nowrap rounded-full bg-[#B42318] px-2.5 py-0.5 text-[12.5px] font-bold text-white">{children}</span>;
}

/** Installer portal: shown while a required document is missing, expired or running out. Gone once they're all current. */
export function ComplianceBanner() {
  const { data } = useLive<{ docs: DocCheck[]; stops: string[]; needsAttention: boolean }>("/api/installers/org/me/compliance");
  if (!data?.needsAttention) return null;
  const stopped = data.stops.length > 0;
  return (
    <section aria-label="Needs attention" className="attention-glow flex flex-wrap items-center gap-x-4 gap-y-3 rounded-[14px] border-2 border-[#DC2626] bg-[#FFF7ED] p-4">
      <div className="min-w-0 flex-[1_1_260px]">
        <p className="m-0 text-[17px] font-bold text-[#7F1D1D]">Needs attention{stopped ? ": job offers are stopped" : ""}</p>
        <p className="m-0 mt-0.5 text-[14.5px] text-[#7F1D1D]">{docProblems(data.docs).join(", ")}. Anyone in your team can add them.</p>
      </div>
      <Link href="/installers/dashboard/documents" className="inline-flex min-h-11 items-center rounded-[9px] bg-[#B42318] px-4 text-[14.5px] font-bold text-white no-underline hover:bg-[#8F1C13]">Fix documents</Link>
    </section>
  );
}
