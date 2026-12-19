"use client";

import { JobPaperwork } from "@/components/installer/job-paperwork/JobPaperwork";
import { JobSubmissions } from "@/components/installer/job-paperwork/JobSubmissions";
import Link from "next/link";
import { use } from "react";
import { CopyBookingLinkButton } from "@/components/booking/CopyBookingLinkButton";
import { CustomerRecordView } from "@/components/contact-centre/CustomerRecord";
import { JobAiChecks } from "@/components/installer/ai-checks/JobAiChecks";
import { JobAiDecisions } from "@/components/installer/live/JobAiDecisions";
import { PowerBillCard } from "@/components/power-bills/PowerBillCard";
import { MeterChangePanel } from "@/components/power-bills/MeterChangePanel";

/**
 * Installer Portal: one customer's full record (the same record EasyLink staff
 * use, without EasyLink's costs and profit). Opened from Customers, Pipeline
 * status, Leads, Schedule and Jobs. The backend only returns it for the
 * installer on that lead. The sidebar comes from the installer dashboard layout.
 */
export default function InstallerCustomerRecordPage({
  params,
}: {
  params: Promise<{ leadId: string }>;
}) {
  const { leadId } = use(params);
  return (
    <div className="min-h-screen bg-[#F4F6FA]">
      <header className="flex flex-wrap items-center gap-3 border-b border-[#E3E8EF] bg-white px-4 py-3.5 sm:px-8">
        <nav
          aria-label="Breadcrumb"
          className="flex-grow text-[13px] text-[#5B6B80]"
        >
          <Link
            href="/installers/dashboard/customers"
            className="text-[#5B6B80] no-underline hover:underline"
          >
            Customers
          </Link>{" "}
          <span aria-hidden="true">/</span>{" "}
          <span className="font-semibold text-[#0F172A]">Customer record</span>
        </nav>
        <CopyBookingLinkButton portal="installer" leadId={leadId} />
      </header>
      <div className="mx-auto flex w-full max-w-[1400px] flex-col gap-4 px-4 py-6 pb-14 sm:px-8">
        <JobAiChecks leadId={leadId} />
        <JobAiDecisions leadId={leadId} />
        <JobPaperwork leadId={leadId} />
        <JobSubmissions leadId={leadId} />
        <PowerBillCard portal="installer" leadId={leadId} />
        <MeterChangePanel portal="installer" leadId={leadId} />
        <CustomerRecordView portal="installers" leadId={leadId} />
      </div>
    </div>
  );
}
