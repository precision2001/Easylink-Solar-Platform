"use client";

import dynamic from "next/dynamic";
import Image from "next/image";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { CartButton } from "@/components/cart/CartButton";
import { CustomerAvatar } from "@/components/customer/CustomerAvatar";
import { useCustomerProjectJourney } from "@/components/customer/dashboard/useCustomerProjectJourney";
import { AskEasylinkBar } from "@/components/customer/portal/AskEasylinkBar";
import { PortalBeacons } from "@/components/customer/portal/PortalBeacons";
import { PortalIcon } from "@/components/customer/portal/PortalIcon";
import { DashboardNotificationBell } from "@/components/dashboard/DashboardNotificationBell";
import { useMenuTracking } from "@/components/navigation/menuPrefs";
import { usePortalLogout } from "@/hooks/usePortalLogout";
import { fetchWithCustomerSession } from "@/lib/customers/customer-fetch-client";
import { selectedDesignOption } from "@/lib/customers/dashboard-summary";
import { fetchDesignOptions, type DesignOptions } from "@/lib/customers/design-options";
import { fetchCustomerDesigns, type CustomerDesign } from "@/lib/customers/designs";
import { currentStep, daylight, homePlace, homeSteps, roofAt } from "@/lib/customers/portal-home";
import { CUSTOMER_MENU_HINTS } from "@/lib/menu-hints/customer";
import { fetchMyQuotes, type Quote } from "@/lib/quotes";
import { useAppSelector } from "@/lib/store/hooks";
import type { MapStatus } from "./AddressMap";
import { HomePanel } from "./HomePanel";
import { PortalHomeContext, type PortalHome } from "./PortalHomeContext";
import { PORTAL_PLACES, portalPageFor, type PortalPage, type PortalPlace } from "./portal-nav";
import { SunPath } from "./SunPath";
import type { HomeFlow, HomeView, HomeWorld } from "./home-world";
import "./portal-frame.css";
import "./portal-cards.css";

const AddressMap = dynamic(() => import("./AddressMap"), { ssr: false });

const V = "/3d/installation-types/v1";
const MODEL_PANELS = 48;
/** Shown being washed on Maintenance when the customer has no design yet. */
const CARE_PANELS = 28;
const SHOWROOM = ["Solar panel", "Hybrid inverter", "Home battery", "EV charger", "Heat pump hot water"];

const VIEWS: Partial<Record<PortalPage["key"], HomeView>> = {
  designs: "roof", maintenance: "clean", pricing: "money", payments: "money", products: "shop", works: "power",
  installer: "drive", book: "drive", review: "drive", energy: "power", connect: "power", vpp: "power", coach: "power",
  messages: "door", voice: "door", privacy: "door", profile: "door",
};
/** Pages about their own home open on their own address; the rest use the example home. */
const OWN_ADDRESS = new Set<PortalPage["key"]>(["dashboard", "designs", "ar", "project"]);
const DAY_PAGES = new Set<PortalPage["key"]>(["energy", "coach"]);

/** The signed-in portal's frame. The public page and sign in pass straight through. */
export function PortalFrame({ children }: { children: ReactNode }) {
  const at = portalPageFor(usePathname());
  return at ? <Frame {...at}>{children}</Frame> : <>{children}</>;
}

function Frame({ place, page, children }: { place: PortalPlace; page: PortalPage; children: ReactNode }) {
  const pathname = usePathname();
  const user = useAppSelector((s) => s.customerAuth.user);
  const { logout, pending } = usePortalLogout("customer");
  useMenuTracking("customer", place.label, pathname);

  /* ---------- the customer's records ---------- */
  const { journey, loading: journeyLoading } = useCustomerProjectJourney();
  const [options, setOptions] = useState<DesignOptions | null>(null);
  const [optionsLoading, setOptionsLoading] = useState(true);
  const [optionsError, setOptionsError] = useState<string | null>(null);
  const [designs, setDesigns] = useState<CustomerDesign[] | null>(null);
  const [quotes, setQuotes] = useState<Quote[] | null>(null);
  const [mapKey, setMapKey] = useState<string | null>(null);
  useEffect(() => {
    let live = true;
    fetchDesignOptions()
      .then((d) => live && setOptions(d))
      .catch((e: unknown) => live && setOptionsError(e instanceof Error ? e.message : "Could not load your designs"))
      .finally(() => live && setOptionsLoading(false));
    fetchCustomerDesigns({ limit: 20 }).then((d) => live && setDesigns(d), () => live && setDesigns([]));
    fetchMyQuotes().then((q) => live && setQuotes(q), () => live && setQuotes([]));
    fetchWithCustomerSession("/api/customers/home-map", { cache: "no-store" })
      .then((r) => (r.ok ? (r.json() as Promise<{ data?: { key?: string } }>) : null))
      .then((j) => live && setMapKey(j?.data?.key ?? ""), () => live && setMapKey(""));
    return () => {
      live = false;
    };
  }, []);

  const chosen = selectedDesignOption(options);
  const steps = useMemo(
    () => homeSteps(journey?.milestones, { design: Boolean(options?.hasCompletedDesignWizard), choice: Boolean(chosen) }),
    [journey, options, chosen],
  );
  const home = useMemo(() => homePlace(designs ?? [], user?.address), [designs, user?.address]);
  const [lines, setFlow] = useState<HomeFlow>({});
  const shared = useMemo<PortalHome>(
    () => ({ journey, journeyLoading, options, optionsLoading, optionsError, setOptions, quotes, steps, place: home, designs, setFlow }),
    [journey, journeyLoading, options, optionsLoading, optionsError, quotes, steps, home, designs],
  );

  /* ---------- what the 3D window shows ---------- */
  const isHome = page.key === "dashboard";
  const now = currentStep(steps);
  const [peek, setPeek] = useState<{ page: string; step: number } | null>(null);
  const step = peek && peek.page === page.key ? peek.step : null;
  const [hour, setHour] = useState(13);
  const [item, setItem] = useState(2);
  const [wants, setWants] = useState<"address" | "model" | null>(null);
  const [mapError, setMapError] = useState<string | null>(null);
  const [mapStatus, setMapStatus] = useState<MapStatus>("loading");
  const [replay, setReplay] = useState(0);

  const day = DAY_PAGES.has(page.key);
  const journeyPage = isHome || page.key === "project";
  const canMap = Boolean(mapKey && designs && (home.pin || home.address) && !mapError);
  const waiting = mapKey === null || designs === null;
  const ownPage = OWN_ADDRESS.has(page.key);
  const useMap = ownPage && canMap && wants !== "model";
  // Once opened the map stays loaded, so going back to it is instant and isn't billed again.
  const [mapOpened, setMapOpened] = useState(false);
  if (useMap && !mapOpened) setMapOpened(true);
  const roof = roofAt(steps, step ?? now);
  // Home and My design look ahead to the finished system; a step on the sun path shows the home at that step.
  const look = step === null && page.key !== "project" ? "installed" : roof;
  const light = day ? daylight(hour) : 1;
  const panelCount = Math.min(MODEL_PANELS, Math.max(0, Math.round(chosen?.panelCount ?? 0)));

  const care = page.key === "maintenance";
  const washed = useRef<HTMLElement>(null);

  const stage = useRef<HTMLDivElement>(null);
  const windowRef = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const world = useRef<HomeWorld | null>(null);
  const [model, setModel] = useState<"idle" | "loading" | "ready" | "off">("idle");
  const [inView, setInView] = useState(true);
  useEffect(() => {
    const el = stage.current;
    if (!el) return;
    const io = new IntersectionObserver(([e]) => setInView(e.isIntersecting));
    io.observe(el);
    return () => io.disconnect();
  }, []);
  const needModel = !useMap && !(ownPage && waiting && wants !== "model");

  useEffect(() => {
    if (!needModel || world.current || !canvas.current || !stage.current) return;
    let live = true;
    const c = canvas.current, root = stage.current;
    void import("./home-world")
      .then(({ createHomeWorld }) => {
        if (!live) return;
        setModel("loading");
        const w = createHomeWorld({
          canvas: c, root,
          area: () => {
            const el = windowRef.current;
            return el ? { x: el.offsetLeft, y: el.offsetTop, w: Math.max(80, el.offsetWidth), h: Math.max(80, el.offsetHeight) } : { x: 0, y: 0, w: 400, h: 300 };
          },
          onWash: (done, total) => {
            if (washed.current) washed.current.textContent = `${done} of ${total}`;
          },
          files: {
            model: `${V}/site_residential.json`, day: `${V}/residential_day.webp`, night: `${V}/residential_night.webp`, shared: `${V}/shared.json`, sky: `${V}/sky.jpg`,
            leaves: { oak: `${V}/leaf_oak.webp`, ash: `${V}/leaf_ash.webp`, aspen: `${V}/leaf_aspen.webp` },
          },
        });
        world.current = w;
        return w.ready.then(() => live && setModel("ready"));
      })
      .catch(() => {
        // No 3D in this browser, or a file didn't load: the still picture stays.
        world.current?.destroy();
        world.current = null;
        if (live) setModel("off");
      });
    return () => {
      live = false;
    };
  }, [needModel]);
  useEffect(
    () => () => {
      world.current?.destroy();
      world.current = null;
    },
    [],
  );
  useEffect(() => {
    const w = world.current;
    if (!w) return;
    w.set({
      view: VIEWS[page.key] ?? "home", care, panels: care ? panelCount || CARE_PANELS : look === "empty" ? 0 : panelCount, plan: look === "plan", light, item,
      flow: day ? { solar: light > 0.1, home: true, car: light > 0.6, grid: light > 0.6 ? 1 : 0 } : page.key === "connect" ? lines : {},
    });
  }, [model, needModel, page.key, look, panelCount, light, item, day, care, lines]);

  // Nothing is drawn while it can't be seen.
  useEffect(() => {
    world.current?.pause(!needModel || !inView);
  }, [model, needModel, inView]);

  const onFail = useCallback((reason: string) => setMapError(reason), []);

  // A new page starts at its heading, below the 3D window only when linked to a section.
  const tabs = useRef<HTMLElement>(null);
  useEffect(() => {
    tabs.current?.querySelector('[aria-current="page"]')?.scrollIntoView({ block: "nearest", inline: "nearest" });
  }, [pathname]);

  const caption = useMap
    ? mapStatus === "loading" ? "Finding your home…" : mapStatus === "ready" ? `${home.address ? `${home.address}. ` : ""}Drag to turn.` : home.address
    : page.key === "products" ? "Generic shapes, not exact brands. Drag to turn."
    : ownPage && waiting ? "Finding your home…"
    : care ? "Example home. Drag to turn."
    : "Example home";
  const still = !useMap && page.key !== "products" && (model !== "ready" || light < 0);

  return (
    <PortalHomeContext.Provider value={shared}>
      <PortalBeacons />
      <div className={`hp ${isHome ? "hp-home" : ""} ${care ? "hp-care" : ""} ${light < 0.5 ? "hp-dark" : ""}`}>
        <div className="hp-rays" aria-hidden="true" />
        <div className="hp-night" aria-hidden="true" style={{ opacity: 1 - light }} />

        <header className="hp-top">
          <Link href="/" className="hp-brand" aria-label="EasyLink Solar website">
            <Image src="/images/solarDesignLogo.png" alt="" width={34} height={34} />
            <span>EasyLink Solar</span>
          </Link>
          <div className="hp-ask"><AskEasylinkBar placeholder="Ask EasyLink AI" /></div>
          <div className="hp-tools">
            <CartButton tone="light" className="hp-round" />
            <DashboardNotificationBell mode="customer" bellButtonClassName="hp-round relative flex items-center justify-center" bellIconClassName="size-5" />
            <Link href="/customers/profile" aria-label="My account" className="hp-me"><CustomerAvatar firstName={user?.firstName} lastName={user?.lastName} size="md" /></Link>
            <button type="button" className="hp-out" onClick={() => void logout()} disabled={pending}>
              <PortalIcon name="logout" size={18} />
              <span>{pending ? "Signing out…" : "Sign out"}</span>
            </button>
          </div>
        </header>

        <section className="hp-stage" ref={stage} aria-label="Your home in 3D">
          {journeyPage ? (
            <SunPath
              key="journey" label="Your project steps" stops={steps.map((s) => s.label)} value={step ?? now} max={steps.length - 1} reached={now}
              onChange={(v) => setPeek({ page: page.key, step: v })} />
          ) : day ? (
            <SunPath key="day" label="Time of day" stops={["12 am", "3 am", "6 am", "9 am", "12 pm", "3 pm", "6 pm", "9 pm", "12 am"]} value={hour} max={24} step={0.5} moon={light < 0.2} onChange={setHour} />
          ) : null}

          <div className="hp-window" ref={windowRef} />
          <canvas ref={canvas} className="hp-canvas" style={{ opacity: needModel && model === "ready" ? 1 : 0, pointerEvents: needModel ? "auto" : "none" }} aria-hidden="true" />
          {still ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img className="hp-still" src={`${V}/still_residential_day.webp`} alt="Example home with solar panels" style={{ opacity: useMap ? 0 : 1 }} />
          ) : null}
          {care && model === "ready" ? (
            <p className="hp-wash" aria-hidden="true"><i /> Panels washed <b ref={washed}>0</b></p>
          ) : null}
          {mapOpened && canMap ? (
            <div className="hp-map" data-shown={useMap} aria-label={home.address ? `3D view of ${home.address}` : "3D view of your address"}>
              <AddressMap apiKey={mapKey ?? ""} place={home} roof={look} shown={useMap} replay={replay} onStatus={setMapStatus} onFail={onFail} />
              {mapStatus === "loading" ? <div className="hp-map-wait" role="status">Flying to your home…</div> : null}
            </div>
          ) : null}

          <div className="hp-bar">
            {ownPage && (canMap || wants) && !mapError ? (
              <div className="hp-seg" role="group" aria-label="3D view">
                <button type="button" aria-pressed={useMap} onClick={() => setWants("address")}>My address</button>
                <button type="button" aria-pressed={!useMap} onClick={() => setWants("model")}>Example home</button>
              </div>
            ) : null}
            {useMap && mapStatus === "ready" ? <button type="button" className="hp-chip" onClick={() => setReplay((r) => r + 1)}>Fly in again</button> : null}
            {page.key === "products" ? (
              <div className="hp-seg" role="group" aria-label="Showroom">
                {SHOWROOM.map((n, i) => <button key={n} type="button" aria-pressed={i === item} onClick={() => setItem(i)}>{n}</button>)}
              </div>
            ) : null}
            {ownPage && !waiting && !canMap && !mapError ? (
              <Link href={home.address ? "/designs" : "/customers/profile"} className="hp-chip">{home.address ? "Find my roof" : "Add my address to see my own home"}</Link>
            ) : null}
            <span className="hp-cap">{mapError && ownPage ? "Example home. Your 3D address view isn't available right now." : caption}</span>
          </div>

          {isHome ? <HomePanel step={step} onToday={() => setPeek(null)} onPeek={(v) => setPeek({ page: page.key, step: v })} /> : null}
        </section>

        <div className="hp-sheet">
          {place.pages.length > 1 ? (
            <nav className="hp-tabs" aria-label={`${place.label} pages`} ref={tabs}>
              {place.pages.map((p) => (
                <Link key={p.key} href={p.href} prefetch={false} aria-current={p.key === page.key ? "page" : undefined} data-hint={p.key === "review" || p.key === "connect" ? undefined : CUSTOMER_MENU_HINTS[p.key]}>
                  {p.label}
                  {p.soon ? <em>Soon</em> : null}
                </Link>
              ))}
            </nav>
          ) : null}
          {children}
          <details className="hp-credits">
            <summary>3D credits</summary>
            Your address: imagery by Google. Example home car: “Car Concept” by Eric Chadwick, © 2024 Darmstadt Graphics Group GmbH, from the Khronos glTF Sample Assets,{" "}
            <a href="https://creativecommons.org/licenses/by/4.0/">CC BY 4.0</a>, simplified and repainted. Materials and sky: Poly Haven, CC0. Trees: EZ-Tree by Daniel Greenheck, MIT. 3D: three.js, MIT.
          </details>
        </div>

        <nav className="hp-dock" aria-label="Main menu">
          {PORTAL_PLACES.map((p) => (
            <Link key={p.label} href={p.pages[0].href} prefetch={false} aria-current={p === place ? "true" : undefined}>
              <PortalIcon name={p.icon} size={21} />
              <span className="hp-long">{p.label}</span>
              <span className="hp-short">{p.short ?? p.label}</span>
            </Link>
          ))}
        </nav>
      </div>
    </PortalHomeContext.Provider>
  );
}
