import { FooterSection } from "@/components/modules/LandingFooter";
import { Header } from "@/components/modules/LandingHero";
import { AcrossAustraliaSection } from "@/components/pages/home/AcrossAustraliaSection";
import { CustomerReviewsSection } from "@/components/pages/home/CustomerReviewsSection";
import { PaymentOptionsSection } from "@/components/pages/home/PaymentOptionsSection";
import { SpecialDealsSection } from "@/components/pages/home/SpecialDealsSection";
import { CustomerRedesign } from "@/components/pages/customer/redesign/CustomerRedesign";

/**
 * Customer page (redesign, Dec 2026). The redesign supplies the hero, Design your
 * System, benefits, films, maintenance, products, BLUETTI, showcase and technology;
 * the live Ready Deals, Australia map, reviews and payment options are kept.
 * Previous version: branch revert/customers-page-live-2026-12-03.
 */
export default function Home() {
  return (
    <>
      <Header />
      <main className="overflow-x-hidden bg-white">
        <CustomerRedesign
          afterProducts={<SpecialDealsSection />}
          afterShowcase={<AcrossAustraliaSection />}
        />
        <CustomerReviewsSection />
        <PaymentOptionsSection />
      </main>
      <FooterSection proudlyAustralianBadge="emblem" showBookVisit showProductCategories />
    </>
  );
}
