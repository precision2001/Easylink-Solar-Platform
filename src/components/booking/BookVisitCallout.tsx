import Link from "next/link";

/**
 * A "book a time" call-out for pages where booking is the natural next step.
 * Server-safe (no hooks). Colours follow the booking page: dark ink on a pale
 * sky panel, logo-yellow button.
 */
type Props = {
  title?: string;
  body?: string;
  /** Primary button. */
  label?: string;
  href?: string;
  /** Optional second, quieter link (e.g. a call back). */
  secondaryLabel?: string;
  secondaryHref?: string;
  /** "panel" = full-width band inside a page; "inline" = compact row for cards. */
  variant?: "panel" | "inline";
  className?: string;
};

const CalendarIcon = () => (
  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true" className="flex-none">
    <rect x="3" y="4" width="18" height="18" rx="2" />
    <path d="M16 2v4M8 2v4M3 10h18" />
  </svg>
);

export const BOOK_BUTTON_CLASS =
  "inline-flex min-h-11 items-center justify-center gap-2 rounded-xl bg-[#FFDE0B] px-5 text-[15px] font-bold text-[#111C27] no-underline transition hover:bg-[#F5D200]";

export function BookVisitCallout({
  title = "Book your free site visit",
  body = "We check your roof, switchboard and shading so your quote is exact. Pick a time that suits you.",
  label = "Book a Visit",
  href = "/book",
  secondaryLabel,
  secondaryHref,
  variant = "panel",
  className = "",
}: Props) {
  if (variant === "inline") {
    return (
      <div className={`flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#BFE3F5] bg-[#F2F9FC] px-4 py-3 ${className}`}>
        <p className="m-0 min-w-0 flex-[1_1_240px] text-[14.5px] leading-snug text-[#111C27]">
          <strong>{title}.</strong> <span className="text-[#304050]">{body}</span>
        </p>
        <Link href={href} className={BOOK_BUTTON_CLASS}>
          <CalendarIcon />
          {label}
        </Link>
      </div>
    );
  }
  return (
    <section aria-label={title} className={`rounded-2xl border border-[#BFE3F5] bg-[#F2F9FC] p-5 md:p-6 ${className}`}>
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="min-w-0 flex-[1_1_320px]">
          <h2 className="m-0 font-source-sans text-[20px] font-bold text-[#111C27]">{title}</h2>
          <p className="m-0 mt-1 max-w-[64ch] text-[15px] leading-relaxed text-[#304050]">{body}</p>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <Link href={href} className={BOOK_BUTTON_CLASS}>
            <CalendarIcon />
            {label}
          </Link>
          {secondaryLabel && secondaryHref ? (
            <Link href={secondaryHref} className="inline-flex min-h-11 items-center px-1 text-[15px] font-semibold text-[#0369A1] hover:underline">
              {secondaryLabel}
            </Link>
          ) : null}
        </div>
      </div>
    </section>
  );
}
