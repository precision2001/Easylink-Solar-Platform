"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { primary, secondary } from "@/components/installer/daily/ui";
import { fetchTraining, type TrainingProgress } from "./progress";

const KEY = "easylink.installer.trainingLater";

/** On Today until this person has finished their lessons. "Later" hides it on this device for a week. */
export function TrainingCard() {
  const [p, setP] = useState<TrainingProgress | null>(null);
  useEffect(() => {
    try {
      if (Number(localStorage.getItem(KEY) ?? 0) > Date.now()) return;
    } catch {
      /* storage unavailable: just show it */
    }
    void fetchTraining().then(setP);
  }, []);
  if (!p) return null;
  const done = p.lessons.filter((l) => p.done.includes(l)).length;
  if (done >= p.lessons.length) return null;
  return (
    <section aria-label="Training" className="flex flex-wrap items-center gap-3 rounded-[14px] border border-[#F5C77E] bg-white p-4">
      <div className="min-w-0 flex-[1_1_260px]">
        <h2 className="m-0 font-source-sans text-[19px] font-bold">{done ? "Carry on with your training" : "New here? Practise first"}</h2>
        <p className="m-0 mt-0.5 text-[14px] text-[#475569]">{done ? `${done} of ${p.lessons.length} lessons done.` : "Try the portal with made-up customers. Nothing you do in training is real, and it's optional."}</p>
      </div>
      <Link href="/installers/dashboard/training" className={primary}>{done ? "Carry on" : "Start training"}</Link>
      <button
        type="button"
        className={secondary}
        onClick={() => {
          try {
            localStorage.setItem(KEY, String(Date.now() + 7 * 864e5));
          } catch {
            /* ignore */
          }
          setP(null);
        }}
      >
        Later
      </button>
    </section>
  );
}
