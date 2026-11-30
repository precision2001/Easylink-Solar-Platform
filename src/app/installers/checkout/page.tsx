import type { Metadata } from "next";
import { Suspense } from "react";
import { FooterSection } from "@/components/modules/LandingFooter";
import { Header } from "@/components/modules/LandingHero";
import { InstallerMembershipCheckout } from "@/components/pages/installer/checkout/InstallerMembershipCheckout";

export const metadata: Metadata = {
  title: "Membership checkout | EasyLink Solar",
  description: "Choose your EasyLink installer membership and enter a promotion code. AILAUNCH gives your first month free.",
  robots: { index: false },
};

export default function InstallerCheckoutPage() {
  return (
    <>
      <Header />
      <main className="pt-16">
        <Suspense fallback={null}>
          <InstallerMembershipCheckout />
        </Suspense>
      </main>
      <FooterSection />
    </>
  );
}
