"use client";

import { useEffect, useRef, useState } from "react";
import { useJsApiLoader } from "@react-google-maps/api";
import { GOOGLE_MAPS_LIBRARIES, GOOGLE_MAPS_LOADER_ID } from "@/utils/googleMaps";
import type { HomePlace, RoofLook } from "@/lib/customers/portal-home";

/**
 * The customer's own address in Google's photorealistic 3D: the camera flies
 * in from above the suburb, circles the house, and their panel layout lands on
 * the roof one panel at a time. Calls onFail (once) when Google can't show it,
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
  const [arrived, setArrived] = useState(false);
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
      return;
    }
    cb.current.onStatus("flying");
    if (replay > 0) Object.assign(m, { center: { ...at, altitude: 0 }, range: 1500, tilt: 30, heading: 335 });
    let circling = false;
    const next = () => {
      if (circling) return;
      circling = true;
      cb.current.onStatus("ready");
      try {
        m.flyCameraAround?.({ camera: end, durationMillis: 80_000, repeatCount: 1 });
      } catch {
        /* no slow circle in this version of Maps; the close view stays */
      }
    };
    const stop = () => m.stopCameraAnimation?.();
    m.addEventListener("gmp-animationend", next);
    m.addEventListener("pointerdown", stop);
    m.flyCameraTo({ endCamera: end, durationMillis: 7000 });
    return () => {
      m.removeEventListener("gmp-animationend", next);
      m.removeEventListener("pointerdown", stop);
      stop();
    };
  }, [arrived, replay]);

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

  return <div ref={box} className="hp-map-box" />;
}

async function lookUp(address: string): Promise<LatLng | null> {
  if (!address) return null;
  const { results } = await new google.maps.Geocoder().geocode({ address, componentRestrictions: { country: "AU" } });
  const hit = results.find((r) => !r.partial_match && r.geometry.location_type !== "APPROXIMATE");
  return hit ? hit.geometry.location.toJSON() : null;
}
