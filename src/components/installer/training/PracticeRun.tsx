"use client";

import { useMemo, useRef, useState } from "react";
import { primary, secondary } from "@/components/installer/daily/ui";
import { LESSON_NAME, STEPS, type PracticeState, type Screen } from "./practice-steps";
import css from "./practice.module.css";

/**
 * The practice portal. One step at a time: what to do, why, and a screen to do
 * it on. Finishing a lesson's last step marks that lesson done.
 */
export function PracticeRun({ lessons, done, onLesson }: { lessons: string[]; done: string[]; onLesson: (lesson: string) => void }) {
  const steps = useMemo(() => STEPS.filter((s) => lessons.includes(s.m)), [lessons]);
  // Start at the first lesson not done yet, or at the finish.
  const first = () => {
    const n = steps.findIndex((s) => !done.includes(s.m));
    return n < 0 ? steps.length : n;
  };
  const [i, setI] = useState(first);
  const [state, setState] = useState<PracticeState>({});
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const screen = useRef<HTMLDivElement>(null);
  const coach = useRef<HTMLDivElement>(null);
  const step = steps[i];
  // One object per screen: a new one each render would redraw it and wipe what was typed.
  const html = useMemo(() => ({ __html: step ? step.v(state) : "" }), [step, state]);

  const boxes = () => [...(screen.current?.querySelectorAll<HTMLInputElement>("input[type=checkbox]") ?? [])];
  const el = (id: string) => screen.current?.querySelector<HTMLInputElement>(`#${id}`);
  const read: Screen = { val: (id) => (el(id)?.value ?? "").trim(), on: (id) => !!el(id)?.checked, all: () => boxes().every((b) => b.checked) };

  function go(n: number) {
    setMsg(null);
    setI(n);
    coach.current?.scrollIntoView({ block: "nearest" });
  }

  function press(a: string) {
    if (!step) return;
    const next = structuredClone(state);
    if (step.act?.(a, next)) return void (setState(next), setMsg(null));
    if (a === "no") return setMsg({ ok: false, text: step.no ?? "Not that one." });
    const wrong = step.c?.(read, state);
    if (wrong) return setMsg({ ok: false, text: wrong });
    if (steps[i + 1]?.m !== step.m) onLesson(step.m);
    go(i + 1);
  }

  function show() {
    if (!step) return;
    if (step.auto) {
      const next = structuredClone(state);
      step.auto(next);
      setState(next);
    }
    // After React has redrawn the screen.
    setTimeout(() => {
      for (const [id, v] of Object.entries(step.fill ?? {})) {
        const x = el(id);
        if (!x) continue;
        if (typeof v === "boolean") x.checked = v;
        else x.value = v;
        x.dispatchEvent(new Event("input", { bubbles: true }));
      }
      if (step.tickAll) for (const b of boxes()) b.checked = true;
      const ok = screen.current?.querySelector<HTMLElement>("[data-a=ok]");
      ok?.setAttribute("data-hl", "");
      ok?.scrollIntoView({ block: "center" });
      setMsg({ ok: true, text: "Filled in for you. Press the highlighted button." });
    }, 0);
  }

  return (
    <div className="grid grid-cols-[minmax(0,1fr)] items-start gap-4 lg:grid-cols-[230px_minmax(0,1fr)]">
      <nav aria-label="Lessons" className="min-w-0">
        <ol className="m-0 flex list-none gap-1 overflow-x-auto p-0 lg:grid">
          {lessons.map((l) => {
            const at = steps.findIndex((s) => s.m === l);
            return (
              <li key={l} className="shrink-0">
                <button type="button" aria-current={step?.m === l ? "step" : undefined} onClick={() => go(at)} className={`flex min-h-11 w-full items-center justify-between gap-3 rounded-[9px] px-3 text-left text-[15px] font-semibold ${step?.m === l ? "bg-[#0B1A2E] text-white" : "text-[#0F172A] hover:bg-[#E9EDF3]"}`}>
                  {LESSON_NAME[l]}
                  {done.includes(l) ? <span className={step?.m === l ? "text-[#FFD23F]" : "text-[#166534]"}>Done</span> : null}
                </button>
              </li>
            );
          })}
        </ol>
      </nav>
      {!step ? (
        <section ref={coach} className="rounded-[14px] border-2 border-[#F68A0A] bg-white p-5">
          <h2 className="m-0 font-source-sans text-[24px] font-bold">You have finished your training</h2>
          <p className="m-0 mt-1.5 text-[15px] text-[#475569]">Press “How to use this page” at the top of any page when you need a reminder.</p>
          <button type="button" className={`${secondary} mt-4`} onClick={() => (setState({}), go(0))}>Practise again</button>
        </section>
      ) : (
        <div className="grid min-w-0 grid-cols-[minmax(0,1fr)] gap-4">
          <section ref={coach} aria-live="polite" className="scroll-mt-20 rounded-[14px] border-2 border-[#F68A0A] bg-white p-4 sm:px-5">
            <p className="m-0 text-[14px] text-[#475569]">{LESSON_NAME[step.m]}, step {i + 1} of {steps.length}</p>
            <p className="m-0 my-1.5 text-[20px] font-bold leading-[1.25]">{step.d}</p>
            <p className="m-0 text-[15.5px] leading-[1.5]">{step.y}</p>
            {msg ? <p role={msg.ok ? "status" : "alert"} className={`m-0 mt-3 rounded-[9px] px-3 py-2.5 text-[15px] font-semibold ${msg.ok ? "bg-[#DCFCE7] text-[#14532D]" : "bg-[#FEE2E2] text-[#7F1D1D]"}`}>{msg.text}</p> : null}
            <div className="mt-3 flex flex-wrap gap-2">
              <button type="button" className={primary} onClick={show}>Show me</button>
              <button type="button" className={secondary} disabled={!i} onClick={() => go(i - 1)}>Back</button>
            </div>
          </section>
          <section aria-label="Practice screen" className="overflow-hidden rounded-[14px] border border-[#B8C3D4] shadow-[0_10px_30px_rgba(11,26,46,.12)]">
            <div className="flex flex-wrap justify-between gap-x-4 gap-y-1 bg-[#0B1A2E] px-4 py-2.5 text-[14.5px] font-semibold text-white"><span>{step.at}</span><span className="text-[#FFD23F]">Practice, as {step.w}</span></div>
            <div
              key={i}
              ref={screen}
              className={css.screen}
              onClick={(e) => {
                const a = (e.target as HTMLElement).closest<HTMLElement>("[data-a]")?.dataset.a;
                if (a) press(a);
              }}
              onInput={(e) => {
                const t = e.target as HTMLInputElement;
                const tot = screen.current?.querySelector("#tot");
                if (t.id === "dc" && tot) tot.textContent = `$${Math.round(15200 * (1 - (Number(t.value) || 0) / 100)).toLocaleString("en-AU")}`;
              }}
              // Markup written in practice-steps.ts; nothing a person types is put into it.
              dangerouslySetInnerHTML={html}
            />
          </section>
        </div>
      )}
    </div>
  );
}
