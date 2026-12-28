"use client";

import Image from "next/image";
import { DESIGNS_PROPERTY_TYPES, type DesignsPropertyType } from "@/utils/constant";
import { siteStill } from "./DesignsWorldStage";

type DesignsPropertyStepContentProps = {
  selectedId: DesignsPropertyType["id"];
  onSelect: (id: DesignsPropertyType["id"]) => void;
  /** True while the 3D scene is behind this step: it shows the six sites itself. */
  world: boolean;
};

/** Which kind of installation: a title over the 3D scene, or the same six sites as pictures. */
export function DesignsPropertyStepContent({ selectedId, onSelect, world }: DesignsPropertyStepContentProps) {
  const selected = DESIGNS_PROPERTY_TYPES.find((type) => type.id === selectedId) ?? DESIGNS_PROPERTY_TYPES[0];
  const heading = (
    <div className="pointer-events-none relative z-10 px-4 text-center font-source-sans text-white [text-shadow:0_2px_18px_#020714] sm:px-[150px] lg:absolute lg:inset-x-0 lg:top-4 lg:z-20 lg:px-[260px]">
      <h1 className="text-balance text-[clamp(24px,3.1vw,42px)] font-black leading-[1.1]">Let&apos;s Design Your Solar And Battery System</h1>
      <p aria-live="polite" className="mt-1 text-balance text-[15px] leading-[1.35] text-white/90 sm:text-[17px]">
        <strong className="font-bold text-design-next">{selected.label}:</strong> {selected.description}
      </p>
    </div>
  );

  // Not positioned: the title sits against the wizard's <section>, level with the logo.
  if (world) return <div className="w-full self-start pt-1">{heading}</div>;

  return (
    <div className="mx-auto flex w-full max-w-[1100px] flex-col gap-5 px-4 py-4 sm:px-8">
      {heading}
      <div role="group" aria-label="Installation type" className="relative z-10 grid grid-cols-2 gap-3 lg:grid-cols-3">
        {DESIGNS_PROPERTY_TYPES.map((type) => {
          const on = type.id === selectedId;
          return (
            <button
              key={type.id}
              type="button"
              aria-pressed={on}
              onClick={() => onSelect(type.id)}
              className={`dz-panel flex flex-col items-center gap-2 p-3 transition focus-visible:outline-3 focus-visible:outline-[#7fe3ff] ${on ? "ring-2 ring-design-next" : ""}`}
            >
              <Image src={siteStill(type.id, on ? "day" : "night")} alt="" width={420} height={300} unoptimized className="h-[clamp(90px,20vh,190px)] w-full object-contain" />
              <span className={`rounded-full px-3 py-1 font-source-sans text-[16px] font-bold leading-tight ${on ? "bg-design-next text-[#14181f]" : "text-white"}`}>{type.label}</span>
            </button>
          );
        })}
      </div>
    </div>
  );
}
