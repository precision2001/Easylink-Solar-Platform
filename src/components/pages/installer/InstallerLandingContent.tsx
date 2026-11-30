import { PaymentOptionsSection } from "@/components/pages/home/PaymentOptionsSection";
import { InstallerLeadMarketplaceSection } from "@/components/pages/installer/InstallerLeadMarketplaceSection";
import { InstallerMembershipLevels } from "@/components/pages/installer/membership/InstallerMembershipLevels";
import { InstallerRedesign } from "@/components/pages/installer/redesign/InstallerRedesign";

/**
 * Installer landing (redesign, Nov 2026). The redesign supplies the hero, films,
 * pipeline, features, map, reviews and closing CTA; the live lead marketplace and
 * membership levels are kept as they were.
 */
export function InstallerLandingContent() {
  return (
    <main className="overflow-x-hidden bg-white">
      <InstallerRedesign
        afterFeatures={<InstallerLeadMarketplaceSection />}
        afterReviews={<InstallerMembershipLevels embedded />}
      />
      <PaymentOptionsSection />
    </main>
  );
}
