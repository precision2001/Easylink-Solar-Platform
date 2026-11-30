"use client";

/**
 * "Proudly Australian" emblem (owner request, 1 Dec 2026): a clickable mark,
 * seal or full emblem that opens one panel about EasyLink being an Australian
 * business. The wording describes the business, never the products: keep the
 * emblem off product cards, product photos, datasheets and quote lines, where a
 * map of Australia beside imported equipment could read as a "made in" claim.
 */

import Link from "next/link";
import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";

export const PROUDLY_AUSTRALIAN_IMAGES = {
  emblem: "/images/proudly-australian/emblem.svg",
  seal: "/images/proudly-australian/seal.svg",
  mark: "/images/proudly-australian/mark.svg",
} as const;

const POINTS = [
  {
    title: "Australian owned and operated",
    body: "Easylink Plus Pty Ltd, Sydney",
    icon: "M3 21h18M5 21V9l7-5 7 5v12M9 21v-6h6v6",
  },
  {
    title: "Accredited installers nationwide",
    body: "Solar Accreditation Australia accredited professionals",
    icon: "M12 3l7 3v6c0 4.5-3 7.5-7 9-4-1.5-7-4.5-7-9V6z M9 12l2 2 4-4",
  },
  {
    title: "Local support",
    body: "Design, quote and after-sales care from our Australian team",
    icon: "M4 12a8 8 0 0116 0v5a2 2 0 01-2 2h-1v-6h3M4 13h3v6H6a2 2 0 01-2-2z",
  },
] as const;

function ProudlyAustralianPanel({ onClose }: { onClose: () => void }) {
  const closeRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    const previous = document.activeElement as HTMLElement | null;
    closeRef.current?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    const overflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = overflow;
      previous?.focus?.();
    };
  }, [onClose]);

  return createPortal(
    <div
      className="fixed inset-0 z-[100] flex items-center justify-center overflow-y-auto bg-[#040913]/70 p-4 sm:p-6"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="proudly-australian-title"
        className="relative w-full max-w-[640px] overflow-hidden rounded-3xl border border-[#2A3F5E] bg-[#0B1A2E] text-[#E8EEF6] shadow-[0_30px_90px_rgba(0,0,0,0.45)]"
        onClick={(e) => e.stopPropagation()}
      >
        <button
          ref={closeRef}
          type="button"
          aria-label="Close"
          onClick={onClose}
          className="absolute right-4 top-4 z-10 flex size-11 items-center justify-center rounded-full border border-[#2A3F5E] bg-[#0B1A2E]/70 text-[#E8EEF6] transition hover:bg-[#13284a]"
        >
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
            <path d="M6 6l12 12M18 6L6 18" />
          </svg>
        </button>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <div className="bg-[#081124] pt-2"><img
          src={PROUDLY_AUSTRALIAN_IMAGES.emblem}
          alt="Map of Australia in gold with Darwin, Cairns, Brisbane, Sydney, Melbourne, Hobart, Adelaide and Perth marked"
          className="mx-auto block h-[260px] w-auto max-w-full sm:h-[320px]"
        /></div>
        <div className="flex flex-col gap-5 px-6 pb-7 pt-6 sm:px-9 sm:pb-9">
          <div className="flex flex-col gap-2">
            <h2 id="proudly-australian-title" className="font-source-sans text-[28px] font-bold text-white sm:text-[32px]">
              Proudly Australian
            </h2>
            <p className="text-[15px] leading-6 text-[#C7D2E0]">
              EasyLink Solar is an Australian business designing, supplying and
              installing solar and battery systems across the country.
            </p>
          </div>
          <ul className="flex flex-col gap-3.5">
            {POINTS.map((p) => (
              <li key={p.title} className="flex items-start gap-3.5">
                <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="#F5C04E" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" className="mt-0.5 shrink-0">
                  <path d={p.icon} />
                </svg>
                <p className="text-sm leading-[22px]">
                  <b className="text-white">{p.title}</b> · {p.body}
                </p>
              </li>
            ))}
          </ul>
          <div className="mt-1 flex flex-wrap gap-3">
            <Link
              href="/designs"
              onClick={onClose}
              className="inline-flex h-12 items-center rounded-xl bg-[#F5C04E] px-5 text-[15px] font-semibold text-[#241500] transition hover:bg-[#FFD36B]"
            >
              Start your solar design
            </Link>
            <Link
              href="/contact-us"
              onClick={onClose}
              className="inline-flex h-12 items-center rounded-xl border border-[#3A5276] px-5 text-[15px] font-semibold text-white transition hover:bg-[#13284a]"
            >
              Contact our team
            </Link>
          </div>
          <div className="flex flex-wrap gap-6 text-sm font-semibold">
            <Link href="/about-us" onClick={onClose} className="text-[#F5C04E] hover:text-[#FFE6A3]">
              About EasyLink →
            </Link>
            <Link href="/installers/landing" onClick={onClose} className="text-[#F5C04E] hover:text-[#FFE6A3]">
              Our installer network →
            </Link>
          </div>
        </div>
      </div>
    </div>,
    document.body,
  );
}

/** Any element that opens the Proudly Australian panel when clicked. */
export function ProudlyAustralianTrigger({
  children,
  className = "",
  ariaLabel = "Proudly Australian — learn more",
}: {
  children: ReactNode;
  className?: string;
  ariaLabel?: string;
}) {
  const [open, setOpen] = useState(false);
  const close = useCallback(() => setOpen(false), []);
  return (
    <>
      <button
        type="button"
        aria-label={ariaLabel}
        aria-haspopup="dialog"
        onClick={() => setOpen(true)}
        className={`cursor-pointer ${className}`}
      >
        {children}
      </button>
      {open ? <ProudlyAustralianPanel onClose={close} /> : null}
    </>
  );
}

/* eslint-disable @next/next/no-img-element */

/** Header pill: small mark plus "Proudly Australian" (text hidden on phones). */
export function ProudlyAustralianPill() {
  return (
    <ProudlyAustralianTrigger className="inline-flex h-9 items-center gap-2 rounded-full border border-[#E9C877] bg-[#0B1A2E] p-1 text-[13px] font-semibold text-[#F5C04E] transition hover:shadow-[0_0_16px_rgba(245,192,78,0.45)] sm:pr-3.5 lg:pr-1 2xl:pr-3.5">
      <img src={PROUDLY_AUSTRALIAN_IMAGES.mark} alt="" width={28} height={28} className="size-7" />
      <span className="hidden whitespace-nowrap sm:inline lg:hidden 2xl:inline">Proudly Australian</span>
    </ProudlyAustralianTrigger>
  );
}

/** Round seal at any size. */
export function ProudlyAustralianSeal({ size = 96, className = "" }: { size?: number; className?: string }) {
  return (
    <ProudlyAustralianTrigger className={`shrink-0 rounded-full transition hover:shadow-[0_0_24px_rgba(245,192,78,0.45)] ${className}`}>
      <img src={PROUDLY_AUSTRALIAN_IMAGES.seal} alt="" width={size} height={size} style={{ width: size, height: size }} />
    </ProudlyAustralianTrigger>
  );
}

/** Full emblem, fills its container's width. */
export function ProudlyAustralianEmblem({ className = "", imageClassName = "" }: { className?: string; imageClassName?: string }) {
  return (
    <ProudlyAustralianTrigger className={`block w-full ${className}`}>
      <img
        src={PROUDLY_AUSTRALIAN_IMAGES.emblem}
        alt=""
        width={1000}
        height={1000}
        className={`block h-auto w-full ${imageClassName}`}
      />
    </ProudlyAustralianTrigger>
  );
}

/** Strip above the footer on shop and service pages. */
export function ProudlyAustralianStrip() {
  return (
    <div className="px-4 pb-12 sm:px-6 lg:px-8">
      <ProudlyAustralianTrigger className="mx-auto flex w-full max-w-[1226px] flex-wrap items-center gap-x-5 gap-y-2 rounded-[20px] border border-[#22344F] bg-linear-to-r from-[#1E3A5F] to-[#0B1426] px-5 py-4 text-left text-white transition hover:shadow-[0_0_30px_rgba(245,192,78,0.25)] sm:px-6">
        <img src={PROUDLY_AUSTRALIAN_IMAGES.seal} alt="" width={64} height={64} className="size-16" />
        <span className="font-source-sans text-[22px] font-bold">Proudly Australian</span>
        <span className="text-sm text-[#C7D2E0]">
          Australian owned and operated · Accredited installers in every state · Local support
        </span>
        <span className="text-sm font-semibold text-[#F5C04E] sm:ml-auto">Learn more →</span>
      </ProudlyAustralianTrigger>
    </div>
  );
}
