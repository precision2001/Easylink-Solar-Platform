"use client";

import { CustomerBookingCard } from "@/components/booking/CustomerBookingCard";
import { SolarMaintenanceWizard } from "@/components/customer/solar-maintenance/SolarMaintenanceWizard";

export function SolarMaintenancePageView() {

  return (
    <div className="flex flex-col">

      <main className="relative flex min-h-0 flex-1 flex-col overflow-x-hidden">
        <div className="solar-maint-hero-root solar-maint-hero-root--below-header font-inter">
          <div className="solar-maint-hero-photo" aria-hidden />
          <div className="solar-maint-hero-vignette" aria-hidden />
          <div className="relative z-10 flex flex-1 flex-col px-4 pb-12 pt-4 sm:px-8">
            <CustomerBookingCard
              variant="row"
              callBack
              className="mx-auto w-full max-w-[920px]"
              title="Something not working?"
              body="Book a call back and we'll go through it with you and arrange a technician if one is needed."
            />
            <div className="flex flex-1 justify-center sm:mt-8">
              <SolarMaintenanceWizard />
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}
