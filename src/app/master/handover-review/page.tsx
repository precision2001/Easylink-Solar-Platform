"use client";

import { MasterDistSidebar } from "@/components/master-dashboard/MasterDistSidebar";
import { MasterHandoverReview } from "@/components/master-dashboard/MasterHandoverReview";
import { ManualSubmissionsOps } from "@/components/master-dashboard/ManualSubmissionsOps";
import { StatesConfirmOps } from "@/components/master-dashboard/StatesConfirmOps";

export default function MasterHandoverReviewPage() {
  return (
    <div className="flex min-h-screen flex-wrap bg-[#F4F6FA]">
      <div className="w-full basis-[248px] md:flex-[1_1_248px]">
        <MasterDistSidebar active="handover" />
      </div>
      <main className="min-w-0 flex-[999_1_560px]">
        <ManualSubmissionsOps />
        <StatesConfirmOps />
        <MasterHandoverReview />
      </main>
    </div>
  );
}
