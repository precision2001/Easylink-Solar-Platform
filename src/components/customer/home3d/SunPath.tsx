"use client";

import { useEffect, useRef, useState } from "react";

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
  const EDGE = 0.1;
  const rx = (w / 2 - (small ? 30 : 74)) / Math.cos(Math.PI * EDGE);
  const base = small ? 44 : h - 12;
  const ry = small ? 26 : Math.max(30, h - 48);
  const point = (f: number) => {
    const a = Math.PI * (1 - EDGE - f * (1 - 2 * EDGE));
    return { x: w / 2 + Math.cos(a) * rx, y: base - Math.sin(a) * ry, lean: Math.cos(a) };
  };
  const last = Math.max(1, stops.length - 1);
  const crowded = stops.length > 9 || small;
  const near = max > 0 ? Math.round((value / max) * last) : 0;
  const at = point(max > 0 ? value / max : 0);

  function pick(clientX: number) {
    const r = box.current?.getBoundingClientRect();
    if (!r || rx <= 0) return;
    const c = Math.max(-1, Math.min(1, (clientX - r.left - w / 2) / rx));
    const f = Math.max(0, Math.min(1, (1 - Math.acos(c) / Math.PI - EDGE) / (1 - 2 * EDGE)));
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
              return (
                <g key={i} data-on={i === near} data-done={reached !== undefined && i < reached}>
                  {i === near && Math.abs(p.x - at.x) < 26 ? null : <circle cx={p.x} cy={p.y} r={small ? 4 : 6} />}
                  {shows(i) ? <text x={Math.max(crowded ? 70 : 34, Math.min(w - (crowded ? 70 : 34), p.x + (small ? 0 : p.lean * 14)))} y={small ? base + 22 : p.y + 42}>{t}</text> : null}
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
