"use client";

import { forwardRef, useImperativeHandle, useState } from "react";
import {
  DESIGNS_PROPERTY_TYPES,
  type DesignsPropertyType,
} from "@/utils/constant";
import { DesignsHeadlineBanner } from "./DesignsHeadlineBanner";
import { DesignsPropertyTypeCard } from "./DesignsPropertyTypeCard";
import { useAppSelector } from "@/lib/store/hooks";

export type DesignsPropertyStepHandle = {
  getValues: () => { propertyLabel: string };
};

/**
 * Property-type selection (“second” screen): local selection, Redux on Next via ref.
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

  useImperativeHandle(ref, () => ({
    getValues: () => ({
      propertyLabel:
        DESIGNS_PROPERTY_TYPES.find((item) => item.id === selectedPropertyId)
          ?.label ?? "Residential",
    }),
  }));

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
