"use client";

import { useEffect, useRef, useState } from "react";
import { useJsApiLoader } from "@react-google-maps/api";
import { GOOGLE_MAPS_LIBRARIES, GOOGLE_MAPS_LOADER_ID } from "@/utils/googleMaps";
import type { HomePlace, RoofLook } from "@/lib/customers/portal-home";

/**
 * The customer's own address in Google's photorealistic 3D: the camera flies
 * in from above the suburb, circles the house, and their panel layout lands on
 * the roof one panel at a time. Once it has landed, dragging turns the home all
 * the way round, like the example home. Calls onFail (once) when Google can't show it,
 * so the portal can use the example home instead.
 */

type LatLng = { lat: number; lng: number };
type Camera = { center: LatLng & { altitude: number }; range: number; tilt: number; heading: number };
type Map3D = HTMLElement & {
  flyCameraTo?: (o: { endCamera: Camera; durationMillis: number }) => void;
  flyCameraAround?: (o: { camera: Camera; durationMillis: number; repeatCount?: number }) => void;
  stopCameraAnimation?: () => void;
};
type Ctor<T> = new (options: Record<string, unknown>) => T;
type Maps3D = { Map3DElement?: Ctor<Map3D>; Polygon3DElement?: Ctor<HTMLElement> };

/** Degrees turned per pixel dragged: the same feel as the example home. */
const TURN = 0.35;
const KEY_TURN = 15;
const NEAR = 50;
const FAR = 320;
/** The fly in lasts 7 s; if Maps never says it has landed, hand over anyway. */
const FLY_MS = 7000;
const wrap = (deg: number) => ((deg % 360) + 360) % 360;

/** Long enough for a slow phone connection, short enough not to leave a blank window. */
const GIVE_UP_MS = 20_000;
const CLOSE = { range: 95, tilt: 58, heading: 20 };

export type MapStatus = "loading" | "flying" | "ready";

export default function AddressMap({
  apiKey,
  place,
  roof,
  shown,
  replay,
  onStatus,
  onFail,
}: {
  apiKey: string;
  place: HomePlace;
  roof: RoofLook;
  shown: boolean;
  /** Change it to fly in again. */
  replay: number;
  onStatus: (s: MapStatus) => void;
  onFail: (reason: string) => void;
}) {
  const { isLoaded, loadError } = useJsApiLoader({ id: GOOGLE_MAPS_LOADER_ID, googleMapsApiKey: apiKey, libraries: GOOGLE_MAPS_LIBRARIES });
  const box = useRef<HTMLDivElement>(null);
  const map = useRef<Map3D | null>(null);
  const lib = useRef<Maps3D | null>(null);
  const home = useRef<LatLng | null>(null);
  const failed = useRef(false);
  const turner = useRef<HTMLDivElement>(null);
  const [arrived, setArrived] = useState(false);
  const [landed, setLanded] = useState(false);
  const cb = useRef({ onStatus, onFail });
  useEffect(() => {
    cb.current = { onStatus, onFail };
  });

  const fail = useRef((reason: string) => {
    if (failed.current) return;
    failed.current = true;
    cb.current.onFail(reason);
  });

  useEffect(() => {
    if (loadError) fail.current("Google Maps did not load");
  }, [loadError]);

  // Build the map once; it stays for the whole visit, so moving between pages doesn't load (or bill) it again.
  const pinKey = place.pin ? `${place.pin.lat},${place.pin.lng}` : place.address ?? "";
  useEffect(() => {
    const el = box.current;
    if (!isLoaded || !el || !pinKey) return;
    let live = true;
    failed.current = false;
    const timer = setTimeout(() => fail.current("The 3D view took too long"), GIVE_UP_MS);
    void (async () => {
      try {
        const at = place.pin ?? (await lookUp(place.address ?? ""));
        if (!live) return;
        if (!at) return fail.current("The address was not found");
        const maps3d = (await google.maps.importLibrary("maps3d")) as unknown as Maps3D;
        if (!live) return;
        if (!maps3d.Map3DElement) return fail.current("3D maps are not available");
        const m = new maps3d.Map3DElement({
          center: { ...at, altitude: 0 }, range: 1500, tilt: 30, heading: 335, mode: "SATELLITE", defaultUIHidden: true, gestureHandling: "COOPERATIVE",
        });
        m.style.cssText = "display:block;width:100%;height:100%";
        m.addEventListener("gmp-error", () => fail.current("Google could not show the 3D view"));
        const steady = (e: Event) => {
          if (!(e as Event & { isSteady?: boolean }).isSteady) return;
          m.removeEventListener("gmp-steadychange", steady);
          clearTimeout(timer);
          lib.current = maps3d;
          map.current = m;
          home.current = at;
          if (live && !failed.current) setArrived(true);
        };
        m.addEventListener("gmp-steadychange", steady);
        el.replaceChildren(m);
      } catch {
        if (live) fail.current("Google could not show the 3D view");
      }
    })();
    return () => {
      live = false;
      clearTimeout(timer);
      map.current?.stopCameraAnimation?.();
      map.current = null;
      setArrived(false);
      el.replaceChildren();
    };
    // The place is read once per address; new panels are handled below.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isLoaded, pinKey]);

  // Fly in, then circle slowly until the customer takes over.
  useEffect(() => {
    const m = map.current;
    const at = home.current;
    if (!arrived || !m || !at) return;
    const end: Camera = { center: { ...at, altitude: 3 }, ...CLOSE };
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches || !m.flyCameraTo) {
      Object.assign(m, end);
      cb.current.onStatus("ready");
      setLanded(true);
      return () => setLanded(false);
    }
    cb.current.onStatus("flying");
    if (replay > 0) Object.assign(m, { center: { ...at, altitude: 0 }, range: 1500, tilt: 30, heading: 335 });
    let circling = false;
    const next = () => {
      if (circling) return;
      circling = true;
      clearTimeout(late);
      cb.current.onStatus("ready");
      setLanded(true);
      try {
        m.flyCameraAround?.({ camera: end, durationMillis: 80_000, repeatCount: 1 });
      } catch {
        /* no slow circle in this version of Maps; the close view stays */
      }
    };
    m.addEventListener("gmp-animationend", next);
    const late = setTimeout(next, FLY_MS + 2500);
    m.flyCameraTo({ endCamera: end, durationMillis: FLY_MS });
    return () => {
      m.removeEventListener("gmp-animationend", next);
      clearTimeout(late);
      circling = true;
      m.stopCameraAnimation?.();
      setLanded(false);
    };
  }, [arrived, replay]);

  // Landed: drag (or arrow keys) to turn the home all the way round; pinch or Ctrl + scroll to zoom.
  // The camera stays centred on the house, and an up or down swipe on a phone still scrolls the page.
  useEffect(() => {
    const m = map.current as (Map3D & Camera) | null;
    const at = home.current;
    const el = turner.current;
    if (!landed || !m || !at || !el) return;
    const calm = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const fingers = new Map<number, { x: number; y: number }>();
    let mine = false, raf = 0, heading = CLOSE.heading, range = CLOSE.range, toHeading = heading, toRange = range;
    const take = () => {
      if (mine) return;
      mine = true;
      // Carry on from wherever the slow circle has got to.
      const seen = wrap(Number(m.heading ?? CLOSE.heading));
      m.stopCameraAnimation?.();
      heading = toHeading = seen;
      Object.assign(m, { center: { ...at, altitude: 3 }, tilt: CLOSE.tilt, range, heading: seen });
    };
    const draw = () => {
      raf = 0;
      const k = calm ? 1 : 0.16;
      heading += (toHeading - heading) * k;
      range += (toRange - range) * k;
      const done = Math.abs(toHeading - heading) < 0.05 && Math.abs(toRange - range) < 0.05;
      if (done) [heading, range] = [toHeading, toRange];
      m.heading = wrap(heading);
      m.range = range;
      el.setAttribute("aria-valuenow", String(Math.round(wrap(heading)) % 360));
      if (!done) raf = requestAnimationFrame(draw);
    };
    const go = (turn: number, zoom = 1) => {
      take();
      toHeading += turn;
      toRange = Math.max(NEAR, Math.min(FAR, toRange * zoom));
      raf ||= requestAnimationFrame(draw);
    };
    const gap = () => {
      const [a, b] = [...fingers.values()];
      return Math.max(1, Math.hypot(a.x - b.x, a.y - b.y));
    };
    const down = (e: PointerEvent) => {
      if (e.button) return;
      take();
      fingers.set(e.pointerId, { x: e.clientX, y: e.clientY });
      try {
        el.setPointerCapture(e.pointerId);
      } catch {
        /* the pointer has already gone */
      }
    };
    const move = (e: PointerEvent) => {
      const was = fingers.get(e.pointerId);
      if (!was) return;
      const before = fingers.size === 2 ? gap() : 0;
      fingers.set(e.pointerId, { x: e.clientX, y: e.clientY });
      if (before) go(0, before / gap());
      else if (fingers.size === 1) go((e.clientX - was.x) * TURN);
    };
    const up = (e: PointerEvent) => void fingers.delete(e.pointerId);
    const wheel = (e: WheelEvent) => {
      if (!e.ctrlKey && !e.metaKey) return;
      e.preventDefault();
      go(0, Math.exp(Math.max(-60, Math.min(60, e.deltaY)) * 0.004));
    };
    const key = (e: KeyboardEvent) => {
      const turn = { ArrowLeft: -KEY_TURN, ArrowRight: KEY_TURN }[e.key];
      if (!turn) return;
      e.preventDefault();
      go(turn);
    };
    el.addEventListener("pointerdown", down);
    el.addEventListener("pointermove", move);
    el.addEventListener("pointerup", up);
    el.addEventListener("pointercancel", up);
    el.addEventListener("lostpointercapture", up);
    el.addEventListener("wheel", wheel, { passive: false });
    el.addEventListener("keydown", key);
    return () => {
      cancelAnimationFrame(raf);
      el.removeEventListener("pointerdown", down);
      el.removeEventListener("pointermove", move);
      el.removeEventListener("pointerup", up);
      el.removeEventListener("pointercancel", up);
      el.removeEventListener("lostpointercapture", up);
      el.removeEventListener("wheel", wheel);
      el.removeEventListener("keydown", key);
    };
  }, [landed]);

  useEffect(() => {
    if (!shown) map.current?.stopCameraAnimation?.();
  }, [shown]);

  // Their own panels, laid on the roof one after another.
  useEffect(() => {
    const m = map.current;
    const Polygon = lib.current?.Polygon3DElement;
    if (!arrived || !m || !Polygon || roof === "empty" || !place.panels.length) return;
    const real = roof === "installed";
    const added: HTMLElement[] = [];
    let i = 0;
    const step = window.matchMedia("(prefers-reduced-motion: reduce)").matches ? 0 : 70;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const lay = () => {
      if (i >= place.panels.length) return;
      try {
        const path = place.panels[i++].map((c) => ({ ...c, altitude: 0.4 }));
        const p = new Polygon({
          altitudeMode: "RELATIVE_TO_MESH", drawsOccludedSegments: false,
          fillColor: real ? "rgba(9,16,38,0.94)" : "rgba(29,99,237,0.5)", strokeColor: real ? "#c9ced8" : "#ffffff", strokeWidth: real ? 1 : 2,
        });
        // `path` replaced `outerCoordinates`; set whichever this version of Maps knows.
        const target = p as HTMLElement & { path?: unknown; outerCoordinates?: unknown };
        if ("path" in target) target.path = path;
        else target.outerCoordinates = path;
        m.append(p);
        added.push(p);
      } catch {
        return; // The home still shows; only the panel drawing is missing.
      }
      if (step) timer = setTimeout(lay, step);
      else lay();
    };
    timer = setTimeout(lay, step ? 4500 : 0);
    return () => {
      clearTimeout(timer);
      added.forEach((p) => p.remove());
    };
  }, [arrived, roof, place.panels, replay]);

  return (
    <>
      <div ref={box} className="hp-map-box" />
      {/* Sits over the map, clear of Google's logo and links along the bottom edge. */}
      <div
        ref={turner} className="hp-turn" data-on={landed} role="slider" tabIndex={landed ? 0 : -1} aria-label="Turn your home" aria-disabled={!landed}
        aria-valuemin={0} aria-valuemax={359} aria-valuenow={CLOSE.heading} />
    </>
  );
}

async function lookUp(address: string): Promise<LatLng | null> {
  if (!address) return null;
  const { results } = await new google.maps.Geocoder().geocode({ address, componentRestrictions: { country: "AU" } });
  const hit = results.find((r) => !r.partial_match && r.geometry.location_type !== "APPROXIMATE");
  return hit ? hit.geometry.location.toJSON() : null;
}
