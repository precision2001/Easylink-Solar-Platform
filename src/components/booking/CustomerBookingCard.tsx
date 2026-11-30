"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { BOOK_BUTTON_CLASS } from "@/components/booking/BookVisitCallout";

/**
 * Customer portal "next step": book a free site visit, or, once one is
 * booked, show the time with a change-or-cancel link. Renders nothing while
 * loading, when online booking is closed, or when the customer isn't signed in.
 */
type Summary = { open: boolean; booking: { label: string; kind: string; when: string; manageUrl: string } | null };

type Props = {
  /** "card" for a page section, "row" for a slim strip above other content. */
  variant?: "card" | "row";
  title?: string;
  body?: string;
  /** Open the booking page on a call back rather than a site visit. */
  callBack?: boolean;
  className?: string;
};

let cached: { at: number; value: Summary } | null = null;

export function CustomerBookingCard({ variant = "card", title, body, callBack = false, className = "" }: Props) {
  const [s, setS] = useState<Summary | null>(null);

  useEffect(() => {
    let live = true;
    void (async () => {
      // Several cards can sit in one visit: reuse the answer for a minute.
      if (cached && Date.now() - cached.at < 60_000) {
        setS(cached.value);
        return;
      }
      try {
        const r = await fetch("/api/customers/booking-link?summary=1", { cache: "no-store" });
        if (!r.ok) return;
        const j = (await r.json()) as { data?: Summary };
        if (live && j.data) {
          cached = { at: Date.now(), value: j.data };
          setS(j.data);
        }
      } catch {
        // No card is better than an error on someone's home screen.
      }
    })();
    return () => {
      live = false;
    };
  }, []);

  if (!s || (!s.open && !s.booking)) return null;
  const pad = variant === "row" ? "px-4 py-3" : "p-5";
  const shell = `flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#BFE3F5] bg-[#F2F9FC] text-[#111C27] ${pad} ${className}`;

  if (s.booking) {
    return (
      <section aria-label="Your booking" className={shell}>
        <p className="m-0 min-w-0 flex-[1_1_260px] text-[15px] leading-snug">
          <span className="block text-[13px] font-bold uppercase tracking-[0.06em] text-[#0369A1]">You&apos;re booked in</span>
          <strong>{s.booking.label}</strong> · {s.booking.when} <span className="text-[#4B5B6E]">(Sydney time)</span>
        </p>
        <a href={s.booking.manageUrl} className="inline-flex min-h-11 items-center rounded-xl border border-[#7DB9DA] bg-white px-4 text-[15px] font-semibold text-[#0B4A6F] no-underline hover:bg-[#E6F7FB]">
          Change or cancel
        </a>
      </section>
    );
  }

  return (
    <section aria-label="Book a time" className={shell}>
      <p className="m-0 min-w-0 flex-[1_1_260px] text-[15px] leading-snug">
        <strong>{title ?? (callBack ? "Want to talk it through?" : "Next step: book your free site visit")}</strong>
        <span className="block text-[14px] text-[#304050]">
          {body ?? (callBack ? "Pick a time and a solar specialist will call you." : "We check your roof, switchboard and shading so your price is exact.")}
        </span>
      </p>
      <Link href={callBack ? "/customers/book?kind=CALLBACK" : "/customers/book"} className={BOOK_BUTTON_CLASS}>
        {callBack ? "Book a call back" : "Book a Visit"}
      </Link>
    </section>
  );
}
