"use client";

import { PortalPageHeader } from "@/components/customer/portal/CustomerPortalShell";
import { CustomerBookingCard } from "@/components/booking/CustomerBookingCard";
import { PortalRealtimeMessagesPanel } from "@/components/messages/PortalRealtimeMessagesPanel";
import { fetchWithCustomerSession } from "@/lib/customers/customer-fetch-client";
import { useAppSelector } from "@/lib/store/hooks";

export default function CustomerMessagesPage() {
  const user = useAppSelector((s) => s.customerAuth.user);

  return (
    <div className="flex flex-col">

      <main className="mx-auto flex w-full max-w-[1440px] min-h-0 flex-1 flex-col gap-4 px-4 py-4 md:gap-5 md:px-5">
        <PortalPageHeader title="Messages" intro="EasyLink and your installer, in one place." />
        <CustomerBookingCard variant="row" callBack title="Need a call or a visit?" body="Book a time instead of waiting for a reply." />
        <PortalRealtimeMessagesPanel
          portal="customer"
          sessionFetch={fetchWithCustomerSession}
          user={user}
        />
      </main>
    </div>
  );
}
