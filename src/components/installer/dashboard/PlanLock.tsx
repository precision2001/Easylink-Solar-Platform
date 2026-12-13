"use client";

import Link from "next/link";
import { useEffect, useState } from "react";

type Features = { locksOn: boolean; level: string | null; locked: string[]; needs: Record<string, string> };

let cache: Promise<Features | null> | null = null;
const load = () => (cache ??= fetch("/api/installers/memberships/features", { cache: "no-store" }).then((r) => (r.ok ? r.json() : null)).then((b) => (b?.data as Features) ?? null).catch(() => null));

/** The feature a dashboard route belongs to (its first segment), e.g. /installers/dashboard/campaigns → campaigns. */
const featureOf = (pathname: string | null) => /^\/installers\/dashboard\/([a-z-]+)/.exec(pathname ?? "")?.[1] ?? null;

export function usePlanFeatures() {
  const [f, setF] = useState<Features | null>(null);
  useEffect(() => { void load().then(setF); }, []);
  return f;
}

/** When EasyLink has switched plan locks on and this page isn't in the installer's plan, show how to get it instead. */
export function PlanGate({ pathname, children }: { pathname: string | null; children: React.ReactNode }) {
  const f = usePlanFeatures();
  const feature = featureOf(pathname);
  if (!f?.locksOn || !feature || !f.locked.includes(feature)) return <>{children}</>;
  const need = f.needs[feature] === "elite" ? "Elite" : "Pro";
  return (
    <div className="mx-auto mt-12 max-w-[560px] rounded-2xl border border-[#DCE2EE] bg-white p-6 text-center text-[#0B1324]">
      <div aria-hidden="true" className="mx-auto flex size-12 items-center justify-center rounded-full bg-[#EEF2FF] text-[22px]">🔒</div>
      <h1 className="mt-3 text-[22px] font-bold">This is part of the {need} plan</h1>
      <p className="text-[14px] text-[#39445A]">
        Your plan is {f.level ? f.level.charAt(0).toUpperCase() + f.level.slice(1) : "not set up yet"}. Move to {need} to use this page.
      </p>
      <Link href="/installers/dashboard/plan" className="mt-2 inline-block rounded-lg bg-[#1E3A8A] px-4 py-2 text-[14px] font-semibold text-white no-underline">See plans</Link>
    </div>
  );
}

/** A small lock next to a menu item the plan doesn't include. */
export function PlanLockIcon({ href }: { href: string }) {
  const f = usePlanFeatures();
  const feature = featureOf(href);
  if (!f?.locksOn || !feature || !f.locked.includes(feature)) return null;
  return <span aria-label={`Needs the ${f.needs[feature] === "elite" ? "Elite" : "Pro"} plan`} title="Not in your plan" className="ml-auto text-[12px] opacity-70">🔒</span>;
}
