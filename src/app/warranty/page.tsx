import type { Metadata } from "next";
import { ReadingColumnLayout } from "@/components/layouts/ReadingColumnLayout";
import { FooterSection } from "@/components/modules/LandingFooter";
import { Header } from "@/components/modules/LandingHero";
import { BookVisitCallout } from "@/components/booking/BookVisitCallout";
import { WarrantyPageSection } from "@/components/pages/warranty/WarrantyPageSection";

export const metadata: Metadata = {
  title: "Warranty | EasyLink Solar",
  description:
    "Warranty information for solar and battery systems supplied by EasyLink Solar.",
};

export default function WarrantyPage() {
  return (
    <>
      <Header />
      <main>
        <ReadingColumnLayout backgroundClassName="bg-warranty-page-bg">
          <WarrantyPageSection />
          <BookVisitCallout
            className="mt-8"
            title="Something not working?"
            body="Book a call back and we'll go through the fault with you and arrange a technician if one is needed. If you see smoke, sparks or a burning smell, switch the system off if it is safe and call 000."
            label="Book a call back"
            href="/book?kind=CALLBACK"
          />
        </ReadingColumnLayout>
      </main>
      <FooterSection />
    </>
  );
}
