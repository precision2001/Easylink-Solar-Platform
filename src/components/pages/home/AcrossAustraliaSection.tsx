import { ProudlyAustralianEmblem, ProudlyAustralianTrigger } from "@/components/modules/ProudlyAustralian";

const CITIES = ["Darwin", "Cairns", "Brisbane", "Sydney", "Melbourne", "Hobart", "Adelaide", "Perth"];

/**
 * "Across Australia" band with the Proudly Australian emblem. Home page uses
 * the defaults; About Us and the installer landing page pass their own copy.
 */
export function AcrossAustraliaSection({
  title = "Across Australia",
  body = "We are actively installing in all regions across the continent. From Perth to Sydney, Brisbane to Melbourne, our network of certified installers ensures quality solar solutions wherever you are.",
}: {
  title?: string;
  body?: string;
}) {
  return (
    <section className="bg-[#0B1A2E] px-4 py-16 text-[#E8EEF6] sm:px-6 lg:py-[110px]">
      <div className="mx-auto flex max-w-[1250px] flex-col items-center gap-12 lg:flex-row lg:gap-16">
        <div className="w-full max-w-[520px] shrink-0">
          <ProudlyAustralianEmblem
            className="rounded-3xl transition hover:shadow-[0_24px_90px_rgba(245,192,78,0.28)]"
            imageClassName="rounded-3xl shadow-[0_24px_80px_rgba(245,192,78,0.16)]"
          />
        </div>

        <div className="flex flex-col gap-6">
          <p className="text-[13px] font-semibold tracking-[3px] text-[#F5C04E]">PROUDLY AUSTRALIAN</p>
          <h2 className="font-[family-name:var(--font-source-sans)] text-3xl font-bold tracking-[-0.9px] text-white sm:text-4xl">
            {title}
          </h2>
          <p className="max-w-[555px] font-[family-name:var(--font-source-sans)] text-base leading-7 text-[#C7D2E0] sm:text-lg">
            {body}
          </p>
          <ul className="flex flex-wrap gap-2" aria-label="Cities we install in">
            {CITIES.map((c) => (
              <li key={c} className="rounded-full border border-[#3A5276] px-3 py-1.5 text-[13px]">
                {c}
              </li>
            ))}
          </ul>
          <ProudlyAustralianTrigger
            ariaLabel="Why we're proudly Australian"
            className="inline-flex h-12 w-fit items-center rounded-full bg-[#F5C04E] px-6 text-[15px] font-semibold text-[#241500] transition hover:bg-[#FFD36B]"
          >
            Why we&apos;re proudly Australian
          </ProudlyAustralianTrigger>
        </div>
      </div>
    </section>
  );
}
