"use client";

import classNames from "classnames";
import { IconPanelPlus } from "@/components/installer/dashboard/installerDashboardIcons";
import Icon from "@/components/ui/Icons";
import {
  type InstallerAppointment,
  type InstallerAppointmentStatus,
} from "@/lib/installers/appointments";

type Props = {
  customerId: string | null;
  nodeId?: string;
  appointments: InstallerAppointment[];
  loading: boolean;
  loadError: string | null;
  /** Opens the new appointment form for this customer. */
  onAdd: () => void;
};

function formatAppointmentWhen(startAt: string, endAt: string) {
  try {
    const start = new Date(startAt);
    const end = new Date(endAt);
    const dateLabel = start.toLocaleDateString(undefined, {
      weekday: "short",
      month: "short",
      day: "numeric",
      year: "numeric",
    });
    const startTime = start.toLocaleTimeString(undefined, {
      hour: "numeric",
      minute: "2-digit",
    });
    const endTime = end.toLocaleTimeString(undefined, {
      hour: "numeric",
      minute: "2-digit",
    });
    return `${dateLabel} · ${startTime} – ${endTime}`;
  } catch {
    return "";
  }
}

function statusLabel(status: InstallerAppointmentStatus) {
  return status.charAt(0) + status.slice(1).toLowerCase();
}

function statusClassName(status: InstallerAppointmentStatus) {
  switch (status) {
    case "COMPLETED":
      return "bg-emerald-100 text-emerald-800";
    case "CANCELLED":
      return "bg-red-100 text-red-700";
    default:
      return "bg-cream-100 text-warm-ink";
  }
}

export function InstallerHomeAppointmentsPanel({
  customerId,
  nodeId,
  appointments,
  loading,
  loadError,
  onAdd,
}: Props) {
  const selectedCustomerId =
    customerId && !customerId.startsWith("fallback-") ? customerId : null;

  const addDisabled = !selectedCustomerId || loading;

  return (
    <section
      className="overflow-hidden rounded-[14px] border border-warm-border bg-white"
      data-node-id={nodeId}
    >
      <div className="flex min-h-14 items-center justify-between gap-3 border-b border-[#EEF2F6] px-[18px] py-2">
        <div className="flex min-w-0 items-center gap-[8.83px]">
          <span className="shrink-0 text-warm-ink [&_svg]:size-[17.651px]">
            <Icon name="Calendar" />
          </span>
          <h3 className="m-0 truncate text-[16px] font-bold text-warm-ink">
            Appointment Schedule
          </h3>
        </div>
        <button
          type="button"
          onClick={onAdd}
          disabled={addDisabled}
          className="inline-flex h-9 shrink-0 items-center gap-1.5 rounded-[9px] border border-[#CBD5E1] bg-white px-3.5 text-[13px] font-semibold text-warm-ink hover:bg-cream-50 disabled:cursor-not-allowed disabled:opacity-50"
        >
          <IconPanelPlus className="size-[13.238px] shrink-0" />
          Add
        </button>
      </div>

      <div className="min-h-[72.864px] px-[18px] py-3">
        {!selectedCustomerId ? (
          <p className="py-4 text-center text-[13px] text-warm-gray">
            Select a customer to view appointments.
          </p>
        ) : loading ? (
          <p className="py-4 text-center text-[13px] text-warm-gray">
            Loading appointments…
          </p>
        ) : loadError ? (
          <p className="py-4 text-center text-[13px] text-red-600">
            {loadError}
          </p>
        ) : appointments.length === 0 ? (
          <p className="py-4 text-center text-[13px] text-warm-gray">
            No upcoming appointments
          </p>
        ) : (
          <ul className="divide-y divide-warm-border">
            {appointments.map((appointment) => (
              <li
                key={appointment.id}
                className="flex min-w-0 items-start justify-between gap-3 py-3 first:pt-1 last:pb-1"
              >
                <div className="min-w-0 flex-1">
                  <p className="truncate font-inter text-sm font-semibold text-warm-ink">
                    {appointment.title}
                  </p>
                  <p className="mt-0.5 font-dm-sans text-xs text-warm-gray">
                    {formatAppointmentWhen(
                      appointment.startAt,
                      appointment.endAt,
                    )}
                  </p>
                  {appointment.notes ? (
                    <p className="mt-1 line-clamp-2 font-dm-sans text-xs text-warm-gray">
                      {appointment.notes}
                    </p>
                  ) : null}
                </div>
                <span
                  className={classNames(
                    "shrink-0 rounded-full px-2 py-1 font-dm-sans text-[10px] font-semibold uppercase tracking-wide",
                    statusClassName(appointment.status),
                  )}
                >
                  {statusLabel(appointment.status)}
                </span>
              </li>
            ))}
          </ul>
        )}
      </div>
    </section>
  );
}
