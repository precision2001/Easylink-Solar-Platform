"use client";

import { useEffect, useId, useRef, useState, type FormEvent, type ReactNode } from "react";
import { CustomerBookingCard } from "@/components/booking/CustomerBookingCard";
import { usePortalHome } from "@/components/customer/home3d/PortalHomeContext";
import { PortalPageHeader } from "@/components/customer/portal/CustomerPortalShell";
import { PortalIcon } from "@/components/customer/portal/PortalIcon";
import { selectedDesignOption } from "@/lib/customers/dashboard-summary";
import {
  DRONE_BOOKINGS_OPEN,
  MAINTENANCE_PLANS,
  MAINTENANCE_TIMING_OPTIONS,
  planCovers,
  ROOF_NOTES,
  submitMaintenanceRequest,
  validateMaintenanceRequest,
  type MaintenanceRequestErrors,
  type MaintenanceRequestForm,
} from "@/lib/customers/maintenance-request";
import { useAppSelector } from "@/lib/store/hooks";
import "./drone-agreement.css";

/**
 * The drone cleaning agreement. Each part is a row of dusty panels: finishing
 * it sends the drone over to wash the row, and fills in the agreement beside
 * it. There is no contract or price service yet, so it asks EasyLink for a
 * price and an agreement to sign; nothing here claims to be signed.
 */

const EMPTY: MaintenanceRequestForm = {
  firstName: "", lastName: "", phone: "", email: "", address: "", plan: "annual", timing: "flexible", notes: "", consent: false,
};
const DOTS = { check: 1, annual: 2, twice: 4 } as const;
const PARTS = ["How often we fly", "Your roof", "You and your first visit"] as const;
const PART_OF: Partial<Record<keyof MaintenanceRequestForm, number>> = { address: 1, notes: 1, firstName: 2, lastName: 2, phone: 2, email: 2, timing: 2 };

export function SolarMaintenancePageView() {
  const user = useAppSelector((s) => s.customerAuth.user);
  const { options, place } = usePortalHome();
  const system = selectedDesignOption(options);
  const id = useId();
  const [form, setForm] = useState<MaintenanceRequestForm>(EMPTY);
  const [roof, setRoof] = useState<string[]>([]);
  const [done, setDone] = useState([false, false, false]);
  const [open, setOpen] = useState(0);
  const [errors, setErrors] = useState<MaintenanceRequestErrors>({});
  const [sending, setSending] = useState(false);
  const [sendError, setSendError] = useState<string | null>(null);
  const [sent, setSent] = useState(false);
  const top = useRef<HTMLDivElement>(null);

  // What we already know, until they type over it.
  const known: Partial<MaintenanceRequestForm> = {
    firstName: user?.firstName ?? "", lastName: user?.lastName ?? "", phone: user?.phone ?? "", email: user?.email ?? "", address: user?.address ?? place.address ?? "",
  };
  const [typed, setTyped] = useState<Partial<Record<keyof MaintenanceRequestForm, true>>>({});
  const f: MaintenanceRequestForm = { ...form };
  for (const k of ["firstName", "lastName", "phone", "email", "address"] as const) if (!typed[k]) f[k] = known[k] ?? "";

  function set<K extends keyof MaintenanceRequestForm>(key: K, value: MaintenanceRequestForm[K]) {
    setForm((was) => ({ ...was, [key]: value }));
    setTyped((was) => ({ ...was, [key]: true }));
    if (errors[key]) setErrors((was) => ({ ...was, [key]: undefined }));
  }

  /* ---------- the drone: over the open part, washing when one is finished ---------- */
  const plan = useRef<HTMLOListElement>(null);
  const drone = useRef<HTMLDivElement>(null);
  const [washing, setWashing] = useState<number | null>(null);
  const at = washing ?? open;
  useEffect(() => {
    const list = plan.current, d = drone.current;
    if (!list || !d) return;
    const go = () => {
      const row = list.querySelectorAll<HTMLElement>(".da-row")[Math.min(at, PARTS.length - 1)];
      if (!row) return;
      const box = row.getBoundingClientRect(), base = list.getBoundingClientRect();
      d.style.setProperty("--dx", `${box.width - d.offsetWidth - 8}px`);
      d.style.setProperty("--dy", `${box.top - base.top - d.offsetWidth * 0.16}px`);
    };
    go();
    const ro = new ResizeObserver(go);
    ro.observe(list);
    return () => ro.disconnect();
  }, [at, sent]);
  useEffect(() => {
    if (washing === null) return;
    const d = drone.current;
    const calm = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const sweep = calm || !d ? null : d.animate([{ transform: `translate(0px, var(--dy))` }, { transform: `translate(var(--dx), var(--dy))` }], { duration: 1500, easing: "cubic-bezier(0.45, 0.05, 0.3, 1)" });
    const timer = setTimeout(() => setWashing(null), calm ? 0 : 1550);
    return () => {
      clearTimeout(timer);
      sweep?.cancel();
    };
  }, [washing]);

  function showErrors(found: MaintenanceRequestErrors) {
    const first = Object.keys(found)[0] as keyof MaintenanceRequestForm | undefined;
    if (!first) return false;
    setErrors(found);
    if (PART_OF[first] !== undefined) setOpen(PART_OF[first]);
    setTimeout(() => document.getElementById(`${id}-${first}`)?.focus(), 60);
    return true;
  }
  function finish(part: number) {
    const all = validateMaintenanceRequest(f);
    const here = Object.fromEntries(Object.entries(all).filter(([k]) => PART_OF[k as keyof MaintenanceRequestForm] === part)) as MaintenanceRequestErrors;
    if (showErrors(here)) return;
    setDone((was) => was.map((v, i) => v || i === part));
    setWashing(part);
    setOpen(part + 1);
  }
  async function send(e: FormEvent) {
    e.preventDefault();
    if (sending) return;
    const notes = [roof.length ? `About the roof: ${roof.join("; ")}.` : "", system?.kw ? `System on file: ${system.kw.toFixed(1)} kW, ${system.panelCount} panels.` : "", f.notes.trim()].filter(Boolean).join("\n");
    const ask = { ...f, notes: `Drone panel clean asked for.\n${notes}` };
    if (showErrors(validateMaintenanceRequest(ask))) return;
    setSending(true);
    setSendError(null);
    try {
      await submitMaintenanceRequest(ask);
      setSent(true);
      top.current?.scrollIntoView({ behavior: "smooth", block: "start" });
    } catch (err) {
      setSendError(err instanceof Error ? err.message : "We couldn't send your request. Please try again.");
    } finally {
      setSending(false);
    }
  }

  const chosen = MAINTENANCE_PLANS.find((p) => p.key === f.plan) ?? MAINTENANCE_PLANS[1];
  const timing = MAINTENANCE_TIMING_OPTIONS.find((t) => t.value === f.timing)?.label ?? "";
  const name = `${f.firstName} ${f.lastName}`.trim();
  const sums = [chosen.title, f.address || "Address to confirm", [name, timing].filter(Boolean).join(" · ")];
  const allDone = done.every(Boolean);

  const field = (key: "firstName" | "lastName" | "phone" | "email" | "address", label: string, extra: Record<string, string>, wide = false) => (
    <label className={`da-field ${wide ? "wide" : ""}`}>
      {label}
      <input id={`${id}-${key}`} value={f[key]} onChange={(e) => set(key, e.target.value)} aria-invalid={errors[key] ? true : undefined} aria-describedby={errors[key] ? `${id}-${key}-err` : undefined} {...extra} />
      {errors[key] ? <span id={`${id}-${key}-err`} className="da-err">{errors[key]}</span> : null}
    </label>
  );
  const part = (i: number, body: ReactNode) => (
    <li className="da-part" data-done={done[i]} key={PARTS[i]}>
      <button type="button" className="da-row" aria-expanded={open === i} aria-controls={`${id}-part-${i}`} onClick={() => setOpen(open === i && allDone ? PARTS.length : i)}>
        <span><b>{PARTS[i]}</b>{done[i] && open !== i ? <span className="da-sum">{sums[i]}</span> : null}</span>
        {done[i] && open !== i ? <span className="da-edit">Change</span> : null}
      </button>
      <div className="da-body" id={`${id}-part-${i}`} hidden={open !== i}>{body}</div>
    </li>
  );

  return (
    <main className="flex flex-col">
      <PortalPageHeader
        title="Drone cleaning agreement"
        intro={`Our drone washes your panels with a soft spray, so nobody has to climb on most roofs. Bookings start in ${DRONE_BOOKINGS_OPEN}. Put your agreement together now and EasyLink sends it back with a price, before you sign or pay anything.`}
      />
      <div ref={top} className="scroll-mt-4">
        {sent ? (
          <section className="da-sent" role="status">
            <h2>Your agreement is on its way to EasyLink</h2>
            <p>Thanks{f.firstName ? `, ${f.firstName.trim()}` : ""}. We have your request for {chosen.title.toLowerCase()}. We&apos;ll contact you on {f.phone.trim()} to confirm your roof suits a drone, then send the price and the agreement to sign. Visits start in {DRONE_BOOKINGS_OPEN}.</p>
            <button type="button" className="da-go" onClick={() => { setSent(false); setOpen(0); setDone([false, false, false]); set("consent", false); }}>Ask for another</button>
          </section>
        ) : (
          <form className="da" onSubmit={(e) => void send(e)} noValidate>
            <div className="relative">
              <ol className="da-plan" ref={plan}>
                {part(0, <>
                  <div className="da-opts" role="radiogroup" aria-label={PARTS[0]}>
                    {MAINTENANCE_PLANS.map((p) => (
                      <label key={p.key} className="da-opt">
                        <input type="radio" name={`${id}-plan`} checked={f.plan === p.key} onChange={() => set("plan", p.key)} />
                        <span className="da-when" aria-hidden="true">{Array.from({ length: DOTS[p.key] }, (_, i) => <i key={i} />)}</span>
                        <b>{p.title}</b>
                        <small>{p.summary}</small>
                      </label>
                    ))}
                  </div>
                  <button type="button" className="da-go" onClick={() => finish(0)}>Next: your roof</button>
                </>)}
                {part(1, <>
                  <div className="da-two">{field("address", "Where are the panels?", { autoComplete: "street-address" }, true)}</div>
                  <fieldset className="m-0 border-0 p-0">
                    <legend className="da-legend">Anything the pilot should know?</legend>
                    <div className="da-chips">
                      {ROOF_NOTES.map((n) => (
                        <label key={n} className="da-chip">
                          <input type="checkbox" checked={roof.includes(n)} onChange={(e) => setRoof((r) => (e.target.checked ? [...r, n] : r.filter((x) => x !== n)))} />
                          {n}
                        </label>
                      ))}
                    </div>
                  </fieldset>
                  <label className="da-field">
                    Anything else? (optional)
                    <textarea id={`${id}-notes`} rows={3} maxLength={1200} value={f.notes} onChange={(e) => set("notes", e.target.value)} />
                  </label>
                  <button type="button" className="da-go" onClick={() => finish(1)}>Next: your details</button>
                </>)}
                {part(2, <>
                  <fieldset className="m-0 border-0 p-0">
                    <legend className="da-legend">When would you like the first visit?</legend>
                    <div className="da-chips">
                      {MAINTENANCE_TIMING_OPTIONS.map((t) => (
                        <label key={t.value} className="da-chip">
                          <input type="radio" name={`${id}-timing`} checked={f.timing === t.value} onChange={() => set("timing", t.value)} />
                          {t.label}
                        </label>
                      ))}
                    </div>
                  </fieldset>
                  <div className="da-two">
                    {field("firstName", "First name", { autoComplete: "given-name" })}
                    {field("lastName", "Last name", { autoComplete: "family-name" })}
                    {field("phone", "Phone", { type: "tel", autoComplete: "tel" })}
                    {field("email", "Email", { type: "email", autoComplete: "email" })}
                  </div>
                  <button type="button" className="da-go" onClick={() => finish(2)}>Finish my agreement</button>
                </>)}
              </ol>
              {allDone && open >= PARTS.length ? (
                <div className="da-clear">
                  <b>All washed. Your agreement is ready to send.</b>
                  <p>EasyLink checks your roof suits a drone, then sends your price and the agreement to sign.</p>
                </div>
              ) : null}
              <div className="da-drone" ref={drone} data-wash={washing !== null} aria-hidden="true"><DroneArt /></div>
            </div>

            <section className="da-paper" aria-label="Your agreement so far">
              <h2>Solar panel drone cleaning agreement</h2>
              <span className="da-tag">Draft, not signed</span>
              <dl>
                <div><dt>Between</dt><dd>{name || <span className="blank">Your name</span>} and EasyLink Solar</dd></div>
                <div><dt>Home</dt><dd>{f.address || <span className="blank">Your address</span>}</dd></div>
                {system?.kw ? <div><dt>System</dt><dd>{system.kw.toFixed(1)} kW, {system.panelCount} panels</dd></div> : null}
                <div><dt>How often</dt><dd>{chosen.title}</dd></div>
                <div><dt>Includes</dt><dd><ul>{planCovers(chosen.key).map((x) => <li key={x}>{x}</li>)}</ul></dd></div>
                <div><dt>First visit</dt><dd>{timing === "I'm flexible" ? `Any time from ${DRONE_BOOKINGS_OPEN}` : timing}. EasyLink confirms the date with your price</dd></div>
                <div><dt>Price</dt><dd className="blank">Confirmed by EasyLink before you sign</dd></div>
              </dl>
              <div className="da-sign"><span>You sign here later, once you&apos;ve seen the price. Nothing is booked or charged until then.</span></div>
              {allDone ? (
                <>
                  <label className="da-ok">
                    <input id={`${id}-consent`} type="checkbox" checked={f.consent} onChange={(e) => set("consent", e.target.checked)} aria-invalid={errors.consent ? true : undefined} />
                    <span>EasyLink can contact me about this agreement.{errors.consent ? <span className="da-err block">{errors.consent}</span> : null}</span>
                  </label>
                  {sendError ? <p role="alert" className="da-err m-0">{sendError}</p> : null}
                  <button type="submit" className="da-go send" disabled={sending}>{sending ? "Sending…" : "Send to EasyLink for my price"}</button>
                </>
              ) : null}
            </section>
          </form>
        )}
      </div>
      <CustomerBookingCard
        variant="row"
        callBack
        title="Something not working?"
        body="Book a call back and we'll go through it with you and arrange a technician if one is needed."
      />
    </main>
  );
}

/** The cleaning drone, side on: the same white and gold machine as the 3D view. */
function DroneArt() {
  const arm = (x: number) => (
    <g key={x}>
      <path d={`M60 34 L${x} 27`} stroke="#14181f" strokeWidth="5" strokeLinecap="round" />
      <rect x={x - 5} y="18" width="10" height="13" rx="3" fill="#5a626d" />
      <ellipse className="da-prop" cx={x} cy="16" rx="25" ry="3.4" fill="#14181f" opacity=".55" />
      <circle cx={x} cy="34" r="2.6" fill={x < 60 ? "#ff4b3a" : "#39ff88"} />
    </g>
  );
  return (
    <svg viewBox="0 0 120 96">
      <g className="da-jet" stroke="#eaf7ff" strokeWidth="3" strokeLinecap="round" fill="none">
        {[-22, -11, 0, 11, 22].map((d) => <path key={d} d={`M${60 + d * 0.7} 60 L${60 + d * 1.5} 94`} />)}
      </g>
      {[14, 106].map(arm)}
      <path d="M44 42 L36 62 M76 42 L84 62 M28 62 H46 M74 62 H92" stroke="#14181f" strokeWidth="3.4" strokeLinecap="round" />
      <rect x="36" y="25" width="48" height="21" rx="10" fill="#f6f8fb" />
      <rect x="43" y="19" width="34" height="10" rx="5" fill="#ffb300" />
      <circle cx="60" cy="38" r="5.4" fill="#14181f" /><circle cx="61.6" cy="36.6" r="1.7" fill="#3bd6ff" />
      <path d="M43 56 H77" stroke="#aab4c2" strokeWidth="3.6" strokeLinecap="round" /><path d="M60 46 V56" stroke="#aab4c2" strokeWidth="3" />
    </svg>
  );
}
