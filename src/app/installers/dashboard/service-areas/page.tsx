"use client";

import { InstallerServiceAreas } from "@/components/installer/areas/InstallerServiceAreas";
import { InstallerServiceAreasLive } from "@/components/installer/areas/InstallerServiceAreasLive";

export default function InstallerServiceAreasPage() {
  return (
    <div className="min-h-screen bg-[#F4F6FA] px-6 py-6 pb-14">
      <InstallerServiceAreasLive />
      <InstallerServiceAreas />
    </div>
  );
}
