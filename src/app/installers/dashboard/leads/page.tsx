"use client";

import { InstallerLeadsWorkspace } from "@/components/installer/leads/InstallerLeadsWorkspace";

/** Installer Portal: Leads, the installer's assigned leads (real data). */
export default function InstallerLeadsPage() {
  return (
    <div className="min-h-screen bg-[#F4F6FA]">
      <InstallerLeadsWorkspace />
    </div>
  );
}
