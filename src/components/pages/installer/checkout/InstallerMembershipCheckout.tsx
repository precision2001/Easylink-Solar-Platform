"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useCallback, useEffect, useMemo, useState } from "react";
import { unsignedDueToday } from "@/lib/installers/unsigned-promo";

/**
 * Installer membership checkout: pick a level and plan size, enter a
 * promotion code (e.g. AILAUNCH = first month free), then pay securely with
 * Stripe. The backend re-checks every price and code; the figures here are
 * for display only and match the public membership page.
 */
type Level = "standard" | "pro" | "elite";
type Plan = { level: Level; name: string; tag: string; options: { designs: number; price: number }[] };

const PLANS: Plan[] = [
  { level: "standard", name: "Standard", tag: "Core EasyLink AI to design, quote and win jobs", options: [{ designs: 30, price: 150 }] },
  {
    level: "pro",
    name: "Pro",
    tag: "Your brand on every design, proposal and deal",
    options: [
      { designs: 250, price: 549 },
      { designs: 500, price: 749 },
      { designs: 1000, price: 1049 },
    ],
  },
  {
    level: "elite",
    name: "Elite",
    tag: "EasyLink AI finds, calls and follows up for you",
    options: [
      { designs: 1000, price: 1290 },
      { designs: 2000, price: 1690 },
      { designs: 5000, price: 2490 },
    ],
  },
];
const GST = 0.1;
const API = "/api/installers/memberships";

type PromoOk = { valid: true; code: string; summary: string; discountType: "FREE_MONTHS" | "PERCENT_OFF"; freeMonths: number; percentOff: number | null; durationMonths: number | null };
type PromoState =
  | { kind: "none" }
  | { kind: "checking" }
  | { kind: "ok"; promo: PromoOk }
  | { kind: "bad"; message: string }
  | { kind: "later"; code: string }
  | { kind: "unconfirmed"; code: string };

type Membership = { id: string; level: Level; designs: number; status: string; trialEndsAt: string | null; currentPeriodEnd: string | null; promoCode: string | null };

const aud = (n: number) =>
  n.toLocaleString("en-AU", { style: "currency", currency: "AUD", minimumFractionDigits: n % 1 ? 2 : 0, maximumFractionDigits: 2 });
const designsLabel = (n: number) => (n >= 1000 ? `${n / 1000}K` : String(n));
const longDate = (d: Date) => d.toLocaleDateString("en-AU", { timeZone: "Australia/Sydney", day: "numeric", month: "long", year: "numeric" });
const addMonths = (d: Date, n: number) => {
  const x = new Date(d);
  x.setMonth(x.getMonth() + n);
  return x;
};

async function postPublic<T>(url: string, body: unknown): Promise<{ status: number; ok: boolean; data?: T; message?: string }> {
  const res = await fetch(url, {
    method: "POST",
    credentials: "omit",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  const json = (await res.json().catch(() => null)) as { success?: boolean; message?: string; data?: T } | null;
  return { status: res.status, ok: res.ok && !!json?.success, data: json?.data, message: json?.message };
}

async function post<T>(path: string, body: unknown): Promise<{ status: number; ok: boolean; data?: T; message?: string }> {
  const res = await fetch(`${API}${path}`, {
    method: "POST",
    credentials: "include",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  const json = (await res.json().catch(() => null)) as { success?: boolean; message?: string; data?: T } | null;
  return { status: res.status, ok: res.ok && !!json?.success, data: json?.data, message: json?.message };
}

function Tick() {
  return (
    <svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round">
      <path d="M20 6 9 17l-5-5" />
    </svg>
  );
}

export function InstallerMembershipCheckout() {
  const params = useSearchParams();
  const router = useRouter();

  const initialLevel = (PLANS.some((p) => p.level === params.get("level")) ? params.get("level") : "standard") as Level;
  const [level, setLevel] = useState<Level>(initialLevel);
  const plan = PLANS.find((p) => p.level === level)!;
  const wantDesigns = Number(params.get("designs"));
  const [designs, setDesigns] = useState<number>(
    plan.options.some((o) => o.designs === wantDesigns) ? wantDesigns : plan.options[Math.min(1, plan.options.length - 1)].designs,
  );
  const option = plan.options.find((o) => o.designs === designs) ?? plan.options[0];

  const [code, setCode] = useState((params.get("code") ?? "").toUpperCase());
  const [promo, setPromo] = useState<PromoState>({ kind: "none" });
  const [signedIn, setSignedIn] = useState<boolean | null>(null);
  const [current, setCurrent] = useState<Membership | null>(null);
  const [paying, setPaying] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const returnId = params.get("membership");
  const returnState = params.get("checkout");
  const [done, setDone] = useState<Membership | null>(null);

  const here = useCallback(
    (c?: string) => `/installers/checkout?level=${level}&designs=${option.designs}${c ? `&code=${encodeURIComponent(c)}` : ""}`,
    [level, option.designs],
  );

  // Who is signed in, and do they already have a membership?
  useEffect(() => {
    let live = true;
    fetch(`${API}/mine`, { credentials: "include", cache: "no-store" })
      .then(async (res) => {
        if (!live) return;
        if (res.status === 401 || res.status === 403) {
          setSignedIn(false);
          return;
        }
        const json = (await res.json().catch(() => null)) as { data?: Membership | null } | null;
        setSignedIn(true);
        setCurrent(json?.data ?? null);
      })
      .catch(() => live && setSignedIn(false));
    return () => {
      live = false;
    };
  }, []);

  // Back from Stripe: confirm the membership (the webhook may still be on its way).
  useEffect(() => {
    if (!returnId || returnState !== "success") return;
    let tries = 0;
    let timer: ReturnType<typeof setTimeout>;
    const poll = async () => {
      const r = await post<Membership>(`/${returnId}/refresh`, {});
      if (r.ok && r.data && r.data.status !== "PENDING") {
        setDone(r.data);
        return;
      }
      if (++tries < 8) timer = setTimeout(poll, 1500);
      else if (r.data) setDone(r.data);
    };
    poll();
    return () => clearTimeout(timer);
  }, [returnId, returnState]);

  const applyCode = useCallback(
    async (raw: string, forLevel: Level, whoSignedIn: boolean) => {
      const c = raw.trim().toUpperCase();
      if (!c) {
        setPromo({ kind: "none" });
        return;
      }
      setPromo({ kind: "checking" });
      const r = whoSignedIn
        ? await post<PromoOk | { valid: false; message: string }>("/promo/validate", { code: c, level: forLevel })
        : await postPublic<PromoOk | { valid: false; message: string }>("/api/public/membership-promo", { code: c, level: forLevel });
      if (!whoSignedIn && (r.status === 401 || r.status === 403 || r.status >= 500)) {
        setPromo({ kind: "unconfirmed", code: c });
        return;
      }
      if (whoSignedIn && (r.status === 401 || r.status === 403)) {
        setPromo({ kind: "later", code: c });
        return;
      }
      if (r.data && (r.data as PromoOk).valid) setPromo({ kind: "ok", promo: r.data as PromoOk });
      else if (r.data && (r.data as { valid?: boolean }).valid === false) {
        setPromo({ kind: "bad", message: (r.data as { message?: string }).message ?? r.message ?? "That code is not valid." });
      } else if (!whoSignedIn) {
        setPromo({ kind: "unconfirmed", code: c });
      } else {
        setPromo({ kind: "bad", message: r.message ?? "That code is not valid." });
      }
    },
    [],
  );

  // A code from the link (e.g. ?code=AILAUNCH) is applied once we know who is signed in.
  useEffect(() => {
    if (signedIn === null || !code) return;
    applyCode(code, level, signedIn);
    // Re-check when the level changes: a code can be limited to some levels.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [signedIn, level]);

  const money = useMemo(() => {
    const ex = option.price;
    const gst = Math.round(ex * GST * 100) / 100;
    const inc = Math.round((ex + gst) * 100) / 100;
    const p = promo.kind === "ok" ? promo.promo : null;
    const today = new Date();
    let dueToday = inc;
    let firstCharge = today;
    let line: string | null = null;
    if (p?.discountType === "FREE_MONTHS") {
      dueToday = 0;
      firstCharge = addMonths(today, p.freeMonths);
      line = p.summary;
    } else if (p?.discountType === "PERCENT_OFF" && p.percentOff) {
      dueToday = Math.round(inc * (1 - p.percentOff / 100) * 100) / 100;
      line = p.summary;
    }
    return { ex, gst, inc, dueToday, firstCharge, line, freeMonths: p?.discountType === "FREE_MONTHS" ? p.freeMonths : 0 };
  }, [option.price, promo]);

  const pay = async () => {
    setError(null);
    const c = code.trim().toUpperCase();
    if (!signedIn) {
      router.push(`/installers/auth?from=${encodeURIComponent(here(c || undefined))}`);
      return;
    }
    if (c && promo.kind === "bad") {
      setError("Remove or fix the promotion code first.");
      return;
    }
    setPaying(true);
    const r = await post<{ url: string | null }>("/checkout", { level, designs: option.designs, ...(c ? { code: c } : {}) });
    if (r.status === 401) {
      router.push(`/installers/auth?from=${encodeURIComponent(here(c || undefined))}`);
      return;
    }
    if (r.ok && r.data?.url) {
      window.location.href = r.data.url;
      return;
    }
    setPaying(false);
    setError(r.message ?? "Checkout could not start. Try again.");
  };

  /* ---------- back from Stripe ---------- */
  if (returnId && returnState === "success") {
    const name = PLANS.find((p) => p.level === done?.level)?.name;
    const free = done?.trialEndsAt ? new Date(done.trialEndsAt) : null;
    const pending = done?.status === "PENDING";
    const confirmed = Boolean(done) && !pending;
    return (
      <section className="mx-auto flex min-h-[70vh] max-w-[720px] flex-col items-center justify-center gap-5 px-5 py-20 text-center">
        {confirmed ? (
          <span className="grid h-16 w-16 place-items-center rounded-full bg-gradient-to-br from-[#FFE866] to-[#F68A0A] text-[#3d2a0a]">
            <Tick />
          </span>
        ) : null}
        {done ? (
          <>
            <h1 className="font-source-sans text-[clamp(30px,4vw,44px)] font-extrabold leading-tight text-[#111c27]">
              {pending ? "Payment pending" : `Welcome to EasyLink ${name}.`}
            </h1>
            <p className="text-[18px] text-[#475569]">
              {done.status === "TRIALING" && free
                ? `Your free month runs until ${longDate(free)}. Your first payment is taken then.`
                : pending
                  ? "Stripe is still confirming your payment. This page will update, or check your email in a minute."
                  : `Your membership is ${done.status === "ACTIVE" ? "active" : done.status.toLowerCase()}.`}
            </p>
          </>
        ) : (
          <h1 className="font-source-sans text-[32px] font-extrabold text-[#111c27]">Confirming your membership…</h1>
        )}
        <Link
          href="/installers/dashboard/home"
          className="mt-2 inline-flex min-h-[48px] items-center rounded-[8px] bg-gradient-to-r from-[#2094F3] to-[#17CFCF] px-7 text-[17px] font-bold text-white"
        >
          Go to your installer portal
        </Link>
      </section>
    );
  }

  const blocked = current && ["TRIALING", "ACTIVE", "PAST_DUE"].includes(current.status);

  return (
    <section className="bg-[#f8fafc] px-[max(5vw,16px)] pb-[clamp(40px,6vw,88px)] pt-[clamp(72px,8vw,112px)]">
      <div className="mx-auto max-w-[1180px]">
        <p className="scroll-mt-24 text-[14px] font-bold uppercase leading-5 tracking-[.12em] text-[#F68A0A]">Installer membership</p>
        <h1 className="mt-2 font-source-sans text-[clamp(32px,4vw,48px)] font-extrabold leading-[1.05] tracking-[-.02em] text-[#111c27]">
          Checkout
        </h1>
        {returnState === "cancelled" ? (
          <p className="mt-4 rounded-[10px] border border-[#fde68a] bg-[#fffbeb] px-4 py-3 text-[15px] text-[#7c4a03]">
            Payment was cancelled. Nothing was charged. Your choices are still here.
          </p>
        ) : null}
        {blocked ? (
          <p className="mt-4 rounded-[10px] border border-[#bae6fd] bg-[#f0f9ff] px-4 py-3 text-[15px] text-[#075985]">
            You already have a {PLANS.find((p) => p.level === current!.level)?.name} membership.{" "}
            <Link href="/contact-us" className="font-semibold underline">Contact EasyLink</Link> to change your level.
          </p>
        ) : null}

        <div className="mt-8 grid gap-8 lg:grid-cols-[minmax(0,1.35fr)_minmax(0,1fr)]">
          {/* Plan */}
          <div className="flex flex-col gap-6">
            <fieldset className="grid gap-3 sm:grid-cols-3">
              <legend className="mb-3 text-[17px] font-bold text-[#111c27]">1. Choose your level</legend>
              {PLANS.map((p) => {
                const on = p.level === level;
                return (
                  <label
                    key={p.level}
                    className={`relative flex cursor-pointer flex-col gap-1 rounded-[14px] border-2 bg-white p-4 transition ${
                      on ? "border-[#F68A0A] shadow-[0_10px_24px_-12px_rgba(246,138,10,.6)]" : "border-[#e1e7ef] hover:border-[#fbbf24]"
                    }`}
                  >
                    <input
                      type="radio"
                      name="level"
                      value={p.level}
                      checked={on}
                      onChange={() => {
                        setLevel(p.level);
                        setDesigns(p.options[Math.min(1, p.options.length - 1)].designs);
                      }}
                      className="sr-only"
                    />
                    <span className="text-[19px] font-extrabold text-[#111c27]">{p.name}</span>
                    <span className="text-[14px] leading-snug text-[#65758b]">{p.tag}</span>
                    <span className="mt-1 text-[15px] font-semibold text-[#111c27]">from {aud(p.options[0].price)}/mo</span>
                    {on ? (
                      <span className="absolute right-3 top-3 grid h-6 w-6 place-items-center rounded-full bg-[#F68A0A] text-white">
                        <Tick />
                      </span>
                    ) : null}
                  </label>
                );
              })}
            </fieldset>

            <fieldset>
              <legend className="mb-3 text-[17px] font-bold text-[#111c27]">2. AI roof designs a month</legend>
              <div className="flex flex-wrap gap-2" role="radiogroup">
                {plan.options.map((o) => {
                  const on = o.designs === option.designs;
                  return (
                    <button
                      key={o.designs}
                      type="button"
                      role="radio"
                      aria-checked={on}
                      onClick={() => setDesigns(o.designs)}
                      className={`min-h-[48px] rounded-full px-5 text-[16px] font-bold transition ${
                        on ? "bg-gradient-to-r from-[#FFE866] to-[#F68A0A] text-[#3d2a0a]" : "bg-white text-[#111c27] shadow-[0_2px_10px_rgba(17,28,39,.12)]"
                      }`}
                    >
                      {designsLabel(o.designs)} designs · {aud(o.price)}/mo
                    </button>
                  );
                })}
              </div>
              {level === "standard" ? (
                <p className="mt-2 text-[14px] text-[#65758b]">Need more? Recharge 30 designs for $199 each, up to 120 a month, from your portal.</p>
              ) : null}
            </fieldset>

            <div>
              <label htmlFor="promo" className="mb-3 block text-[17px] font-bold text-[#111c27]">
                3. Promotion code
              </label>
              <form
                className="flex flex-wrap gap-2"
                onSubmit={(e) => {
                  e.preventDefault();
                  applyCode(code, level, signedIn === true);
                }}
              >
                <input
                  id="promo"
                  value={code}
                  onChange={(e) => {
                    setCode(e.target.value.toUpperCase());
                    if (promo.kind !== "none") setPromo({ kind: "none" });
                  }}
                  placeholder="e.g. AILAUNCH"
                  autoComplete="off"
                  spellCheck={false}
                  aria-describedby="promo-msg"
                  className="min-h-[48px] min-w-0 flex-1 rounded-[8px] border-2 border-[#e1e7ef] bg-white px-4 font-mono text-[17px] uppercase tracking-[.08em] text-[#111c27] outline-none focus:border-[#F68A0A]"
                />
                <button
                  type="submit"
                  disabled={!code.trim() || promo.kind === "checking"}
                  className="min-h-[48px] rounded-[8px] bg-[#111c27] px-6 text-[16px] font-bold text-white disabled:opacity-50"
                >
                  {promo.kind === "checking" ? "Checking…" : "Apply"}
                </button>
              </form>
              <p id="promo-msg" role="status" className="mt-2 min-h-[22px] text-[15px]">
                {promo.kind === "ok" ? (
                  <span className="inline-flex items-center gap-2 font-semibold text-[#15803d]">
                    <Tick /> {promo.promo.code} applied: {promo.promo.summary}
                    <button
                      type="button"
                      className="ml-1 text-[14px] font-semibold text-[#65758b] underline"
                      onClick={() => {
                        setCode("");
                        setPromo({ kind: "none" });
                      }}
                    >
                      Remove
                    </button>
                  </span>
                ) : promo.kind === "bad" ? (
                  <span className="font-semibold text-[#b91c1c]">{promo.message}</span>
                ) : promo.kind === "later" || promo.kind === "unconfirmed" ? (
                  <span className="text-[#475569]">{unsignedDueToday(0, promo.code, { available: false }).note}</span>
                ) : (
                  <span className="text-[#65758b]">Launch offer: AILAUNCH gives you your first month free on any level.</span>
                )}
              </p>
            </div>
          </div>

          {/* Summary */}
          <aside className="h-fit rounded-[18px] bg-white p-6 shadow-[0_20px_50px_-24px_rgba(17,28,39,.35)] lg:sticky lg:top-[88px]">
            <h2 className="text-[20px] font-extrabold text-[#111c27]">Your membership</h2>
            <p className="mt-1 text-[15px] text-[#65758b]">
              EasyLink {plan.name} · {designsLabel(option.designs)} AI roof designs a month
            </p>
            <dl className="mt-5 flex flex-col gap-2 text-[16px]">
              <div className="flex justify-between">
                <dt className="text-[#475569]">Monthly price</dt>
                <dd className="tabular-nums">{aud(money.ex)}</dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-[#475569]">GST (10%)</dt>
                <dd className="tabular-nums">{aud(money.gst)}</dd>
              </div>
              <div className="flex justify-between border-t border-[#e1e7ef] pt-2 font-bold">
                <dt>Monthly total</dt>
                <dd className="tabular-nums">{aud(money.inc)}</dd>
              </div>
              {money.line ? (
                <div className="flex justify-between rounded-[10px] bg-gradient-to-r from-[#FFF7CC] to-[#FFE3B8] px-3 py-2 font-semibold text-[#7c4a03]">
                  <dt>{promo.kind === "ok" ? promo.promo.code : ""}</dt>
                  <dd>{money.line}</dd>
                </div>
              ) : null}
            </dl>
            <div className="mt-5 flex items-end justify-between gap-4 border-t-2 border-[#111c27] pt-4">
              <span className="text-[17px] font-bold text-[#111c27]">Due today</span>
              {promo.kind === "unconfirmed" || promo.kind === "later" ? (
                <span className="max-w-[16rem] text-right font-source-sans text-[18px] font-extrabold leading-snug text-[#111c27]">Confirmed at sign-in</span>
              ) : (
                <span className="font-source-sans text-[34px] font-extrabold leading-none tabular-nums text-[#111c27]">{aud(money.dueToday)}</span>
              )}
            </div>
            <p className="mt-2 text-[14px] leading-snug text-[#65758b]">
              {promo.kind === "unconfirmed" || promo.kind === "later"
                ? `Monthly total ${aud(money.inc)} after any free period. Prices in AUD.`
                : money.freeMonths > 0
                  ? `Then ${aud(money.inc)} a month from ${longDate(money.firstCharge)}. Your card is saved today and charged then.`
                  : `Then ${aud(money.inc)} a month, billed monthly. Prices in AUD.`}
            </p>
            {error ? (
              <p role="alert" className="mt-4 rounded-[8px] bg-[#fef2f2] px-3 py-2 text-[15px] font-semibold text-[#b91c1c]">
                {error}
              </p>
            ) : null}
            <button
              type="button"
              onClick={pay}
              disabled={paying || !!blocked || signedIn === null}
              className="mt-5 flex min-h-[54px] w-full items-center justify-center gap-2 rounded-[8px] bg-gradient-to-r from-[#FFE866] to-[#F68A0A] text-[18px] font-extrabold text-[#3d2a0a] shadow-[0_10px_24px_-6px_rgba(246,138,10,.45)] transition hover:brightness-105 disabled:opacity-50"
            >
              {paying ? "Opening secure checkout…" : signedIn === false ? "Sign in to continue" : money.dueToday === 0 ? "Start my free month" : "Continue to payment"}
            </button>
            <p className="mt-3 flex items-center justify-center gap-2 text-[13px] text-[#65758b]">
              <svg aria-hidden="true" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2">
                <rect x="4" y="11" width="16" height="10" rx="2" />
                <path d="M8 11V7a4 4 0 0 1 8 0v4" />
              </svg>
              Secure payment by Stripe
            </p>
            <p className="mt-4 text-center text-[14px]">
              <Link href="/installers/membership" className="font-semibold text-[#0b8fd0] underline">
                Compare every feature
              </Link>
            </p>
          </aside>
        </div>
      </div>
    </section>
  );
}
