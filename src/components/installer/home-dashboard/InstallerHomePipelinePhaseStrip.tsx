"use client";

import classNames from "classnames";
import { INSTALLER_HOME_PIPELINE_PHASES } from "@/lib/installers/project-phase";

/** The job's four phases. Done, current and next; click one to move the job. */
export function InstallerHomePipelinePhaseStrip({
  phases = INSTALLER_HOME_PIPELINE_PHASES,
  activeIndex = 0,
  suggestedIndex,
  onPhaseSelect,
  interactive = false,
  disabled = false,
  loading = false,
  className,
}: {
  phases?: readonly string[];
  activeIndex?: number;
  suggestedIndex?: number;
  onPhaseSelect?: (index: number) => void;
  interactive?: boolean;
  disabled?: boolean;
  loading?: boolean;
  className?: string;
}) {
  const locked = disabled || loading || !interactive || !onPhaseSelect;

  return (
    <div className={classNames("min-w-0", className)}>
      <nav aria-label="Project pipeline phases">
        <ol className="m-0 grid list-none grid-cols-2 gap-2 p-0 lg:grid-cols-4">
          {phases.map((label, i) => {
            // With no job chosen there is no current phase to show.
            const done = !disabled && i < activeIndex;
            const active = !disabled && i === activeIndex;
            const suggested = !locked && suggestedIndex === i && i !== activeIndex;
            return (
              <li key={label} aria-current={active ? "step" : undefined}>
                <button
                  type="button"
                  disabled={locked}
                  onClick={() => onPhaseSelect?.(i)}
                  aria-label={`Set project phase to ${label}`}
                  title={disabled ? "Select a customer with an active lead" : `Set phase: ${label}`}
                  className={classNames(
                    "flex min-h-11 w-full items-center gap-2.5 rounded-[10px] border px-3 py-2 text-left text-[13px] font-semibold leading-[17px] disabled:cursor-not-allowed",
                    active
                      ? "border-[#F68A0A] bg-[#FFF4E5] text-[#3B1D00]"
                      : done
                        ? "border-[#BBF7D0] bg-[#F0FDF4] text-[#166534]"
                        : "border-[#E3E8EF] bg-white text-[#475569]",
                    !locked && !active && "hover:border-[#CBD5E1] hover:bg-[#F8FAFC]",
                    loading && "opacity-60",
                  )}
                >
                  <span
                    aria-hidden="true"
                    className={classNames(
                      "flex size-6 shrink-0 items-center justify-center rounded-full text-[12px] font-bold",
                      active ? "bg-[#F68A0A] text-[#3B1D00]" : done ? "bg-[#166534] text-white" : "bg-[#F1F5F9] text-[#475569]",
                    )}
                  >
                    {done ? "✓" : i + 1}
                  </span>
                  <span className="min-w-0">
                    {label}
                    {suggested ? <span className="block text-[11.5px] font-medium text-[#92400E]">Suggested</span> : null}
                  </span>
                </button>
              </li>
            );
          })}
        </ol>
      </nav>
      <p className="m-0 mt-2 text-[12px] text-[#5B6B80]">
        {loading
          ? "Loading project phase…"
          : disabled
            ? "Select a customer with a job to view and update its phase."
            : `Now: ${phases[activeIndex] ?? ""}. Click a phase to move this job.`}
      </p>
    </div>
  );
}
