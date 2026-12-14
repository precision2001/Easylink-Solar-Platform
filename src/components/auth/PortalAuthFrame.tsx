"use client";

import { useSearchParams } from "next/navigation";
import type { ReactNode } from "react";
import { FooterSection } from "@/components/modules/LandingFooter";
import { Header } from "@/components/modules/LandingHero";
import { InstallerPublicBar } from "@/components/pages/installer/InstallerPublicBar";

/**
 * Forgot, reset and verify are shared by customers and installers.
 * Installer links carry `?role=INSTALLER` and use the installer bar.
 * Customer links keep the public site header. Neither shows the homeowner
 * "Ready to Take Control of Your Energy?" call to action.
 */
export function PortalAuthFrame({ children }: { children: ReactNode }) {
  const installer = useSearchParams().get("role") === "INSTALLER";
  return (
    <>
      {installer ? <InstallerPublicBar /> : <Header />}
      <main
        className={
          installer
            ? "flex min-h-[calc(100vh-4rem)] items-center justify-center bg-[#F4F6FA] px-4 py-16"
            : "flex min-h-screen items-center justify-center bg-solar-gold px-4 py-24"
        }
      >
        {children}
      </main>
      <FooterSection showReadyToControlCta={false} />
    </>
  );
}
