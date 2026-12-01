import type { Metadata } from "next";
import { FooterSection } from "@/components/modules/LandingFooter";
import { Header } from "@/components/modules/LandingHero";
import { FaqDec2026 } from "@/components/pages/faqs/v2/FaqDec2026";
import { FAQS_PAGE } from "@/utils/constant";

export const metadata: Metadata = {
  title: "FAQs | EasyLink Solar",
  description:
    "Answers to 100+ questions about solar, batteries, rebates, installation and the EasyLink platform, updated December 2026.",
};

export default function FaqsPage() {
  return (
    <>
      <Header />
      <main className="overflow-x-clip">
        <FaqDec2026 />
      </main>
      <FooterSection
        showReadyToControlCta={false}
        customCta={FAQS_PAGE.supportCta}
      />
    </>
  );
}
