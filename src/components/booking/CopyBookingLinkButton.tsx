"use client";

import { useState } from "react";
import { copyLeadBookingLink, type StaffPortal } from "@/lib/booking/copy-link-client";

/** Staff button: copy this customer's own booking link to paste into an SMS, email or chat. */
export function CopyBookingLinkButton({
  portal,
  leadId,
  className = "",
  compact = false,
}: {
  portal: StaffPortal;
  leadId: string;
  className?: string;
  /** Icon-and-short-label form for tight rows and cards. */
  compact?: boolean;
}) {
  const [state, setState] = useState<"idle" | "busy" | "copied" | "error">("idle");
  const [error, setError] = useState<string | null>(null);

  async function copy() {
    setState("busy");
    setError(null);
    try {
      await copyLeadBookingLink(portal, leadId);
      setState("copied");
      window.setTimeout(() => setState("idle"), 2500);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Couldn't copy the link.");
      setState("error");
    }
  }

  const label = state === "copied" ? "Link copied" : state === "busy" ? "Copying…" : compact ? "Booking link" : "Copy booking link";
  return (
    <span className="inline-flex flex-col items-start gap-1">
      <button
        type="button"
        onClick={(e) => {
          e.stopPropagation();
          void copy();
        }}
        disabled={state === "busy"}
        title="Copy this customer's booking link"
        className={`inline-flex min-h-9 cursor-pointer items-center gap-1.5 rounded-[10px] border border-[#CBD5E1] bg-white px-3 text-[13px] font-semibold text-[#0F172A] hover:bg-[#F1F5F9] disabled:opacity-60 ${className}`}
      >
        <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
          <rect x="3" y="4" width="18" height="18" rx="2" />
          <path d="M16 2v4M8 2v4M3 10h18" />
        </svg>
        {label}
      </button>
      <span role="status" className="sr-only">
        {state === "copied" ? "Booking link copied" : ""}
      </span>
      {error ? (
        <span role="alert" className="text-[12px] text-[#B91C1C]">
          {error}
        </span>
      ) : null}
    </span>
  );
}
