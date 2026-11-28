"use client";

import { CompatibilityBoard } from "@/components/equipment/CompatibilityBoard";
import { MasterDistSidebar } from "@/components/master-dashboard/MasterDistSidebar";

export default function MasterCompatibilityPage() {
  return (
    <div className="flex min-h-screen flex-wrap bg-[#F4F6FA] text-[#0F172A]">
      <div className="w-full basis-[248px] md:flex-[1_1_248px]">
        <MasterDistSidebar active="compatibility" />
      </div>
      <main className="min-w-0 flex-[999_1_560px]">
        <CompatibilityBoard portal="admin" />
      </main>
    </div>
  );
}
