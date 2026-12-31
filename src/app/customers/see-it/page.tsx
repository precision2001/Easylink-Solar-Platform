"use client";

import { CustomerPortalShell, PortalPageHeader } from "@/components/customer/portal/CustomerPortalShell";
import { ButtonLink, Panel } from "@/components/customer/portal/PortalParts";
import { usePortalHome } from "@/components/customer/home3d/PortalHomeContext";

export default function CustomerSeeItPage() {
  const { place, optionsLoading } = usePortalHome();
  const drawn = place.panels.length;
  return (
    <CustomerPortalShell>
      <PortalPageHeader
        title="See it on my home"
        intro={place.address ? `The 3D view above is ${place.address}, from Google's aerial imagery.` : "Add your address and the 3D view above shows your own home."}
      />
      <div className="grid gap-5 md:grid-cols-2">
        <Panel title="Your panels">
          <p className="m-0 text-[14.5px] leading-[1.55] text-[#475569]">
            {optionsLoading
              ? "Loading your design…"
              : drawn
                ? `The ${drawn} panel${drawn === 1 ? "" : "s"} on the roof ${drawn === 1 ? "is" : "are"} where your design puts ${drawn === 1 ? "it" : "them"}. Positions are confirmed at the site visit.`
                : "Design your roof and your own panels appear on it, in place."}
          </p>
          <div className="flex flex-wrap gap-2">
            <ButtonLink href={drawn ? "/customers/design" : "/designs"}>{drawn ? "Open my design" : "Design my roof"}</ButtonLink>
          </div>
        </Panel>
        <Panel title="Good to know">
          <ul className="m-0 flex list-disc flex-col gap-2 pl-5 text-[14.5px] leading-[1.5] text-[#475569]">
            <li>Drag to look around. On a phone, use two fingers.</li>
            <li>The imagery is taken from the air, so a new build, extension or tree may not show yet.</li>
            <li>Some areas have no 3D buildings. There you see the aerial photo, or switch to the example home.</li>
          </ul>
        </Panel>
      </div>
    </CustomerPortalShell>
  );
}
