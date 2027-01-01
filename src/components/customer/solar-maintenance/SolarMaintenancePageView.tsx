"use client";

import { CustomerBookingCard } from "@/components/booking/CustomerBookingCard";
import { PortalPageHeader } from "@/components/customer/portal/CustomerPortalShell";
import { SolarMaintenanceWizard } from "@/components/customer/solar-maintenance/SolarMaintenanceWizard";

export function SolarMaintenancePageView() {
  return (
    <div className="flex flex-col">

      <main className="relative flex min-h-0 flex-1 flex-col overflow-x-hidden">
        <PortalPageHeader title="Maintenance" intro="Set up a yearly check for your panels, inverter and battery, or book a call back if something isn't working." />
        <CustomerBookingCard
          variant="row"
          callBack
          title="Something not working?"
          body="Book a call back and we'll go through it with you and arrange a technician if one is needed."
        />
        <div className="solar-maint-hero-root solar-maint-hero-root--below-header rounded-[20px] font-inter">
          <div className="solar-maint-hero-photo" aria-hidden />
          <div className="solar-maint-hero-vignette" aria-hidden />
          <div className="relative z-10 flex flex-1 flex-col p-3 sm:p-6">
            <div className="flex flex-1 justify-center">
              <SolarMaintenanceWizard />
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}
