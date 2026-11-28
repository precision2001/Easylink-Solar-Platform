import Link from "next/link";
import { AcrossAustraliaSection } from "@/components/pages/home/AcrossAustraliaSection";
import { CustomerReviewsSection } from "@/components/pages/home/CustomerReviewsSection";
import { PaymentOptionsSection } from "@/components/pages/home/PaymentOptionsSection";
import { TechnologySection } from "@/components/pages/home/TechnologySection";
import { VideoShowcaseSection } from "@/components/pages/home/VideoShowcaseSection";
import { InstallerHeroSection } from "@/components/pages/installer/InstallerHeroSection";
import { InstallerLeadMarketplaceSection } from "@/components/pages/installer/InstallerLeadMarketplaceSection";
import {
  INSTALLER_LANDING_BANDS_AFTER_PRODUCTS,
  INSTALLER_LANDING_BANDS_BEFORE_PRODUCTS,
} from "@/components/pages/installer/installerLandingBands";
import { InstallerValueBands } from "@/components/pages/installer/InstallerValueBands";

export function InstallerLandingContent() {
  return (
    <main className="overflow-x-hidden bg-white">
      <InstallerHeroSection />
      <section className="bg-[#0B1A2E] px-4 py-10 md:px-6">
        <div className="mx-auto flex max-w-[1180px] flex-wrap items-center justify-between gap-4">
          <div className="flex flex-col gap-1">
            <p className="m-0 text-[13px] font-bold uppercase tracking-[0.08em] text-[#FFE866]">Installer membership</p>
            <p className="m-0 font-source-sans text-[26px] font-bold leading-tight text-white">
              Standard, Pro and Elite. Standard&apos;s first month is free.
            </p>
          </div>
          <Link
            href="/installers/membership"
            className="inline-flex min-h-[48px] items-center rounded-[14px] bg-gradient-to-r from-[#FFE866] to-[#F68A0A] px-6 text-[16px] font-extrabold text-[#3B1D00] no-underline"
          >
            Compare membership levels
          </Link>
        </div>
      </section>
      <InstallerValueBands bands={INSTALLER_LANDING_BANDS_BEFORE_PRODUCTS} />
      <InstallerLeadMarketplaceSection />
      <InstallerValueBands bands={INSTALLER_LANDING_BANDS_AFTER_PRODUCTS} />
      <VideoShowcaseSection />
      <AcrossAustraliaSection />
      <TechnologySection />
      <CustomerReviewsSection />
      <PaymentOptionsSection />
    </main>
  );
}
