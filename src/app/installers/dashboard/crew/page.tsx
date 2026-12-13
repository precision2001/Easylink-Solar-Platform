"use client";

import { InstallerTeam } from "@/components/installer/crew/InstallerTeam";
import { MyNotifications } from "@/components/installer/crew/MyNotifications";

export default function InstallerCrewPage() {
  return (
    <div className="min-h-screen bg-[#F4F6FA] px-6 py-6 pb-14">
      <InstallerTeam />
      <MyNotifications />
    </div>
  );
}
