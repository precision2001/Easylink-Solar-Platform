import type { Metadata } from "next";
import { FooterSection } from "@/components/modules/LandingFooter";
import { Header } from "@/components/modules/LandingHero";
import { InstallerMembershipLevels } from "@/components/pages/installer/membership/InstallerMembershipLevels";

const SITE_URL = process.env.NEXT_PUBLIC_SITE_URL ?? "https://easylinksolar.com.au";

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: "Installer membership: Standard, Pro and Elite | EasyLink Solar",
  description:
    "Compare EasyLink installer membership levels: AI roof designs, white-label design platform, proposals, Ready Deals, the EasyLink AI voice agent and the Signal & Influencer Engine. First month free with code AILAUNCH.",
  alternates: { canonical: "/installers/membership" },
  openGraph: {
    type: "website",
    url: "/installers/membership",
    siteName: "EasyLink Solar",
    locale: "en_AU",
    title: "EasyLink installer membership levels",
  },
};

export default function InstallerMembershipPage() {
  return (
    <>
      <Header />
      <main>
        <InstallerMembershipLevels />
      </main>
      <FooterSection />
    </>
  );
}
