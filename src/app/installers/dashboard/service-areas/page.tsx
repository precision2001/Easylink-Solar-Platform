"use client";

import { InstallerServiceAreasLive } from "@/components/installer/areas/InstallerServiceAreasLive";
import { WorkSettingsLive } from "@/components/installer/areas/WorkSettingsLive";

export default function InstallerServiceAreasPage() {
  return (
    <div className="min-h-screen bg-[#F4F6FA] px-6 py-6 pb-14">
      <InstallerServiceAreasLive />
      <WorkSettingsLive />
    </div>
  );
}
