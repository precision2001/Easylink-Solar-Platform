"use client";
import { useEffect, useRef, useState } from "react";
import { roofProgressPct, type RoofStage } from "@/lib/designs/roofProgress";

const STAGE_TEXT: Record<RoofStage, string> = {
  images: "Loading satellite images of your roof",
  lines: "Finding your roof lines",
  reading: "Our AI is reading and checking your roof",
};

/** The bar itself: how much of the way to the panel design is done. */
export function RoofProgressBar({ pct, text }: { pct: number; text: string }) {
  return (
    <div className="w-full font-source-sans">
      <div className="flex items-baseline justify-between gap-3">
        <span aria-live="polite" className="text-left text-[15px] leading-[1.35] text-white/90">{text}</span>
        <span className="shrink-0 text-[22px] font-extrabold tabular-nums leading-none text-design-next">{pct}%</span>
      </div>
      <div
        role="progressbar"
        aria-label="Panel design progress"
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={pct}
        className="mt-2 h-2.5 overflow-hidden rounded-full bg-white/20"
      >
        <div
          className="h-full rounded-full bg-[linear-gradient(90deg,#f79009,#fde047)] transition-[width] duration-700 ease-out motion-reduce:transition-none"
          style={{ width: `${pct}%` }}
        />
      </div>
    </div>
  );
}

export type RoofProgressMemory = { key: string | null; pct: number };

/** Moves the bar while the roof is read. `memoryRef` lives in the page, so a short gap between stages can't restart the bar. */
export function RoofProgress({
  stage,
  pinKey,
  memoryRef,
}: {
  stage: RoofStage;
  pinKey: string | null;
  memoryRef: React.RefObject<RoofProgressMemory>;
}) {
  const [pct, setPct] = useState(0);
  const started = useRef<{ stage: RoofStage; at: number } | null>(null);
  useEffect(() => {
    if (started.current?.stage !== stage) started.current = { stage, at: Date.now() };
    if (memoryRef.current.key !== pinKey) memoryRef.current = { key: pinKey, pct: 0 };
    const tick = () => {
      const at = started.current?.at ?? Date.now();
      // The sources can finish out of order: never step back.
      memoryRef.current.pct = Math.max(memoryRef.current.pct, roofProgressPct(stage, (Date.now() - at) / 1000));
      setPct(memoryRef.current.pct);
    };
    tick();
    const id = window.setInterval(tick, 500);
    return () => window.clearInterval(id);
  }, [stage, pinKey, memoryRef]);
  return <RoofProgressBar pct={pct} text={STAGE_TEXT[stage]} />;
}
