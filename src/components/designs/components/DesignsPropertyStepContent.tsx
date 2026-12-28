"use client";

import { forwardRef, useImperativeHandle, useRef, useState } from "react";
import {
  DESIGNS_PROPERTY_TYPES,
  type DesignsPropertyType,
} from "@/utils/constant";
import { DesignsHeadlineBanner } from "./DesignsHeadlineBanner";
import { DesignsPropertyTypeCard } from "./DesignsPropertyTypeCard";
import { DesignsPropertyWorld } from "./DesignsPropertyWorld";
import type { InstallationWorld } from "../world/installation-world";
import { useAppSelector } from "@/lib/store/hooks";

export type DesignsPropertyStepHandle = {
  getValues: () => { propertyLabel: string };
  /** Fly in to the chosen site before the next step; settles at once when there is no 3D scene. */
  playExit: () => Promise<void>;
};

/** Too short for six sites and their names (a phone on its side): use the picture cards. */
const MIN_3D_HEIGHT = 560;

/**
 * Property-type selection (“second” screen): local selection, Redux on Next via ref.
 * Six 3D sites; the picture cards take over wherever 3D can't run.
 */
export const DesignsPropertyStepContent = forwardRef<
  DesignsPropertyStepHandle,
  object
>(function DesignsPropertyStepContent(_, ref) {
  // Reflect the saved property type when editing an existing design.
  const storedProperty = useAppSelector(
    (s) => s.designProposal.customer.property,
  );
  const [selectedPropertyId, setSelectedPropertyId] = useState<
    DesignsPropertyType["id"]
  >(
    () =>
      DESIGNS_PROPERTY_TYPES.find(
        (item) => item.label.toLowerCase() === storedProperty?.toLowerCase(),
      )?.id ?? "residential",
  );
  // This step only ever mounts in the browser (the wizard opens on the intro).
  const [show3d, setShow3d] = useState(
    () => typeof window !== "undefined" && window.innerHeight >= MIN_3D_HEIGHT,
  );
  const worldRef = useRef<InstallationWorld | null>(null);
  const selected =
    DESIGNS_PROPERTY_TYPES.find((item) => item.id === selectedPropertyId) ??
    DESIGNS_PROPERTY_TYPES[0];

  useImperativeHandle(ref, () => ({
    getValues: () => ({ propertyLabel: selected.label }),
    playExit: () => {
      const world = worldRef.current;
      if (!world || window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
        return Promise.resolve();
      }
      world.dive(true);
      return new Promise((resolve) => setTimeout(resolve, 950));
    },
  }));

  if (show3d) {
    // Not positioned: the canvas and names are placed against the wizard's <section>.
    return (
      <div data-types-3d className="flex h-full min-h-0 w-full flex-col pt-1 lg:pt-6">
        {/* On a computer the title sits level with the logo, to leave the sites more room. */}
        <div className="pointer-events-none relative z-10 px-4 text-center font-source-sans text-white [text-shadow:0_2px_18px_#020714] sm:px-[150px] lg:absolute lg:inset-x-0 lg:top-4 lg:z-20 lg:px-[260px]">
          <h1 className="text-balance text-[clamp(24px,3.1vw,42px)] font-black leading-[1.1]">
            Let&apos;s Design Your Solar And Battery System
          </h1>
          <p aria-live="polite" className="mt-1 text-balance text-[15px] leading-[1.35] text-white/90 sm:text-[17px]">
            <strong className="font-bold text-design-next">{selected.label}:</strong>{" "}
            {selected.description}
          </p>
        </div>
        <DesignsPropertyWorld
          types={DESIGNS_PROPERTY_TYPES}
          selectedId={selectedPropertyId}
          onSelect={setSelectedPropertyId}
          onUnavailable={() => setShow3d(false)}
          onWorld={(world) => {
            worldRef.current = world;
          }}
        />
        <a
          href="/3d/installation-types/credits.txt"
          target="_blank"
          rel="noreferrer"
          className="absolute bottom-1.5 left-1/2 z-20 -translate-x-1/2 px-2 py-1 font-source-sans text-[12px] text-white/70 sm:bottom-5 underline-offset-2 hover:underline"
        >
          3D credits
        </a>
      </div>
    );
  }

  return (
    <div className="relative z-10 mx-auto flex w-full max-w-[1446px] flex-1 flex-col gap-[36px] px-4 pt-10 sm:px-8 sm:pt-12 lg:px-[81px] lg:pt-[37px]">
      <DesignsHeadlineBanner />
      <div className="grid w-full max-w-[1278px] grid-cols-1 justify-items-center gap-10 sm:grid-cols-2 lg:grid-cols-3 lg:gap-x-[29px] lg:gap-y-[18px]">
        {DESIGNS_PROPERTY_TYPES.map((propertyType) => (
          <DesignsPropertyTypeCard
            key={propertyType.id}
            imageSrc={propertyType.imageSrc}
            imageAlt={propertyType.imageAlt}
            label={propertyType.label}
            selected={propertyType.id === selectedPropertyId}
            onClick={() => setSelectedPropertyId(propertyType.id)}
          />
        ))}
      </div>
    </div>
  );
});
