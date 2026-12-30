"use client";

import { useEffect, useRef, useState } from "react";
import { DESIGNS_PROPERTY_TYPES, type DesignsPropertyType } from "@/utils/constant";
import type { InstallationWorld } from "../world/installation-world";

const BASE = "/3d/installation-types/v1";
/** File names, in the order of DESIGNS_PROPERTY_TYPES. */
const SITES = ["residential", "extension", "battery", "commercial", "apartments", "farm"];
const FILES = {
  shared: `${BASE}/shared.json`,
  sky: `${BASE}/sky.jpg`,
  leaves: { oak: `${BASE}/leaf_oak.webp`, ash: `${BASE}/leaf_ash.webp`, aspen: `${BASE}/leaf_aspen.webp` },
  sites: SITES.map((name) => ({
    model: `${BASE}/site_${name}.json`,
    day: `${BASE}/${name}_day.webp`,
    night: `${BASE}/${name}_night.webp`,
  })),
};

/** A picture of a site, for the steps without the 3D scene. */
export function siteStill(id: DesignsPropertyType["id"], time: "day" | "night" = "day") {
  const index = Math.max(0, DESIGNS_PROPERTY_TYPES.findIndex((type) => type.id === id));
  return `${BASE}/still_${SITES[index]}_${time}.webp`;
}

/** "tour": flies from site to site behind the welcome. "pick": all six, to choose. "focus": the chosen one beside the form. */
export type DesignsWorldMode = "tour" | "pick" | "focus";

const TOUR_SECONDS = 6;

function sideFor(mode: DesignsWorldMode) {
  if (mode === "pick") return { x: 0, y: 0 };
  if (window.innerWidth < 1024) return { x: 0, y: mode === "tour" ? 0.24 : -0.33 };
  return mode === "tour" ? { x: 0.2, y: 0.02 } : { x: -0.2, y: 0 };
}

type DesignsWorldStageProps = {
  mode: DesignsWorldMode;
  selectedId: DesignsPropertyType["id"];
  onSelect: (id: DesignsPropertyType["id"]) => void;
  /** 3D can't run here (no WebGL, or a file didn't load): the steps show pictures instead. */
  onUnavailable: () => void;
};

/**
 * The 3D scene behind the wizard's first steps. It stays mounted across them, so
 * the camera flies from one step to the next. The canvas fills the wizard's
 * <section>; the names are real buttons that follow their sites.
 */
export function DesignsWorldStage({ mode, selectedId, onSelect, onUnavailable }: DesignsWorldStageProps) {
  const types = DESIGNS_PROPERTY_TYPES;
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const stageRef = useRef<HTMLDivElement>(null);
  const labelRefs = useRef<(HTMLButtonElement | null)[]>([]);
  const worldRef = useRef<InstallationWorld | null>(null);
  const [loaded, setLoaded] = useState(0);
  const selectedIndex = Math.max(0, types.findIndex((type) => type.id === selectedId));

  // The scene is made once; it calls the newest handlers through this ref.
  const latest = useRef({ mode, selectedIndex, onSelect, onUnavailable });
  useEffect(() => {
    latest.current = { mode, selectedIndex, onSelect, onUnavailable };
  });

  useEffect(() => {
    let cancelled = false;
    const canvas = canvasRef.current;
    const stage = stageRef.current;
    const root = canvas?.closest("section");
    const labels = labelRefs.current.filter((label): label is HTMLButtonElement => label !== null);
    if (!canvas || !stage || !root) return;

    const giveUp = () => {
      if (!cancelled) latest.current.onUnavailable();
    };
    import("../world/installation-world")
      .then(({ createInstallationWorld }) => {
        if (cancelled) return;
        const world = createInstallationWorld({
          canvas,
          root,
          stage,
          labels,
          files: FILES,
          start: latest.current.selectedIndex,
          onPick: (index) => latest.current.onSelect(types[index].id),
          onProgress: setLoaded,
          onError: giveUp,
        });
        if (latest.current.mode !== "pick") world.jump(sideFor(latest.current.mode));
        worldRef.current = world;
      })
      .catch(giveUp);

    canvas.addEventListener("webglcontextlost", giveUp);
    return () => {
      cancelled = true;
      canvas.removeEventListener("webglcontextlost", giveUp);
      worldRef.current?.destroy();
      worldRef.current = null;
    };
  }, [types]);

  useEffect(() => {
    worldRef.current?.select(selectedIndex);
  }, [selectedIndex, mode]);

  useEffect(() => {
    const place = () => worldRef.current?.dive(mode !== "pick", sideFor(mode));
    place();
    window.addEventListener("resize", place);
    return () => window.removeEventListener("resize", place);
  }, [mode]);

  useEffect(() => {
    if (mode !== "tour" || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    let index = latest.current.selectedIndex;
    const timer = setInterval(() => {
      index = (index + 1) % types.length;
      worldRef.current?.select(index);
    }, TOUR_SECONDS * 1000);
    return () => clearInterval(timer);
  }, [mode, types]);

  return (
    <>
      <canvas ref={canvasRef} aria-hidden className="absolute inset-0 z-[1] block h-full w-full" />
      {/* Keeps the welcome's words readable over the flight. */}
      <div aria-hidden className={`pointer-events-none absolute inset-0 z-[2] transition-opacity duration-1000 motion-reduce:transition-none max-lg:bg-[linear-gradient(rgba(255,210,20,0.95)_38%,rgba(255,200,10,0)_70%)] lg:bg-[linear-gradient(90deg,rgba(255,203,8,0.95)_24%,rgba(255,196,5,0)_52%)] ${mode === "tour" ? "opacity-100" : "opacity-0"}`} />
      <div ref={stageRef} className="pointer-events-none absolute inset-x-0 bottom-[166px] top-[158px] sm:bottom-[182px] lg:top-[104px]" />
      {loaded < 100 ? (
        <p role="status" className={`absolute z-10 whitespace-nowrap rounded-full bg-[#030c22]/90 px-5 py-2.5 font-source-sans text-[16px] font-semibold text-white ${mode === "pick" ? "left-1/2 top-1/2 -translate-x-1/2" : "bottom-[150px] right-6"}`}>
          Loading 3D sites {loaded}%
        </p>
      ) : null}
      <div role="group" aria-label="Installation type" hidden={mode !== "pick"}>
        {types.map((type, index) => {
          const selected = type.id === selectedId;
          return (
            <button
              key={type.id}
              ref={(element) => {
                labelRefs.current[index] = element;
              }}
              type="button"
              aria-pressed={selected}
              onClick={() => onSelect(type.id)}
              onPointerEnter={() => worldRef.current?.hover(index)}
              onPointerLeave={() => worldRef.current?.hover(-1)}
              onFocus={() => worldRef.current?.hover(index)}
              onBlur={() => worldRef.current?.hover(-1)}
              className={`absolute left-1/2 top-1/2 z-10 min-h-11 w-max max-w-[150px] -translate-x-1/2 rounded-full px-2.5 py-1.5 text-center font-source-sans text-[15px] font-bold leading-[1.1] transition-colors duration-300 focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-[#7fe3ff] max-sm:[@media(max-height:740px)]:max-w-[104px] max-sm:[@media(max-height:740px)]:px-2 max-sm:[@media(max-height:740px)]:py-1 max-sm:[@media(max-height:740px)]:text-[13px] md:max-w-[170px] md:text-[18px] lg:max-w-none lg:px-4 lg:text-[20px] ${
                selected ? "bg-[#0b1736] text-design-next" : "bg-white/95 text-[#0b1736]"
              }`}
            >
              {type.label}
            </button>
          );
        })}
      </div>
    </>
  );
}
