"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { askEasylinkAi } from "@/components/ai-chat/EasylinkAiChatbot";
import { PortalIcon } from "@/components/customer/portal/PortalIcon";
import { ButtonLink, EmptyNote, Skeleton } from "@/components/customer/portal/PortalParts";
import { batteryText, currentTitle, formatOptionPrice, hasBattery, type DesignOptionCard, type DesignOptions } from "@/lib/customers/design-options";
import { savingsFor } from "@/lib/power-bills/portalSavings";
import "./design-choices.css";

const ART = "/images/portal/systems";
/** The example roof holds 48 panels. */
const ROOF = 48;
const POINT = [-45, 45, -135, 135];
const num = (n: number) => new Intl.NumberFormat("en-AU").format(n);
const priceOf = (o: DesignOptionCard) => (o.priceAfterStc && o.priceAfterStc > 0 ? o.priceAfterStc : o.price);

/**
 * The customer's systems as a 2 x 2 board: four homes around one sun. Each roof
 * carries that system's own number of panels, homes with a battery are shown lit
 * at night, and the sun in the middle holds (and points to) the chosen one. On
 * phones the board is a picker and the tapped system opens underneath.
 */
export function DesignChoices({
  options,
  loading,
  savingKey,
  onChoose,
}: {
  options: DesignOptions | null;
  loading: boolean;
  savingKey: string | null;
  onChoose: (key: string) => void;
}) {
  const list = (options?.options ?? []).map((o) => ({ ...o, title: currentTitle(o.title, o.kw) }));
  const locked = options?.locked ?? false;
  const isOn = (o: DesignOptionCard) => o.selected || o.key === options?.selectedKey;
  const picked = list.findIndex(isOn);
  const pick = picked >= 0 ? list[picked] : null;
  const [peek, setPeek] = useState<string | null>(null);
  const open = list.find((o) => o.key === peek) ?? pick ?? list[0];
  const four = list.length === 4;

  // The sun sits where the top and bottom homes meet, whatever the text above it measures.
  const board = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = board.current;
    const first = el?.querySelector<HTMLElement>(".sys-tile");
    if (!el || !first) return;
    const place = () => el.style.setProperty("--mid", `${first.offsetTop + first.offsetHeight + 6}px`);
    const ro = new ResizeObserver(place);
    ro.observe(first);
    return () => ro.disconnect();
  }, [list.length]);

  const most = { price: Math.max(1, ...list.map(priceOf)), save: Math.max(1, ...list.map(savingsFor)) };
  const info = (o: DesignOptionCard, heading = true) => {
    const on = isOn(o);
    const busy = savingKey === o.key;
    const price = priceOf(o);
    const save = savingsFor(o);
    const Name = heading ? "h3" : "h4";
    return (
      <div className="sys-info">
        <div className="sys-head">
          <div>
            <Name className="sys-name">{o.title}</Name>
            <p>{o.summary}</p>
          </div>
          {o.kw > 0 ? <span className="sys-kw">{o.kw.toFixed(1)} <small>kW</small></span> : null}
        </div>
        <dl className="sys-facts">
          <div><dt>Panels</dt><dd>{o.panelCount > 0 ? o.panelCount : "—"}</dd></div>
          <div><dt>Battery</dt><dd>{batteryText(o)}</dd></div>
          <div><dt>Makes in a year</dt><dd>{o.annualOutputKwh > 0 ? `${num(o.annualOutputKwh)} kWh` : "—"}</dd></div>
        </dl>
        <div className="sys-money">
          <div className="save"><span>Saves a year</span><i style={{ "--v": `${(save / most.save) * 100}%` } as React.CSSProperties} /><b>{save > 0 ? formatOptionPrice(save) : "—"}</b></div>
          <div><span>{o.priceAfterStc ? "After STCs" : "Price"}</span><i style={{ "--v": `${(price / most.price) * 100}%` } as React.CSSProperties} /><b>{price > 0 ? formatOptionPrice(price) : "—"}</b></div>
        </div>
        <div className="sys-acts">
          {locked && !on ? null : (
            <button type="button" className="sys-pick" disabled={on || busy || locked} onClick={() => onChoose(o.key)}>
              {on ? <PortalIcon name={locked ? "lock" : "check"} size={17} /> : null}
              {busy ? "Saving…" : on ? (locked ? "Approved" : "Your system") : `Choose ${o.isCustom ? "my design" : o.title}`}
            </button>
          )}
          {o.isCustom && o.editable && !locked ? <Link href="/designs" className="sys-link">Edit in builder</Link> : null}
          <button
            type="button" className="sys-link"
            onClick={() => askEasylinkAi(`Why is the ${o.title} option sized at ${o.kw.toFixed(1)} kW${o.batteryKwh ? ` with a ${o.batteryKwh} kWh battery` : ""}? Is it right for my home?`)}
          >
            <PortalIcon name="spark" size={15} /> Why this size?
          </button>
        </div>
      </div>
    );
  };
  const sky = (o: DesignOptionCard) => (hasBattery(o) ? "night" : ["dawn", "noon", "dawn", "gold"][list.indexOf(o) % 4]);

  return (
    <section id="designs" aria-labelledby="designs-title" className="flex scroll-mt-24 flex-col gap-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div className="flex flex-col gap-1">
          <h2 id="designs-title" className="m-0 font-source-sans text-[26px] font-extrabold text-[#0F172A]">
            Systems sized for your home
          </h2>
          <p className="m-0 max-w-[680px] text-[15px] leading-[1.5] text-[#475569]">
            {locked
              ? "Your system is approved. Talk to us if you'd like to change it."
              : "Each follows the same rules: network limits, inverter sizing, rebates and approved products. Choose one; you can switch any time before it's approved."}
          </p>
        </div>
        <ButtonLink href="/designs" variant="quiet" icon="design">
          Design a new system
        </ButtonLink>
      </div>

      {loading ? (
        <div className="grid grid-cols-2 gap-3">
          {[0, 1, 2, 3].map((i) => (
            <Skeleton key={i} className="h-[200px] lg:h-[460px]" />
          ))}
        </div>
      ) : list.length === 0 ? (
        <EmptyNote icon="design" title="No designs yet">
          <Link href="/designs" className="font-semibold text-[#1D4ED8]">
            Design your system
          </Link>{" "}
          in about five minutes. It appears here straight away.
        </EmptyNote>
      ) : (
        <>
          <div className="sys-board" data-four={four} ref={board}>
            {list.map((o) => (
              <article key={o.key} className="sys-tile" data-on={isOn(o)} data-open={o === open} data-sky={sky(o)}>
                {info(o)}
                <div className="sys-scene">
                  <SystemHome panels={o.panelCount} night={hasBattery(o)} />
                  {o.panelCount > ROOF ? <p className="sys-note">Example roof: {ROOF} of your {o.panelCount} panels shown</p> : null}
                </div>
                {isOn(o) ? <span className="sys-tick" aria-hidden="true"><PortalIcon name="check" size={15} /></span> : null}
                <button type="button" className="sys-peek" aria-pressed={o === open} aria-label={`See ${o.title}`} onClick={() => setPeek(o.key)} />
              </article>
            ))}
            {four ? (
              <div className="sys-sun" aria-hidden="true">
                {pick ? <div className="sys-point" style={{ transform: `rotate(${POINT[picked]}deg)` }} /> : null}
                <span>{pick ? "Your system" : "Choose"}</span>
                <b>{pick ? `${pick.kw.toFixed(1)} kW` : "one"}</b>
              </div>
            ) : null}
          </div>
          {open ? <div className="sys-detail sys-tile" data-sky={sky(open)}>{info(open, false)}</div> : null}
        </>
      )}
    </section>
  );
}

/** The example home with this many panels, laid on the roof a few at a time when it scrolls into view. */
function SystemHome({ panels, night }: { panels: number; night: boolean }) {
  const want = Math.max(0, Math.min(ROOF, Math.round(panels)));
  const box = useRef<HTMLSpanElement>(null);
  const [n, setN] = useState(0);
  useEffect(() => {
    const el = box.current;
    if (!el) return;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const io = new IntersectionObserver(([e]) => {
      if (!e.isIntersecting) return;
      io.disconnect();
      const step = Math.max(2, Math.ceil(want / 6));
      const lay = (k: number) => {
        setN(k);
        if (k < want) timer = setTimeout(() => lay(Math.min(want, k + step)), 190);
      };
      if (still) setN(want);
      else timer = setTimeout(() => lay(Math.min(want, step)), 350);
    }, { threshold: 0.35 });
    io.observe(el);
    return () => {
      io.disconnect();
      clearTimeout(timer);
    };
  }, [want]);
  const kind = night ? "night" : "day";
  return (
    <div className="sys-home">
      <span ref={box} role="img" aria-label={`Example home with ${want} panels${night ? ", running on its battery at night" : ""}`}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={`${ART}/home-${kind}.webp`} alt="" loading="lazy" decoding="async" />
        {/* eslint-disable-next-line @next/next/no-img-element */}
        {n > 0 ? <img src={`${ART}/${kind}-${n}.webp`} alt="" decoding="async" /> : null}
      </span>
    </div>
  );
}
