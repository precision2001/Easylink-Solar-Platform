"use client";

import { useEffect, useRef, useState } from "react";

/** A two-word step sits on two lines, e.g. "Network / approval"; times of day stay on one. */
const lines = (t: string) => (/^\d/.test(t) ? [t] : t.split(" "));

/** The sun's path over the home: drag it through the project's steps, or through a day. */
export function SunPath({
  label, stops, value, max, step = 1, reached, moon = false, onChange,
}: {
  label: string;
  stops: string[];
  value: number;
  max: number;
  step?: number;
  /** Steps up to here are done (project path only). */
  reached?: number;
  moon?: boolean;
  onChange: (value: number) => void;
}) {
  const box = useRef<HTMLDivElement>(null);
  const [size, setSize] = useState({ w: 0, h: 0 });
  useEffect(() => {
    const el = box.current;
    if (!el) return;
    const measure = () => setSize({ w: el.clientWidth, h: el.clientHeight });
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const { w, h } = size;
  const small = w < 620 || h < 90;
  const reach = Math.max(0, w / 2 - (small ? 30 : 46));
  const base = small ? 42 : h - 32;
  const ry = small ? 22 : Math.max(20, h - 62);
  const point = (f: number) => {
    // Evenly spaced stops, so the labels have equal room.
    const c = 2 * f - 1;
    return { x: w / 2 + c * reach, y: base - (1 - c * c) * ry };
  };
  const last = Math.max(1, stops.length - 1);
  const crowded = stops.length > 9 || small;
  const near = max > 0 ? Math.round((value / max) * last) : 0;
  const at = point(max > 0 ? value / max : 0);

  function pick(clientX: number) {
    const r = box.current?.getBoundingClientRect();
    if (!r || reach <= 0) return;
    const f = Math.max(0, Math.min(1, ((clientX - r.left - w / 2) / reach + 1) / 2));
    const v = Math.round((f * max) / step) * step;
    if (v !== value) onChange(v);
  }
  const shows = (i: number) => (crowded ? i === near : true);
  const line = Array.from({ length: 49 }, (_, i) => point(i / 48)).map((p) => `${p.x.toFixed(1)} ${p.y.toFixed(1)}`).join("L");
  const say = max === last ? stops[near] : clock(value);

  return (
    <div
      ref={box}
      className="hp-sun"
      onPointerDown={(e) => {
        e.currentTarget.setPointerCapture(e.pointerId);
        pick(e.clientX);
      }}
      onPointerMove={(e) => {
        if (e.currentTarget.hasPointerCapture(e.pointerId)) pick(e.clientX);
      }}
    >
      {w > 0 ? (
        <>
          <svg aria-hidden="true">
            <path d={`M${line}`} />
            {stops.map((t, i) => {
              const p = point(i / last);
              const words = crowded ? [t] : lines(t);
              const x = crowded ? Math.max(70, Math.min(w - 70, p.x)) : p.x;
              return (
                <g key={i} data-on={i === near} data-done={reached !== undefined && i < reached}>
                  {i === near && Math.abs(p.x - at.x) < 26 ? null : <circle cx={p.x} cy={p.y} r={small ? 4 : 6} />}
                  {shows(i) ? <text y={small ? base + 22 : p.y + (i === near ? 42 : 26)}>{words.map((l, k) => <tspan key={k} x={x} dy={k ? 16 : 0}>{l}</tspan>)}</text> : null}
                </g>
              );
            })}
          </svg>
          <input type="range" min={0} max={max} step={step} value={value} aria-label={label} aria-valuetext={say} onChange={(e) => onChange(Number(e.target.value))} />
          <i className={moon ? "hp-orb hp-moon" : "hp-orb"} style={{ transform: `translate(${at.x}px, ${at.y}px)` }} />
        </>
      ) : null}
    </div>
  );
}

function clock(h: number): string {
  const m = Math.round(h * 60) % 1440;
  const x = Math.floor(m / 60);
  return `${x % 12 || 12}:${String(m % 60).padStart(2, "0")} ${x < 12 ? "am" : "pm"}`;
}
