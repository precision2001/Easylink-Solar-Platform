"use client";

import { useEffect, useState } from "react";
import Link from "next/link";

/**
 * First sign-in checklist for installers, shown as a slim bar on every page
 * until the basics are done: business details with a valid ABN, a licence or
 * accreditation, and at least one service area. Checked once per browser
 * session; hidden for the session with "Later".
 */

type Step = { done: boolean; label: string; href: string };
const KEY = "easylink.installer.gettingStarted";

export function GettingStarted() {
  const [steps, setSteps] = useState<Step[] | null>(null);

  useEffect(() => {
    try {
      const cached = sessionStorage.getItem(KEY);
      if (cached === "done" || cached === "later") return;
    } catch {
      /* storage unavailable: just check */
    }
    Promise.all([
      fetch("/api/installers/org/me", { cache: "no-store" }).then((r) => (r.ok ? r.json() : null)),
      fetch("/api/installers/service-areas", { cache: "no-store" }).then((r) => (r.ok ? r.json() : null)),
    ])
      .then(([org, areas]) => {
        if (!org?.data) return;
        const o = org.data as { myRole: string; organisation: { abn: string | null; abnValid: boolean }; members: { credentials: unknown[] }[] };
        if (o.myRole !== "owner") return;
        const list: Step[] = [
          { done: !!o.organisation.abn && o.organisation.abnValid, label: "Business details and ABN", href: "/installers/dashboard/crew" },
          { done: o.members.some((m) => m.credentials.length > 0), label: "Your licence or SAA accreditation", href: "/installers/dashboard/crew" },
          { done: Array.isArray(areas?.data) && areas.data.length > 0, label: "Where you install", href: "/installers/dashboard/service-areas" },
        ];
        if (list.every((s) => s.done)) {
          try {
            sessionStorage.setItem(KEY, "done");
          } catch {
            /* ignore */
          }
          return;
        }
        setSteps(list);
      })
      .catch(() => undefined);
  }, []);

  if (!steps) return null;
  const left = steps.filter((s) => !s.done).length;
  return (
    <div role="status" className="flex flex-wrap items-center gap-x-3 gap-y-1.5 border-b border-[#BAE6FD] bg-[#F0F9FF] px-4 py-2.5 text-[13px] text-[#0C4A6E] lg:px-6">
      <b>Finish setting up · {left} left</b>
      {steps.map((s) => (
        <Link key={s.label} href={s.href} className={`inline-flex items-center gap-1 no-underline ${s.done ? "text-[#047857]" : "font-semibold text-[#0369A1]"}`}>
          <span aria-hidden="true">{s.done ? "✓" : "○"}</span>
          {s.label}
        </Link>
      ))}
      <button
        type="button"
        className="ml-auto text-[12.5px] font-bold text-[#5A6478]"
        onClick={() => {
          try {
            sessionStorage.setItem(KEY, "later");
          } catch {
            /* ignore */
          }
          setSteps(null);
        }}
      >
        Later
      </button>
    </div>
  );
}
