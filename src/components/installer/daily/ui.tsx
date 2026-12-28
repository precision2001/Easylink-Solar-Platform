import type { ReactNode } from "react";

/** Shared look for the installer's daily screens: white cards, orange for the main action. */
export const field = "h-11 w-full min-w-0 rounded-[9px] border border-[#CBD5E1] bg-white px-3 text-[15px] text-[#0F172A]";
export const primary =
  "inline-flex min-h-11 items-center justify-center rounded-[9px] bg-[#F68A0A] px-4 text-[14.5px] font-bold text-[#3B1D00] no-underline hover:bg-[#FF9A1F] disabled:cursor-not-allowed disabled:opacity-50";
export const secondary =
  "inline-flex min-h-11 items-center justify-center rounded-[9px] border border-[#CBD5E1] bg-white px-4 text-[14.5px] font-semibold text-[#0F172A] no-underline hover:border-[#64748B] disabled:cursor-not-allowed disabled:opacity-50";

export function Panel({ title, note, aside, children, id }: { title?: string; note?: string; aside?: ReactNode; children: ReactNode; id?: string }) {
  return (
    <section id={id} className="min-w-0 rounded-[14px] border border-[#E3E8EF] bg-white p-4 shadow-[0_1px_2px_rgba(16,24,40,.05)] sm:p-5">
      {title ? (
        <div className="mb-3 flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
          <h2 className="m-0 font-source-sans text-[20px] font-bold leading-tight text-[#0F172A]">{title}</h2>
          {aside}
          {note ? <p className="m-0 w-full text-[13.5px] text-[#5B6B80]">{note}</p> : null}
        </div>
      ) : null}
      {children}
    </section>
  );
}

export function Labelled({ label, hint, children }: { label: string; hint?: string; children: ReactNode }) {
  return (
    <label className="flex min-w-0 flex-col gap-1 text-[13.5px] font-semibold text-[#334155]">
      {label}
      {children}
      {hint ? <span className="text-[12.5px] font-normal text-[#5B6B80]">{hint}</span> : null}
    </label>
  );
}

export const LEAD_SOURCES = ["Phone call", "Referral", "Website", "Facebook", "Door knock", "Repeat customer", "Other"];
export const PROJECT_TYPES: [string, string][] = [
  ["residential", "Home solar"],
  ["solarBattery", "Solar + battery"],
  ["battery", "Battery only"],
  ["commercial", "Business solar"],
  ["apartments", "Apartments"],
  ["farm", "Solar farm"],
];
