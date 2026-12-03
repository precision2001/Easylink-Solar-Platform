import type { Metadata } from "next";
import { FooterSection } from "@/components/modules/LandingFooter";
import { Header } from "@/components/modules/LandingHero";
import { SiteConsent } from "@/components/market/SiteConsent";

export const metadata: Metadata = {
  title: "Approve your installer | EasyLink Solar",
  robots: { index: false, follow: false },
  referrer: "no-referrer",
};

/** The link we text and email a customer: approve or decline being passed to another accredited installer. */
export default async function SiteConsentPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ t?: string }> }) {
  const { id } = await params;
  const { t } = await searchParams;
  return (
    <>
      <Header />
      <main className="bg-[#F8FAFC]">
        <SiteConsent id={id} token={typeof t === "string" ? t : ""} />
      </main>
      <FooterSection />
    </>
  );
}
