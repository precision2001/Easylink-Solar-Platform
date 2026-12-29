"use client";

import { useEffect, useMemo, useState } from "react";
import { Panel, field } from "@/components/installer/daily/ui";
import { FEATURES } from "./features";
import { FeatureGuide } from "./HowTo";
import { PracticeRun } from "./PracticeRun";
import { LESSON_NAME } from "./practice-steps";
import { fetchTraining, saveLesson, type TrainingProgress } from "./progress";

const ALL = Object.keys(LESSON_NAME);
const ROLE: Record<string, string> = { owner: "Owner", sales: "Sales", electrician: "Electrician", crew: "Crew" };

/** Training: practise with made-up customers, and how to use every page. Optional. */
export function TrainingPage() {
  const [p, setP] = useState<TrainingProgress | null | undefined>(undefined);
  const [tab, setTab] = useState<"practice" | "pages">("practice");
  const [failed, setFailed] = useState(false);
  useEffect(() => void fetchTraining().then(setP), []);
  const lessons = p?.lessons ?? ALL;

  function finished(lesson: string) {
    setP((x) => (x && !x.done.includes(lesson) ? { ...x, done: [...x.done, lesson] } : x));
    void saveLesson(lesson).then((ok) => setFailed(!ok));
  }

  return (
    <div className="min-h-screen bg-[#F4F6FA] px-4 py-5 pb-14 text-[#0F172A] sm:px-8">
      <div className="mx-auto flex max-w-[1240px] flex-col gap-4">
        <div>
          <h1 className="m-0 font-source-sans text-[32px] font-bold leading-tight">Training</h1>
          <p className="m-0 mt-1 max-w-[68ch] text-[15px] text-[#475569]">Practise the whole job, from first sign-in to getting paid. Everyone here is made up, and nothing you press is sent anywhere. It&apos;s optional.</p>
        </div>
        <div className="flex flex-wrap gap-2" role="group" aria-label="Training">
          {(["practice", "pages"] as const).map((t) => (
            <button key={t} type="button" aria-pressed={tab === t} onClick={() => setTab(t)} className={`min-h-11 rounded-[9px] border px-4 text-[14.5px] font-semibold ${tab === t ? "border-[#0B1A2E] bg-[#0B1A2E] text-white" : "border-[#CBD5E1] bg-white"}`}>{t === "practice" ? "Practice" : "How to use every page"}</button>
          ))}
        </div>
        {failed ? <p role="alert" className="m-0 rounded-[10px] bg-[#FEE2E2] px-4 py-3 text-[14px] text-[#7F1D1D]">Your progress didn&apos;t save. You can keep going, but this lesson may show as not done.</p> : null}
        {tab === "pages" ? <Pages /> : p === undefined ? <p className="m-0 text-[14px] text-[#5B6B80]">Loading…</p> : <PracticeRun lessons={lessons} done={p?.done ?? []} onLesson={finished} />}
        {tab === "practice" && p?.team && p.team.length > 1 ? (
          <Panel title="Your team's training">
            <ul className="m-0 list-none p-0" data-clarity-mask="true">
              {p.team.map((m) => (
                <li key={m.name + m.role} className="flex flex-wrap items-center gap-x-3 border-t border-[#EEF2F6] py-2.5 text-[14.5px]">
                  <span className="min-w-0 flex-1"><b>{m.name}</b> <span className="text-[#5B6B80]">{ROLE[m.role] ?? m.role}</span></span>
                  <span className={m.done === m.of ? "font-semibold text-[#166534]" : "text-[#475569]"}>{!m.joined ? "Hasn't joined yet" : m.done === m.of ? "Finished" : `${m.done} of ${m.of} lessons`}</span>
                </li>
              ))}
            </ul>
          </Panel>
        ) : null}
      </div>
    </div>
  );
}

function Pages() {
  const [q, setQ] = useState("");
  const [group, setGroup] = useState("");
  const groups = [...new Set(FEATURES.map((f) => f.group))];
  const shown = useMemo(() => {
    const t = q.trim().toLowerCase();
    return FEATURES.filter((f) => (!group || f.group === group) && (!t || [f.name, f.what, f.tip, ...f.steps].join(" ").toLowerCase().includes(t)));
  }, [q, group]);
  return (
    <div className="grid gap-3">
      <div className="grid gap-3 sm:grid-cols-[minmax(0,1fr)_240px]">
        <input id="training-search" type="search" className={field} placeholder="Search, such as quote or licence" aria-label="Search pages" value={q} onChange={(e) => setQ(e.target.value)} />
        <select id="training-group" className={field} aria-label="Menu group" value={group} onChange={(e) => setGroup(e.target.value)}>
          <option value="">Every group</option>
          {groups.map((g) => <option key={g}>{g}</option>)}
        </select>
      </div>
      <p className="m-0 text-[13.5px] text-[#5B6B80]">{shown.length} of {FEATURES.length} pages. Pro and Elite show the plan each page needs once EasyLink switches plan locks on.</p>
      {groups.filter((g) => shown.some((f) => f.group === g)).map((g) => (
        <section key={g} className="grid gap-2">
          <h2 className="m-0 mt-2 font-source-sans text-[19px] font-bold">{g}</h2>
          {shown.filter((f) => f.group === g).map((f) => (
            <details key={f.key} className="rounded-[12px] border border-[#E3E8EF] bg-white">
              <summary className="flex min-h-12 cursor-pointer flex-wrap items-center gap-x-3 px-4 py-2.5 text-[15px]">
                <b>{f.name}</b>
                {f.plan ? <span className="rounded-[6px] bg-[#EEF1F7] px-2 text-[13px] font-semibold text-[#39445A]">{f.plan === "pro" ? "Pro" : "Elite"}</span> : null}
              </summary>
              <div className="px-4 pb-4"><FeatureGuide f={f} /></div>
            </details>
          ))}
        </section>
      ))}
    </div>
  );
}
