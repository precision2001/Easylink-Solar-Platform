"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import "./australia-coverage.css";

/* Hub and installer positions measured on /images/installer/aus-map.webp (1286 x 1205). */
const MH: [string, number, number][] = [
  ["Darwin", 539, 169], ["Cairns", 932, 324], ["Noosa", 1073, 492], ["Brisbane", 1101, 548],
  ["Gold Coast", 1091, 595], ["Tweed Heads", 1080, 649], ["Byron Bay", 1114, 703], ["Newcastle", 1063, 780],
  ["Sydney", 1041, 831], ["Wollongong", 1033, 883], ["Melbourne", 963, 934], ["Geelong", 916, 941],
  ["Adelaide", 763, 857], ["Perth", 145, 770],
];
const MI: [number, number][] = [[605, 170], [514, 277], [895, 326], [970, 450], [1040, 712], [161, 794], [817, 886], [989, 924], [881, 931]];
const TOUR = ["Perth", "Adelaide", "Geelong", "Melbourne", "Wollongong", "Sydney", "Newcastle", "Byron Bay", "Tweed Heads", "Gold Coast", "Brisbane", "Noosa", "Cairns", "Darwin"]
  .map((n) => MH.find((h) => h[0] === n)!);

const near = (p: [number, number]) =>
  MH.reduce((b, h) => (Math.hypot(h[1] - p[0], h[2] - p[1]) < Math.hypot(b[1] - p[0], b[2] - p[1]) ? h : b));

const LOOP = (() => {
  let d = `M${TOUR[0][1]} ${TOUR[0][2]}`;
  for (let i = 1; i <= TOUR.length; i++) {
    const a = TOUR[i - 1], b = TOUR[i % TOUR.length];
    const mx = (a[1] + b[1]) / 2, my = (a[2] + b[2]) / 2, dx = b[1] - a[1], dy = b[2] - a[2], k = 0.18;
    d += ` Q${(mx - dy * k).toFixed(0)} ${(my + dx * k).toFixed(0)} ${b[1]} ${b[2]}`;
  }
  return d;
})();

type Props = {
  id?: string;
  title: ReactNode;
  lead: ReactNode;
};

export function AustraliaCoverage({ id = "coverage", title, lead }: Props) {
  const boxRef = useRef<HTMLDivElement>(null);
  const [inView, setInView] = useState(false);
  const [count, setCount] = useState(0);
  const [sel, setSel] = useState(-1);
  const uid = id.replace(/[^a-z0-9]/gi, "");

  useEffect(() => {
    const el = boxRef.current;
    if (!el) return;
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    let raf = 0;
    const io = new IntersectionObserver(
      (es) => {
        if (!es.some((e) => e.isIntersecting)) return;
        setInView(true);
        io.disconnect();
        if (reduce) { setCount(14); return; }
        const t0 = performance.now();
        const step = (n: number) => {
          const k = Math.min(1, (n - t0) / 1400);
          setCount(Math.round(14 * (1 - Math.pow(1 - k, 3))));
          if (k < 1) raf = requestAnimationFrame(step);
        };
        raf = requestAnimationFrame(step);
      },
      { threshold: 0.25 },
    );
    io.observe(el);
    return () => { io.disconnect(); cancelAnimationFrame(raf); };
  }, []);

  return (
    <section className="elcov" id={id} aria-labelledby={`${uid}-t`}>
      <div className="elcov-wrap">
        <div>
          <h2 id={`${uid}-t`}>{title}</h2>
          <p className="elcov-lead">{lead}</p>
          <div className="elcov-stats">
            <div><b>{inView ? count : 0}</b>Solar site hubs</div>
            <div><b>6</b>States and territories with hubs</div>
            <div><b>All</b>Regions installed</div>
          </div>
          <div className="elcov-hubs" role="group" aria-label="Highlight a hub on the map">
            {MH.map((h, i) => (
              <button
                key={h[0]}
                type="button"
                aria-pressed={sel === i}
                className={sel === i ? "on" : undefined}
                onClick={() => setSel(sel === i ? -1 : i)}
              >
                {h[0]}
              </button>
            ))}
          </div>
        </div>
        <div ref={boxRef} className={`elcov-map${inView ? " in" : ""}`}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/images/installer/aus-map.webp" alt="Map of Australia showing EasyLink solar site hubs and installer locations" />
          <div className="shine" aria-hidden="true" />
          <svg viewBox="0 0 1286 1205" aria-hidden="true">
            <defs>
              <radialGradient id={`${uid}-cm`}>
                <stop offset="0" stopColor="#fff" />
                <stop offset=".35" stopColor="#FFE866" />
                <stop offset="1" stopColor="#F68A0A" stopOpacity="0" />
              </radialGradient>
              <linearGradient id={`${uid}-ln`} x1="0" x2="1">
                <stop offset="0" stopColor="#F68A0A" />
                <stop offset="1" stopColor="#05afd1" />
              </linearGradient>
            </defs>
            <path id={`${uid}-tour`} d={LOOP} fill="none" stroke={`url(#${uid}-ln)`} strokeWidth="5" strokeLinecap="round" className="net" opacity=".75" />
            {MI.map((p, i) => {
              const h = near(p);
              return (
                <g key={i}>
                  <path d={`M${p[0]} ${p[1]} L${h[1]} ${h[2]}`} stroke="#05afd1" strokeWidth="3.5" className="net" opacity=".9" />
                  <circle className="inst" cx={p[0]} cy={p[1]} r="12" fill="#05afd1" opacity=".55" />
                </g>
              );
            })}
            {MH.map((h, i) => (
              <g key={h[0]}>
                <circle className="hubp" cx={h[1]} cy={h[2]} r="14" fill="none" stroke="#ff3c3c" strokeWidth="5" style={{ animationDelay: `${(i * 0.19).toFixed(2)}s` }} />
                <circle cx={h[1]} cy={h[2]} r="34" fill="none" stroke="#F68A0A" strokeWidth="6" opacity={sel === i ? 1 : 0} />
              </g>
            ))}
            {[0, 1, 2].map((k) => (
              <circle key={k} r={k ? 11 : 16} fill={`url(#${uid}-cm)`}>
                <animateMotion dur={`${16 + k * 3}s`} begin={`${k * -5.5}s`} repeatCount="indefinite" rotate="auto">
                  <mpath href={`#${uid}-tour`} />
                </animateMotion>
              </circle>
            ))}
          </svg>
        </div>
      </div>
    </section>
  );
}
