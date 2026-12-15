import Link from "next/link";
import { FooterSection } from "@/components/modules/LandingFooter";
import { Header } from "@/components/modules/LandingHero";
import Icon from "@/components/ui/Icons";
import { AuthCard } from "@/components/ui/auth/AuthCard";
import { WhatsAppContact } from "@/components/whatsapp/WhatsAppContact";

export const metadata = {
  title: "Design saved | EasyLink Solar",
  robots: { index: false, follow: false },
};

/** Where a signed-out visitor lands after Finish saves their design. */
export default async function DesignSavedPage({
  searchParams,
}: {
  searchParams: Promise<{ email?: string }>;
}) {
  // Set when the mail provider failed: the design is saved, but saying
  // "check your email" would leave them waiting for nothing.
  const unsent = (await searchParams).email === "unsent";
  return (
    <>
      <Header />
      <main className="flex min-h-screen items-center justify-center bg-solar-gold px-4 py-24">
        <AuthCard className="w-full max-w-[440px] p-[3px]">
          <div className="flex flex-col items-center gap-4 rounded-[21px] bg-white px-8 py-10 text-center">
            <span className="flex size-14 items-center justify-center rounded-full bg-mint-soft">
              <Icon name="CheckCircle" className="size-7 text-success" />
            </span>
            <h1 className="font-inter text-xl font-bold text-warm-ink">Your design is saved</h1>
            {unsent ? (
              <p className="font-dm-sans text-sm text-warm-gray">
                We couldn&apos;t send your email just now. Your design is safe, and our team
                has your details and will be in touch. You can also request a sign-in link
                below.
              </p>
            ) : (
              <>
                <p className="font-dm-sans text-sm text-warm-gray">
                  We&apos;ve emailed a link to your portal to the address you entered. Open it
                  to view your design, change options and book a free site visit.
                </p>
                <p className="font-dm-sans text-xs text-warm-gray">
                  Can&apos;t see it? Check your spam folder, or request a new link below.
                </p>
              </>
            )}
            <Link
              href="/book"
              className="mt-2 inline-flex h-11 w-full items-center justify-center rounded-xl bg-[#FFDE0B] px-6 font-inter text-sm font-bold text-warm-ink hover:bg-[#F5D200]"
            >
              Book my free site visit
            </Link>
            <p className="-mt-1 font-dm-sans text-xs text-warm-gray">
              A site visit makes your quote exact. Or book a{" "}
              <Link href="/book?kind=CALLBACK" className="font-semibold text-warm-ink underline">
                call back
              </Link>
              .
            </p>
            <Link
              href="/portal-link"
              className="inline-flex h-11 w-full items-center justify-center rounded-xl border-2 border-warm-ink/20 px-6 font-inter text-sm font-bold text-warm-ink hover:bg-cream-50"
            >
              Email me a sign-in link
            </Link>
            <div className="mt-1 flex w-full flex-col items-center gap-1.5 border-t border-warm-border pt-4">
              <p className="m-0 font-dm-sans text-xs text-warm-gray">Questions about your design?</p>
              <WhatsAppContact variant="pill" context="I've just designed my solar system on your website and have a question." />
            </div>
          </div>
        </AuthCard>
      </main>
      <FooterSection showReadyToControlCta={false} />
    </>
  );
}
