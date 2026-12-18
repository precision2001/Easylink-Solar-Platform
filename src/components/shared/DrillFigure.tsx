"use client";

import type { ReactNode } from "react";
import { openDrill, type DrillStart } from "@/lib/drill";

/**
 * Wraps a figure so it opens the records behind it. Looks like the figure;
 * a dotted underline shows on hover and keyboard focus.
 */
export function DrillFigure({ start, children, className = "", label }: { start: DrillStart | null; children: ReactNode; className?: string; label?: string }) {
  if (!start) return <>{children}</>;
  const name = label ?? (start.type === "figure" ? `${start.title}: ${start.value}` : start.label ?? "this record");
  return (
    <button
      type="button"
      onClick={(e) => openDrill(start, e.currentTarget)}
      aria-label={`${name}. Show the records behind it`}
      data-hint="Show the records this figure is worked out from. Keep clicking to go deeper."
      className={`m-0 cursor-pointer rounded-md border-0 bg-transparent p-0 text-left font-[inherit] text-inherit underline decoration-transparent decoration-dotted decoration-2 underline-offset-4 hover:decoration-current focus-visible:decoration-current focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1A6CFF] ${className}`}
    >
      {children}
    </button>
  );
}

/** Convenience: a figure start from a list of record IDs. */
export function figure(title: string, value: string, formula: string, kind: string, ids: string[] | undefined, extra?: Partial<Extract<DrillStart, { type: "figure" }>>): DrillStart | null {
  if (!ids) return null;
  return { type: "figure", title, value, formula, tabs: [{ label: `Records (${ids.length})`, kind, ids }], ...extra };
}
