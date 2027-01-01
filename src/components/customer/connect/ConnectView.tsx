"use client";

import Link from "next/link";
import { useEffect, useId, useRef, useState, type FormEvent, type ReactNode } from "react";
import { usePortalHome } from "@/components/customer/home3d/PortalHomeContext";
import { PortalPageHeader } from "@/components/customer/portal/CustomerPortalShell";
import { PortalIcon } from "@/components/customer/portal/PortalIcon";
import {
  KEEP_BACK, knownMaker, MAKERS, sendConnectRequest, validateConnect,
  type ConnectErrors, type ConnectForm, type PlugKey,
} from "@/lib/customers/connect-request";
import { pickPrimaryDesign } from "@/lib/customers/customer-design-view";
import { productLabel, productsByCategory } from "@/lib/designs/product-specs";
import { useAppSelector } from "@/lib/store/hooks";
import "@/components/customer/solar-maintenance/drone-agreement.css";
import "./connect.css";

const SLOTS: PlugKey[] = ["inverter", "battery", "vpp"];
const EMPTY: ConnectForm = {
  plugged: { inverter: false, battery: false, vpp: false }, inverterMaker: "", inverterModel: "", batteryMaker: "", batteryModel: "", keepBack: 30,
  watchAlerts: true, shareReadings: false, firstName: "", lastName: "", phone: "", email: "", address: "",
};
const OFF = { solar: false, home: false, car: false, grid: 0 };

/** One signup for monitoring and the VPP: plug in what you have, say what may be shared, send it to EasyLink. */
export function ConnectView() {
  const user = useAppSelector((s) => s.customerAuth.user);
  const { designs, place, setFlow } = usePortalHome();
  const id = useId();
  const [form, setForm] = useState<ConnectForm>(EMPTY);
  const [typed, setTyped] = useState<Partial<Record<keyof ConnectForm, true>>>({});
  const [errors, setErrors] = useState<ConnectErrors>({});
  const [sending, setSending] = useState(false);
  const [sendError, setSendError] = useState<string | null>(null);
  const [sent, setSent] = useState(false);

  // What's already on file fills in until they change it.
  const design = pickPrimaryDesign(designs ?? []);
  const item = (kind: "inverter" | "battery") => (design ? productsByCategory(design.products, kind)[0] : undefined);
  const text = (kind: "inverter" | "battery") => [item(kind)?.product?.brand, item(kind)?.product?.name].filter(Boolean).join(" ");
  const known: Partial<ConnectForm> = {
    inverterMaker: knownMaker("inverter", text("inverter")), inverterModel: productLabel(item("inverter")) ?? "",
    batteryMaker: knownMaker("battery", text("battery")), batteryModel: productLabel(item("battery")) ?? "",
    firstName: user?.firstName ?? "", lastName: user?.lastName ?? "", phone: user?.phone ?? "", email: user?.email ?? "", address: user?.address ?? place.address ?? "",
  };
  const f = { ...form, ...Object.fromEntries(Object.entries(known).filter(([k]) => !typed[k as keyof ConnectForm])) } as ConnectForm;
  const on = f.plugged;
  const count = SLOTS.filter((k) => on[k]).length;

  function set<K extends keyof ConnectForm>(key: K, value: ConnectForm[K]) {
    setForm((was) => ({ ...was, [key]: value }));
    setTyped((was) => ({ ...was, [key]: true }));
    if (key in errors) setErrors((was) => ({ ...was, [key]: undefined }));
  }
  function plug(key: PlugKey) {
    const next = { ...on, [key]: !on[key] };
    if (key === "vpp" && next.vpp) next.battery = true; // a VPP works through a battery
    if (key === "battery" && !next.battery) next.vpp = false;
    set("plugged", next);
  }

  // The same lines light up around the 3D home.
  useEffect(() => {
    setFlow({ solar: on.inverter, home: on.battery, car: false, grid: on.vpp ? 1 : 0 });
  }, [on.inverter, on.battery, on.vpp, setFlow]);
  useEffect(() => () => setFlow(OFF), [setFlow]);

  /* ---------- cables from each slot to the sun ---------- */
  const board = useRef<HTMLDivElement>(null);
  const wires = useRef<SVGSVGElement>(null);
  const [cable, setCable] = useState<string[]>([]);
  useEffect(() => {
    const el = board.current, svg = wires.current;
    if (!el || !svg) return;
    const draw = () => {
      const base = svg.getBoundingClientRect(), sun = el.querySelector(".cx-sun")!.getBoundingClientRect();
      const phone = base.width < 60;
      setCable([...el.querySelectorAll(".cx-head")].map((h) => {
        const r = h.getBoundingClientRect(), y = r.top + Math.min(52, r.height / 2) - base.top;
        if (phone) return `M${base.width + 2} ${y} H26 Q17 ${y} 17 ${y - 12} V${sun.bottom - base.top + 6}`;
        const tx = sun.left - base.left + 8, ty = sun.top + sun.height / 2 - base.top;
        return `M-2 ${y} C ${base.width * 0.6} ${y}, ${base.width * 0.35} ${ty}, ${tx} ${ty}`;
      }));
    };
    draw();
    const ro = new ResizeObserver(draw);
    ro.observe(el);
    el.querySelectorAll(".cx-slot").forEach((s) => ro.observe(s));
    return () => ro.disconnect();
  }, [sent]);

  async function send(e: FormEvent) {
    e.preventDefault();
    if (sending) return;
    const found = validateConnect(f);
    setErrors(found);
    const first = Object.keys(found)[0];
    if (first) {
      document.getElementById(`${id}-${first}`)?.focus();
      return;
    }
    setSending(true);
    setSendError(null);
    try {
      await sendConnectRequest(f);
      setSent(true);
      window.scrollTo({ top: 0, behavior: "smooth" });
    } catch (err) {
      setSendError(err instanceof Error ? err.message : "We couldn't send your request. Please try again.");
    } finally {
      setSending(false);
    }
  }

  const err = (key: keyof ConnectErrors) => (errors[key] ? <span id={`${id}-${key}-err`} className="da-err">{errors[key]}</span> : null);
  const input = (key: "firstName" | "lastName" | "phone" | "email" | "inverterModel" | "batteryModel", label: string, extra: Record<string, string> = {}) => (
    <label className="da-field">
      {label}
      <input id={`${id}-${key}`} value={f[key]} onChange={(e) => set(key, e.target.value)} aria-invalid={key in errors && errors[key as keyof ConnectErrors] ? true : undefined} {...extra} />
      {key in errors ? err(key as keyof ConnectErrors) : null}
    </label>
  );
  const makers = (kind: "inverter" | "battery") => {
    const key = `${kind}Maker` as const;
    return (
      <fieldset className="m-0 border-0 p-0" id={`${id}-${key}`} tabIndex={-1}>
        <legend className="da-legend">Who made it?</legend>
        <div className="da-chips">
          {MAKERS[kind].map((m) => (
            <label key={m} className="da-chip"><input type="radio" name={`${id}-${key}`} checked={f[key] === m} onChange={() => set(key, m)} />{m}</label>
          ))}
        </div>
        {err(key)}
      </fieldset>
    );
  };
  const more: Record<PlugKey, ReactNode> = {
    inverter: <>{makers("inverter")}{input("inverterModel", "Model, if you know it", { placeholder: "It's on the label on the side" })}</>,
    battery: <>{makers("battery")}{input("batteryModel", "Model, if you know it", { placeholder: "It's on the label on the side" })}</>,
    vpp: (
      <fieldset className="m-0 border-0 p-0">
        <legend className="da-legend">How much should always stay in the battery for your home?</legend>
        <div className="da-chips">
          {KEEP_BACK.map((n) => <label key={n} className="da-chip"><input type="radio" name={`${id}-keep`} checked={f.keepBack === n} onChange={() => set("keepBack", n)} />At least {n}%</label>)}
        </div>
        <p className="m-0 mt-3 text-[15px] leading-[1.5] text-[#475569]">This isn&apos;t joining a VPP, and nobody controls your battery. When it opens, you&apos;ll get the offer and its own agreement to read first.</p>
      </fieldset>
    ),
  };
  const slot: Record<PlugKey, [string, string, ReactNode]> = {
    inverter: ["Inverter", "See what your roof is making", <path key="i" d="M5 3h14v17H5zM8 7h8M8 14c1.3-3 2.7-3 4 0s2.7 3 4 0" />],
    battery: ["Battery", "See how full it is, and when it fills", <path key="b" d="M7 5h10v16H7zM10 5V3h4v2M7 10h10M7 15.5h10" />],
    vpp: ["Virtual power plant (VPP)", "Get credits when your battery helps the grid. Tell us now and we'll contact you when it opens", <path key="v" d="M12 9.5a2.5 2.5 0 1 0 0 5 2.5 2.5 0 0 0 0-5ZM5 3.5a2 2 0 1 0 0 4 2 2 0 0 0 0-4ZM19 3.5a2 2 0 1 0 0 4 2 2 0 0 0 0-4ZM5 16.5a2 2 0 1 0 0 4 2 2 0 0 0 0-4ZM19 16.5a2 2 0 1 0 0 4 2 2 0 0 0 0-4ZM6.5 7l3.5 3.200M17.5 7 14 10.200M6.5 17l3.5-3.200M17.5 17 14 13.800" />],
  };
  const see: [boolean, string, string][] = [
    [on.inverter, "Your solar through the day", "What your panels make today against what they should make."],
    [on.battery, "Battery level and history", "How full it is, and how much of your evening it covers."],
    [(on.inverter || on.battery) && f.watchAlerts, "A heads-up when something stops", "We tell you if output drops or a device goes offline."],
    [on.vpp, "VPP events and credits, coming soon", "When your battery helped the grid, and what you were credited."],
  ];

  return (
    <main className="flex flex-col">
      <PortalPageHeader title="Connect and monitor" intro="Plug in what you have. EasyLink sets up the link with the maker, then your own figures replace the samples on My energy." />
      {sent ? (
        <section className="da-sent" role="status">
          <h2>EasyLink has your connection request</h2>
          <p>Thanks{f.firstName ? `, ${f.firstName.trim()}` : ""}. We&apos;ll check that your {SLOTS.filter((k) => on[k] && k !== "vpp").join(" and ") || "system"} can be linked and contact you on {f.phone.trim()}.{on.vpp ? " We'll also tell you when the VPP opens. You haven't joined anything." : ""}</p>
          <div className="flex flex-wrap gap-3">
            <button type="button" className="da-go" onClick={() => { setSent(false); set("shareReadings", false); }}>Change my request</button>
            <Link href="/customers/energy" className="da-go">See My energy with sample figures</Link>
          </div>
        </section>
      ) : (
        <form className="flex flex-col gap-5" onSubmit={(e) => void send(e)} noValidate>
          <div className="cx" ref={board}>
            <div className="cx-slots">
              {SLOTS.map((k, i) => (
                <div key={k} className="cx-slot" data-on={on[k]}>
                  <button type="button" id={i === 0 ? `${id}-plugged` : undefined} className="cx-head" aria-pressed={on[k]} onClick={() => plug(k)}>
                    <i><svg viewBox="0 0 24 24" width="34" height="34" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{slot[k][2]}</svg></i>
                    <span><b>{slot[k][0]}{k === "vpp" ? <em className="cx-soon">Coming soon</em> : null}</b><small>{slot[k][1]}</small></span>
                    <span className="cx-plug">{k === "vpp" ? (on[k] ? "Remove me" : "Keep me posted") : on[k] ? "Unplug" : "Plug in"}</span>
                  </button>
                  {on[k] ? <div className="cx-more">{more[k]}</div> : null}
                </div>
              ))}
            </div>
            <div className="cx-wires-box">
              <svg className="cx-wires" ref={wires} aria-hidden="true">
                {cable.map((d, i) => <g key={i}><path className="w" data-on={on[SLOTS[i]]} d={d} /><path className="p" data-on={on[SLOTS[i]]} d={d} /></g>)}
              </svg>
            </div>
            <div className="cx-hub" style={{ "--n": count } as React.CSSProperties}>
              <div className="cx-sun"><b>{count}<small className="text-[.55em]"> of 3</small></b><span>plugged in</span></div>
              <p>{count ? "Ready to ask EasyLink for the link." : "Plug in your inverter to start."}</p>
            </div>
          </div>
          {errors.plugged ? <p role="alert" className="da-err m-0">{errors.plugged}</p> : null}

          <div className="cx-screen">
            <section className="cx-see" aria-labelledby={`${id}-see`}>
              <h2 id={`${id}-see`}>What you&apos;ll be able to see</h2>
              <ul>{see.map(([lit, name, what]) => <li key={name} data-on={lit}><i>{lit ? <PortalIcon name="check" size={17} /> : null}</i><span><b>{name}</b>{what}</span></li>)}</ul>
              <label className="da-ok"><input type="checkbox" checked={f.watchAlerts} onChange={(e) => set("watchAlerts", e.target.checked)} /><span>Tell me when something needs attention</span></label>
              <p className="cx-note">We never ask for your app or Wi-Fi password, here or on the phone. Live figures start once the link is set up, and not every model can be linked. We&apos;ll tell you either way.</p>
            </section>
            <section className="cx-who" aria-labelledby={`${id}-who`}>
              <h2 id={`${id}-who`}>Who do we contact?</h2>
              <div className="da-two">
                {input("firstName", "First name", { autoComplete: "given-name" })}
                {input("lastName", "Last name", { autoComplete: "family-name" })}
                {input("phone", "Phone", { type: "tel", autoComplete: "tel" })}
                {input("email", "Email", { type: "email", autoComplete: "email" })}
              </div>
              <label className="da-ok">
                <input id={`${id}-shareReadings`} type="checkbox" checked={f.shareReadings} onChange={(e) => set("shareReadings", e.target.checked)} aria-invalid={errors.shareReadings ? true : undefined} />
                <span>EasyLink can read this system&apos;s data to set up monitoring, and contact me about it. I can stop this any time in <Link href="/customers/privacy" className="font-semibold text-[#1D4ED8] underline">My data and consent</Link>.{errors.shareReadings ? <span className="da-err block">{errors.shareReadings}</span> : null}</span>
              </label>
              {sendError ? <p role="alert" className="da-err m-0">{sendError}</p> : null}
              <button type="submit" className="da-go send" disabled={sending}>{sending ? "Sending…" : on.vpp ? "Connect it and keep me posted on the VPP" : "Ask EasyLink to connect it"}</button>
            </section>
          </div>
        </form>
      )}
    </main>
  );
}
