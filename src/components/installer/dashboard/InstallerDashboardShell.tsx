"use client";

import classNames from "classnames";
import Link from "next/link";
import { useCallback, useEffect, useMemo, useState } from "react";
import { useInstallerCustomers } from "@/components/installer/dashboard/InstallerCustomersProvider";
import { InstallerCustomerPicker } from "@/components/installer/dashboard/InstallerCustomerPicker";
import { InstallerCreateAppointmentModal } from "@/components/installer/appointments/InstallerCreateAppointmentModal";
import { InstallerPaymentsModal } from "@/components/installer/payments/InstallerPaymentsModal";
import { InstallerHomePipelinePhaseStrip } from "@/components/installer/home-dashboard/InstallerHomePipelinePhaseStrip";
import { InstallerRegisterCustomerModal } from "@/components/installer/customers/InstallerRegisterCustomerModal";
import { InstallerCustomerImportModal } from "@/components/installer/customer-import/InstallerCustomerImportModal";
import { type InstallerCustomerSummary } from "@/lib/installers/customers";
import { useInstallerHomePanel, type InstallerHomePanelState } from "@/hooks/useInstallerHomePanel";
import { useCustomerProjectPhase } from "@/hooks/useCustomerProjectPhase";
import { useInstallerProjectJourney } from "@/hooks/useInstallerProjectJourney";
import { InstallerJourneyStepBar } from "@/components/installer/home-dashboard/InstallerJourneyStepBar";
import { toast } from "react-toastify";
import {
  firstMilestoneKeyOfPhase,
  setInstallerCurrentMilestone,
} from "@/lib/project-journey";
import type { InstallerAppointment } from "@/lib/installers/appointments";

type HomeCustomer = {
  id: string;
  initials: string;
  name: string;
  email?: string | null;
};

export type InstallerDashboardShellContext = {
  selectedCustomerId: string;
  selectedCustomer: HomeCustomer | null;
  homePanel: InstallerHomePanelState | null;
  customersLoading: boolean;
  /** Opens the new appointment form for the selected customer. */
  openAppointment: () => void;
};

function toInitials(firstName?: string | null, lastName?: string | null) {
  const first = (firstName ?? "").trim();
  const last = (lastName ?? "").trim();
  const fromNames = `${first.charAt(0)}${last.charAt(0)}`.toUpperCase();
  if (fromNames.trim()) return fromNames;
  return "NA";
}

function toName(customer: InstallerCustomerSummary) {
  const fullName = `${customer.firstName ?? ""} ${customer.lastName ?? ""}`.trim();
  if (fullName) return fullName;
  return customer.email?.trim() || "Unnamed Customer";
}

export type InstallerDashboardSubTab = "detail" | "pipeline" | "schedule";

const TABS: { key: InstallerDashboardSubTab; label: string; href: string }[] = [
  { key: "detail", label: "Customer detail", href: "/installers/dashboard/home" },
  { key: "pipeline", label: "Pipeline status", href: "/installers/dashboard/home?tab=pipeline" },
  { key: "schedule", label: "Project schedule", href: "/installers/dashboard/schedule" },
];

const HEADINGS: Record<InstallerDashboardSubTab, { title: string; intro: string }> = {
  detail: { title: "Home", intro: "One customer at a time: their design, quotes, documents, messages and tasks." },
  pipeline: { title: "Pipeline status", intro: "Your leads and where each one is up to." },
  schedule: { title: "Project schedule", intro: "Site visits and installs. Click a time to add an appointment." },
};

const SECONDARY =
  "inline-flex h-11 items-center justify-center rounded-[10px] border border-[#CBD5E1] bg-white px-4 text-[14px] font-semibold text-[#0F172A] hover:bg-[#F8FAFC] disabled:cursor-not-allowed disabled:opacity-50";

export function InstallerDashboardShell({
  activeSubTab,
  homePanelEnabled = false,
  children,
}: {
  activeSubTab: InstallerDashboardSubTab;
  /** When true, loads notes/tasks/tags/appointments via installer-home-panel. */
  homePanelEnabled?: boolean;
  children:
    | React.ReactNode
    | ((context: InstallerDashboardShellContext) => React.ReactNode);
}) {
  const [registerCustomerOpen, setRegisterCustomerOpen] = useState(false);
  const [importOpen, setImportOpen] = useState(false);
  const [appointmentOpen, setAppointmentOpen] = useState(false);
  const [paymentsOpen, setPaymentsOpen] = useState(false);
  const { customers: customerRows, loading: customersLoading, refetch: refetchCustomers } =
    useInstallerCustomers();
  const [selectedId, setSelectedId] = useState("");

  // The phase strip below needs the lead on every tab except schedule, while
  // notes/tasks/tags/appointments are only surfaced to children on the detail
  // tab (see `homePanelEnabled` in the children() call below). Gating the
  // fetch on the wider condition keeps this at one request per customer
  // selection instead of adding a second fetch just for the phase strip.
  const wantsPanel = activeSubTab !== "schedule";
  const homePanel = useInstallerHomePanel(wantsPanel ? selectedId : null);

  const projectPhase = useCustomerProjectPhase(
    homePanel.lead,
    homePanel.setLead,
    homePanel.loading,
  );

  // Detailed steps behind the coarse phase strip. Both are click-driven and
  // write to the same lead, so they stay in agreement.
  const journey = useInstallerProjectJourney(
    wantsPanel ? homePanel.lead?.id : null,
  );
  const [stepsOpen, setStepsOpen] = useState(false);

  // Clicking a coarse phase lands on that phase's first detailed step, so both
  // bars move the same pointer rather than tracking progress separately.
  const selectPhase = useCallback(
    async (index: number) => {
      const current = journey.journey;
      if (!current) {
        await projectPhase.setPhaseByIndex(index);
        return;
      }
      const key = firstMilestoneKeyOfPhase(current, index);
      if (!key || key === current.currentMilestoneKey) return;

      try {
        journey.setJourney(
          await setInstallerCurrentMilestone(current.leadId, key),
        );
      } catch (e) {
        toast.error(
          e instanceof Error ? e.message : "Could not update project phase",
        );
      }
    },
    [journey, projectPhase],
  );

  const customers = useMemo(() => {
    return customerRows.map((row) => ({
      id: row.id,
      name: toName(row),
      initials: toInitials(row.firstName, row.lastName),
      email: row.email,
    }));
  }, [customerRows]);

  useEffect(() => {
    if (!customerRows.length) {
      setSelectedId("");
      return;
    }
    setSelectedId((prev) =>
      customerRows.some((item) => item.id === prev) ? prev : customerRows[0].id,
    );
  }, [customerRows]);

  const selectedCustomer = useMemo(
    () => customers.find((customer) => customer.id === selectedId) ?? null,
    [customers, selectedId],
  );

  const handleAppointmentCreated = useCallback(
    (appointment: InstallerAppointment) => {
      if (!homePanelEnabled) return;
      if (
        !appointment.customerId ||
        appointment.customerId !== selectedId ||
        selectedId.startsWith("fallback-")
      ) {
        return;
      }
      homePanel.upsertAppointment(appointment);
    },
    [homePanelEnabled, homePanel.upsertAppointment, selectedId],
  );

  const handleCustomerRegistered = useCallback(
    (customer: InstallerCustomerSummary) => {
      refetchCustomers();
      setSelectedId(customer.id);
    },
    [refetchCustomers],
  );

  const openAppointment = useCallback(() => setAppointmentOpen(true), []);
  const selectedRow = customerRows.find((row) => row.id === selectedId) ?? null;
  const heading = HEADINGS[activeSubTab];

  return (
    <div className="min-h-full bg-[#F4F6FA] font-inter">
      <div className="mx-auto flex w-full max-w-[1400px] flex-col gap-4 px-4 py-6 pb-14 sm:px-8">
        <div className="flex flex-wrap items-end gap-x-3.5 gap-y-3">
          <div className="min-w-0 flex-[1_1_300px]">
            <h1 className="m-0 font-source-sans text-[28px] font-bold leading-[34px] text-[#0F172A]">{heading.title}</h1>
            <p className="m-0 mt-1 text-[13px] text-[#5B6B80]">{heading.intro}</p>
          </div>
          <div className="flex flex-wrap items-center gap-2.5">
            {activeSubTab === "detail" ? (
              <button type="button" className={SECONDARY} disabled={!selectedRow} onClick={() => setPaymentsOpen(true)}>
                Take payment
              </button>
            ) : null}
            <button type="button" className={SECONDARY} onClick={() => setImportOpen(true)}>
              Import customers
            </button>
            <button
              type="button"
              onClick={() => setRegisterCustomerOpen(true)}
              className="inline-flex h-11 items-center justify-center rounded-[10px] bg-[#F68A0A] px-[18px] text-[14px] font-bold text-[#3B1D00] hover:bg-[#E57F06]"
            >
              Register customer
            </button>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3">
          <nav aria-label="Home views" className="flex flex-wrap gap-1.5">
            {TABS.map((tab) => {
              const active = tab.key === activeSubTab;
              return (
                <Link
                  key={tab.key}
                  href={tab.href}
                  prefetch={false}
                  aria-current={active ? "page" : undefined}
                  className={classNames(
                    "inline-flex min-h-9 items-center rounded-full px-3.5 text-[13px] font-semibold no-underline",
                    active ? "bg-[#0F172A] text-white" : "border border-[#E3E8EF] bg-white text-[#334155] hover:bg-[#F1F5F9]",
                  )}
                >
                  {tab.label}
                </Link>
              );
            })}
          </nav>
          {activeSubTab !== "schedule" ? (
            <InstallerCustomerPicker
              customers={customers}
              selectedId={selectedId}
              loading={customersLoading}
              onSelect={setSelectedId}
              onRefresh={refetchCustomers}
            />
          ) : null}
        </div>

        {activeSubTab !== "schedule" ? (
          <section aria-label="Project phase" className="min-w-0 rounded-[14px] border border-[#E3E8EF] bg-white p-[18px]">
            <InstallerHomePipelinePhaseStrip
              activeIndex={journey.journey?.phaseIndex ?? projectPhase.activeIndex}
              suggestedIndex={projectPhase.hasLead ? projectPhase.suggestedIndex : undefined}
              interactive={projectPhase.hasLead}
              disabled={!projectPhase.hasLead}
              loading={projectPhase.loading}
              onPhaseSelect={(index) => void selectPhase(index)}
            />
            {projectPhase.hasLead ? (
              <>
                <button
                  type="button"
                  onClick={() => setStepsOpen((open) => !open)}
                  aria-expanded={stepsOpen}
                  className="mt-1 min-h-8 text-[13px] font-semibold text-[#1565C0] hover:underline"
                >
                  {stepsOpen ? "Hide" : "Show"} detailed steps
                  {journey.journey ? ` (${journey.journey.completedCount}/${journey.journey.totalCount})` : ""}
                </button>
                {stepsOpen ? (
                  <div className="mt-2 rounded-[10px] border border-[#E3E8EF] bg-[#F8FAFC] p-3">
                    {journey.error ? (
                      <p className="m-0 text-[13px] text-[#991B1B]">{journey.error}</p>
                    ) : (
                      <InstallerJourneyStepBar
                        journey={journey.journey}
                        loading={journey.loading}
                        disabled={!projectPhase.hasLead}
                        onJourneyChange={journey.setJourney}
                      />
                    )}
                  </div>
                ) : null}
              </>
            ) : null}
          </section>
        ) : null}

        <div className="min-w-0">
          {typeof children === "function"
            ? children({
                selectedCustomerId: selectedId,
                selectedCustomer,
                homePanel: homePanelEnabled ? homePanel : null,
                customersLoading,
                openAppointment,
              })
            : children}
        </div>
      </div>

      <InstallerRegisterCustomerModal
        open={registerCustomerOpen}
        onClose={() => setRegisterCustomerOpen(false)}
        onCreated={handleCustomerRegistered}
        onImportFromExcel={() => {
          setRegisterCustomerOpen(false);
          setImportOpen(true);
        }}
      />

      <InstallerCustomerImportModal
        open={importOpen}
        source="file"
        onClose={() => setImportOpen(false)}
        // Fires while the summary step is on screen — refresh the list behind
        // it, but leave closing to the user so they can read the row report.
        onImported={() => void refetchCustomers()}
      />

      <InstallerCreateAppointmentModal
        open={appointmentOpen}
        onClose={() => setAppointmentOpen(false)}
        defaultCustomerId={selectedId}
        customers={customerRows}
        onCreated={handleAppointmentCreated}
      />

      <InstallerPaymentsModal
        open={paymentsOpen}
        onClose={() => setPaymentsOpen(false)}
        customer={selectedRow}
      />
    </div>
  );
}
