import Image from "next/image";
import Link from "next/link";
import { siteStill } from "./DesignsWorldStage";

/** The first screen: what this is, over the 3D tour of the six sites. */
export function DesignsWelcomeStepContent({ onStart, world }: { onStart: () => void; world: boolean }) {
  return (
    <div className="pointer-events-none relative z-10 mx-auto flex w-full max-w-[1446px] flex-col items-center gap-8 self-stretch px-5 py-2 sm:py-6 sm:px-10 lg:flex-row lg:px-[81px]">
      <div className="pointer-events-auto flex w-full max-w-[560px] flex-col gap-6 text-center font-source-sans text-white [text-shadow:0_2px_24px_#020714] lg:text-left">
        <h1 className="text-balance text-[clamp(38px,5.4vw,72px)] font-black leading-[1.02]">Let&apos;s Design Your Solar And Battery System</h1>
        <p className="text-balance text-[clamp(18px,1.7vw,23px)] leading-[1.4] text-white/90">We design to maximise your savings and end your energy bills.</p>
        <div className="flex flex-wrap items-center justify-center gap-3 lg:justify-start">
          <button type="button" onClick={onStart} className="min-h-14 rounded-2xl bg-design-next px-8 text-[20px] font-bold text-[#14181f] shadow-[0_10px_40px_rgba(253,190,40,0.35)] transition hover:brightness-105 focus-visible:outline-3 focus-visible:outline-offset-3 focus-visible:outline-[#7fe3ff]">
            Start my design
          </button>
          <Link href="/customers" className="dz-panel inline-flex min-h-14 items-center rounded-2xl px-6 text-[18px] font-semibold text-white transition hover:border-white/60">
            See your savings
          </Link>
        </div>
      </div>
      {world ? null : (
        <Image src={siteStill("residential")} alt="Modern home with solar panels, a battery and an electric car" width={1067} height={764} unoptimized priority className="h-auto max-h-[46vh] w-full max-w-[640px] object-contain" />
      )}
    </div>
  );
}
