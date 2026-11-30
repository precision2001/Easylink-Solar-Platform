import { AcrossAustraliaSection } from "@/components/pages/home/AcrossAustraliaSection";
import { FooterSection } from "@/components/modules/LandingFooter";
import { Header } from "@/components/modules/LandingHero";
import { InstallerLandingContent } from "@/components/pages/installer/InstallerLandingContent";

export default function InstallersLandingPage() {
  return (
    <>
      <Header />
      <InstallerLandingContent />
      <AcrossAustraliaSection title="Join a nationwide network" body="EasyLink connects accredited installers with customers in every state and territory, from Perth to Sydney and Darwin to Hobart." />
      <FooterSection />
    </>
  );
}
