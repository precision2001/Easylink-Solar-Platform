"use client";

import { useEffect, useRef, useState } from "react";
import type { DesignsPropertyType } from "@/utils/constant";
import type { InstallationWorld } from "../world/installation-world";

const BASE = "/3d/installation-types/v1";
const FILES = {
  shared: `${BASE}/shared.json`,
  sky: `${BASE}/sky.jpg`,
  leaves: { oak: `${BASE}/leaf_oak.webp`, ash: `${BASE}/leaf_ash.webp`, aspen: `${BASE}/leaf_aspen.webp` },
  // Same order as DESIGNS_PROPERTY_TYPES.
  sites: ["residential", "extension", "battery", "commercial", "apartments", "farm"].map((name) => ({
    model: `${BASE}/site_${name}.json`,
    day: `${BASE}/${name}_day.webp`,
    night: `${BASE}/${name}_night.webp`,
  })),
};

type DesignsPropertyWorldProps = {
  types: DesignsPropertyType[];
  selectedId: DesignsPropertyType["id"];
  onSelect: (id: DesignsPropertyType["id"]) => void;
  /** 3D can't run here (no WebGL, or a file didn't load): show the picture cards instead. */
  onUnavailable: () => void;
  /** Hands the running scene to the step, so Next can fly in to the chosen site. */
  onWorld: (world: InstallationWorld | null) => void;
};

/**
 * The type picker as a 3D scene behind the whole wizard screen. The canvas fills
 * the wizard's <section>; the names are real buttons that follow their sites.
 */
export function DesignsPropertyWorld({ types, selectedId, onSelect, onUnavailable, onWorld }: DesignsPropertyWorldProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const stageRef = useRef<HTMLDivElement>(null);
  const labelRefs = useRef<(HTMLButtonElement | null)[]>([]);
  const worldRef = useRef<InstallationWorld | null>(null);
  const [loaded, setLoaded] = useState(0);
  const selectedIndex = Math.max(0, types.findIndex((type) => type.id === selectedId));

  // The scene is made once; it calls the newest handlers through this ref.
  const latest = useRef({ types, selectedIndex, onSelect, onUnavailable, onWorld });
  useEffect(() => {
    latest.current = { types, selectedIndex, onSelect, onUnavailable, onWorld };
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
          onPick: (index) => latest.current.onSelect(latest.current.types[index].id),
          onProgress: setLoaded,
          onError: giveUp,
        });
        worldRef.current = world;
        latest.current.onWorld(world);
      })
      .catch(giveUp);

    canvas.addEventListener("webglcontextlost", giveUp);
    return () => {
      cancelled = true;
      canvas.removeEventListener("webglcontextlost", giveUp);
      latest.current.onWorld(null);
      worldRef.current?.destroy();
      worldRef.current = null;
    };
  }, []);

  useEffect(() => {
    worldRef.current?.select(selectedIndex);
  }, [selectedIndex]);

  return (
    <>
      <canvas ref={canvasRef} aria-hidden className="absolute inset-0 z-[1] block h-full w-full bg-[radial-gradient(110%_80%_at_50%_45%,#0a1d45,#020714_72%)]" />
      <div ref={stageRef} className="pointer-events-none relative mb-3 min-h-0 w-full flex-1">
        {loaded < 100 ? (
          <p role="status" className="absolute left-1/2 top-1/2 z-10 -translate-x-1/2 -translate-y-1/2 whitespace-nowrap rounded-full bg-[#030c22]/90 px-5 py-2.5 font-source-sans text-[16px] font-semibold text-white">
            Loading 3D sites {loaded}%
          </p>
        ) : null}
      </div>
      <div role="group" aria-label="Installation type">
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
              className={`absolute left-1/2 top-1/2 z-10 min-h-11 w-max max-w-[150px] -translate-x-1/2 rounded-full px-2.5 py-1.5 text-center font-source-sans text-[15px] font-bold leading-[1.1] transition-colors duration-300 focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-[#7fe3ff] md:max-w-[170px] md:text-[18px] lg:max-w-none lg:px-4 lg:text-[20px] ${
                selected ? "bg-design-next text-[#14181f]" : "bg-[#030c22]/80 text-white"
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
