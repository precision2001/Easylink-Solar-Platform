"use client";

import { useEffect, useMemo, useRef } from "react";
import { ButtonLink, Skeleton } from "@/components/customer/portal/PortalParts";
import { formatOptionPrice } from "@/lib/customers/design-options";
import { selectedDesignOption } from "@/lib/customers/dashboard-summary";
import { nextBestStep } from "@/lib/customers/next-best-step";
import { savingsFor } from "@/lib/power-bills/portalSavings";
import { formatMilestoneDate } from "@/lib/project-journey";
import { useAppSelector } from "@/lib/store/hooks";
import { usePortalHome } from "./PortalHomeContext";

function greeting(now = new Date()): string {
  const h = Number(now.toLocaleString("en-AU", { hour: "numeric", hourCycle: "h23", timeZone: "Australia/Sydney" }));
  return h < 12 ? "Good morning" : h < 17 ? "Good afternoon" : "Good evening";
}

/** The one thing to do next, beside the customer's home; or the step they dragged the sun to. */
export function HomePanel({ step, onPeek, onToday }: { step: number | null; onPeek: (step: number) => void; onToday: () => void }) {
  const user = useAppSelector((s) => s.customerAuth.user);
  const { journey, journeyLoading, options, optionsLoading, quotes, steps } = usePortalHome();
  const next = useMemo(() => nextBestStep({ journey, options, quotes }), [journey, options, quotes]);
  const design = selectedDesignOption(options);
  const loading = journeyLoading || optionsLoading || quotes === null;

  const timer = useRef<ReturnType<typeof setInterval> | null>(null);
  const stop = () => {
    if (timer.current) clearInterval(timer.current);
    timer.current = null;
  };
  useEffect(() => stop, []);
  function play() {
    stop();
    let i = 0;
    onPeek(0);
    timer.current = setInterval(() => {
      i += 1;
      if (i >= steps.length) return stop();
      onPeek(i);
    }, 2200);
  }

  const shown = step === null ? null : steps[step];
  if (shown) {
    const when = formatMilestoneDate(shown.completedAt ?? null);
    return (
      <aside className="hp-panel" aria-live="polite">
        <p className="hp-kicker">Step {step! + 1} of {steps.length}</p>
        <h1>{shown.label}</h1>
        <p>{shown.hint?.trim() || (shown.state === "completed" ? "This step is done." : shown.state === "current" ? "You are here." : "Coming up.")}</p>
        <p><span className="hp-tag" data-state={shown.state}>{shown.state === "completed" ? (when ? `Done ${when}` : "Done") : shown.state === "current" ? "You are here" : "Coming up"}</span></p>
        <div className="hp-row">
          <button type="button" className="hp-btn" onClick={() => { stop(); onToday(); }}>Back to today</button>
          <ButtonLink href="/customers/project" variant="quiet">Open my project</ButtonLink>
        </div>
      </aside>
    );
  }

  const price = design ? (design.priceAfterStc && design.priceAfterStc > 0 ? design.priceAfterStc : design.price) : 0;
  const saves = design ? savingsFor(design) : 0;
  const figures = [
    design && design.kw > 0 ? [`${design.kw.toFixed(1)} kW`, design.panelCount > 0 ? `${design.panelCount} panels` : "solar"] : null,
    saves > 0 ? [formatOptionPrice(saves), "saved a year, estimated"] : null,
    price > 0 ? [formatOptionPrice(price), design?.priceAfterStc ? "after STCs, inc GST" : "inc GST"] : null,
  ].filter((x): x is string[] => x !== null);

  return (
    <aside className="hp-panel">
      <p className="hp-kicker">{greeting()}{user?.firstName ? `, ${user.firstName}` : ""}</p>
      {loading ? (
        <>
          <h1 className="sr-only">Loading your home</h1>
          <Skeleton className="h-20" />
          <Skeleton className="mt-3 h-24" />
        </>
      ) : (
        <>
          <h1>{next.title}</h1>
          <ul>{next.points.map((p) => <li key={p}>{p}</li>)}</ul>
          <div className="hp-row">
            <ButtonLink href={next.primary.href} variant="dark" icon="arrow">{next.primary.label}</ButtonLink>
            {next.secondary ? <ButtonLink href={next.secondary.href} variant="quiet">{next.secondary.label}</ButtonLink> : null}
          </div>
          {figures.length ? <dl>{figures.map(([v, k]) => <div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}</dl> : null}
          <button type="button" className="hp-play" onClick={play}>Play my journey</button>
        </>
      )}
    </aside>
  );
}
