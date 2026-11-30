"use client";

import { CustomerBookingCard } from "@/components/booking/CustomerBookingCard";
import { CustomerPortalShell, PortalPageHeader } from "@/components/customer/portal/CustomerPortalShell";
import { VoiceConciergeView } from "@/components/customer/portal/ExtraScreens";

export default function CustomerVoicePage() {
  return (
    <CustomerPortalShell active="voice">
      <PortalPageHeader eyebrow="Go ahead" title="Talk to EasyLink AI" intro="Chat or call, day or night. A real person is always one step away." />
      <CustomerBookingCard variant="row" callBack title="Rather we call you?" body="Pick a time and a solar specialist will ring you." />
      <VoiceConciergeView />
    </CustomerPortalShell>
  );
}
