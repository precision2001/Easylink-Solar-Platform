"use client";

import Link from "next/link";
import { useCallback, useState } from "react";
import { Modal } from "@/components/jobs/ui";
import { resolveActive } from "@/components/installer/dashboard/InstNav";
import { FEATURES, type Feature } from "./features";

/** "How to use this page", in the top bar of every installer page that has a guide. */
export function HowTo({ pathname }: { pathname: string | null }) {
  const [open, setOpen] = useState(false);
  const close = useCallback(() => setOpen(false), []);
  const key = resolveActive(pathname);
  const f = FEATURES.find((x) => x.key === key);
  if (!f) return null;
  return (
    <>
      <button type="button" onClick={() => setOpen(true)} aria-label={`How to use ${f.name}`} className="inline-flex min-h-10 shrink-0 items-center gap-1.5 rounded-[9px] border border-[#CBD5E1] bg-white px-3 text-[13.5px] font-semibold text-[#0F172A] hover:border-[#64748B]">
        <span aria-hidden="true" className="grid size-5 place-items-center rounded-full bg-[#0B1A2E] text-[12px] text-white">?</span>
        <span className="hidden sm:inline">How to use this page</span>
      </button>
      {open ? (
        <Modal title={`How to use ${f.name}`} onClose={close}>
          <FeatureGuide f={f} />
          <Link href="/installers/dashboard/training" onClick={close} className="mt-4 inline-block text-[14.5px] font-semibold text-[#0B4A7A]">Open training and all pages</Link>
        </Modal>
      ) : null}
    </>
  );
}

export function FeatureGuide({ f }: { f: Feature }) {
  return (
    <div className="grid gap-3 text-[15px] leading-[1.5] text-[#0F172A]">
      <p className="m-0">{f.what}</p>
      <ol className="m-0 grid list-decimal gap-1.5 pl-5">{f.steps.map((s) => <li key={s}>{s}</li>)}</ol>
      <p className="m-0 rounded-[10px] bg-[#FEF3C7] px-3 py-2.5 text-[14px] text-[#78350F]">{f.tip}</p>
    </div>
  );
}
