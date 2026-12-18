"use client";

import { useParams } from "next/navigation";
import { MasterControlPanel } from "@/components/master-dashboard/MasterControlPanel";
import { MasterDistSidebar } from "@/components/master-dashboard/MasterDistSidebar";

export default function MasterControlPanelPage() {
  const { id } = useParams<{ id: string }>();
  return (
    <div className="flex min-h-screen flex-wrap bg-[#F4F6FA]">
      <div className="w-full basis-[248px] md:flex-[1_1_248px]">
        <MasterDistSidebar active="controlPanels" />
      </div>
      <main className="min-w-0 flex-[999_1_560px]">
        <MasterControlPanel key={id} id={id} />
      </main>
    </div>
  );
}
