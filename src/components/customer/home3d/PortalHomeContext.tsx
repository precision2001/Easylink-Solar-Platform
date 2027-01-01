"use client";

import { createContext, useContext } from "react";
import type { CustomerDesign } from "@/lib/customers/designs";
import type { DesignOptions } from "@/lib/customers/design-options";
import type { HomePlace, HomeStep } from "@/lib/customers/portal-home";
import type { ProjectJourney } from "@/lib/project-journey";
import type { HomeFlow } from "./home-world";
import type { Quote } from "@/lib/quotes";

/** What the frame has loaded for this customer, shared with the pages so nothing is fetched twice. */
export type PortalHome = {
  journey: ProjectJourney | null;
  journeyLoading: boolean;
  options: DesignOptions | null;
  optionsLoading: boolean;
  optionsError: string | null;
  setOptions: (o: DesignOptions) => void;
  /** null while loading. */
  quotes: Quote[] | null;
  steps: HomeStep[];
  place: HomePlace;
  /** null while loading. */
  designs: CustomerDesign[] | null;
  /** Power lines lit around the 3D home; used by Connect. */
  setFlow: (flow: HomeFlow) => void;
};

export const PortalHomeContext = createContext<PortalHome | null>(null);

export function usePortalHome(): PortalHome {
  const v = useContext(PortalHomeContext);
  if (!v) throw new Error("usePortalHome must be used on a customer portal page");
  return v;
}
