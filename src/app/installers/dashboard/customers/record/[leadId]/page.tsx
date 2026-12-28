"use client";

import Link from "next/link";
import { Suspense, use } from "react";
import { SiteRecord } from "@/components/installer/daily/SiteRecord";

/**
 * Installer Portal: one customer's site. Contact details, documents, design and
 * quote, and install paperwork, each on its own tab. Opened from Today, Leads,
 * Customers, Pipeline, Schedule and Jobs. The backend only returns it for the
 * installer on that lead. The sidebar comes from the installer dashboard layout.
 */
export default function InstallerCustomerRecordPage({ params }: { params: Promise<{ leadId: string }> }) {
  const { leadId } = use(params);
  return (
    <div className="min-h-screen bg-[#F4F6FA]">
      <div className="mx-auto flex w-full max-w-[1240px] flex-col gap-4 px-4 py-5 pb-14 sm:px-8">
        <nav aria-label="Breadcrumb" className="text-[14px] text-[#5B6B80]">
          <Link href="/installers/dashboard/customers" className="text-[#0B4A7A]">Customers</Link> <span aria-hidden="true">/</span>{" "}
          <span className="font-semibold text-[#0F172A]">Customer record</span>
        </nav>
        <Suspense fallback={<p className="m-0 text-[14px] text-[#5B6B80]">Loading…</p>}>
          <SiteRecord key={leadId} leadId={leadId} />
        </Suspense>
      </div>
    </div>
  );
}
