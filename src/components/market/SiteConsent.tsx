"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { AiNotConnectedError } from "@/lib/ai-platform/client";
import { aud, publicMarket, type ConsentView } from "@/lib/ai-platform/market";

const day = (iso?: string) => (iso ? new Date(iso).toLocaleDateString("en-AU", { weekday: "long", day: "numeric", month: "long", timeZone: "Australia/Sydney" }) : "");

/**
 * Website /ready-sites/consent/[id]?t=…: the customer approves or declines
 * being passed to another accredited installer. Nothing about them is shown to
 * other installers until they approve here.
 */
export function SiteConsent({ id, token }: { id: string; token: string }) {
  const [v, setV] = useState<ConsentView | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState<"approve" | "decline" | null>(null);

  useEffect(() => {
    if (!token) {
      setError("This link isn't complete. Open it again from the text or email we sent you.");
      return;
    }
    publicMarket
      .consent(id, token)
      .then(setV)
      .catch((e) => setError(e instanceof AiNotConnectedError ? "This page isn't available right now. Please try again later." : (e as Error).message));
  }, [id, token]);

  const decide = async (decision: "approve" | "decline") => {
    setBusy(decision);
    setError(null);
    try {
      setV(await publicMarket.decide(id, token, decision));
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(null);
    }
  };

  const wrap = (children: React.ReactNode) => <section className="mx-auto flex max-w-[640px] flex-col gap-4 px-4 pb-16 pt-28 md:px-6">{children}</section>;

  if (error && !v)
    return wrap(
      <div className="rounded-[16px] border border-[#E3E8EF] bg-white p-6">
        <h1 className="m-0 font-source-sans text-[26px] font-bold text-[#0F172A]">We couldn&apos;t open this request</h1>
        <p className="mb-0 mt-2 text-[15px] text-[#334155]">{error}</p>
        <p className="mb-0 mt-2 text-[15px] text-[#334155]">
          Questions? <Link href="/contact-us" className="font-semibold text-[#0B4A7A] underline">Contact EasyLink Solar</Link>.
        </p>
      </div>,
    );
  if (!v) return wrap(<p className="m-0 text-[15px] text-[#475569]">Loading…</p>);

  const fromInstaller = v.route === "installer";
  const system = [v.system.kw ? `${v.system.kw} kW solar` : "", v.system.batteryKwh ? `${v.system.batteryKwh} kWh battery` : ""].filter(Boolean).join(" + ");

  if (v.status !== "requested") {
    const msg = {
      approved: `Thanks ${v.firstName}. You approved passing your job to another accredited installer. We'll tell you who it is before anyone visits your home.`,
      recorded: `Your approval is on record. We'll tell you who your installer is before anyone visits your home.`,
      declined: `You declined, so we haven't shared your details with anyone${fromInstaller ? ` and your job stays with ${v.from}` : ""}.`,
      expired: `This request has expired and nothing was shared${fromInstaller ? `; your job stays with ${v.from}` : ""}.`,
    }[v.status];
    return wrap(
      <div className="rounded-[16px] border border-[#E3E8EF] bg-white p-6">
        <p className="m-0 text-[13px] font-bold uppercase tracking-[0.08em] text-[#0B4A7A]">Your solar job {v.ref}</p>
        <h1 className="m-0 mt-1 font-source-sans text-[26px] font-bold text-[#0F172A]">{v.status === "approved" || v.status === "recorded" ? "Approved" : v.status === "declined" ? "Declined" : "Expired"}</h1>
        <p className="mb-0 mt-2 text-[15px] leading-relaxed text-[#334155]">{msg}</p>
        <p className="mb-0 mt-3 text-[14px] text-[#475569]">
          You can see who has your information at any time in your customer portal, or ask us on{" "}
          <Link href="/contact-us" className="font-semibold text-[#0B4A7A] underline">
            our contact page
          </Link>
          .
        </p>
      </div>,
    );
  }

  return wrap(
    <>
      <div className="flex flex-col gap-2">
        <p className="m-0 text-[13px] font-semibold text-[#475569]">
          Request from {v.from} · answer by {day(v.expiresAt)}
        </p>
        <h1 className="m-0 font-source-sans text-[30px] font-bold leading-tight text-[#0F172A]">Can we pass your job to another accredited installer?</h1>
        <p className="m-0 text-[16px] leading-relaxed text-[#334155]">
          {fromInstaller
            ? `Hi ${v.firstName}, ${v.from} can't complete your installation soon enough. They've asked EasyLink Solar, which holds your quote, to find another installer in our partner network.`
            : `Hi ${v.firstName}, EasyLink Solar would like an accredited installer from our partner network to complete your installation.`}
        </p>
      </div>

      <section className="flex flex-col gap-2 rounded-[16px] bg-gradient-to-r from-[#86EFAC] to-[#22C55E] p-5 text-[#052E16]">
        <h2 className="m-0 font-source-sans text-[20px] font-bold">What stays the same</h2>
        <dl className="m-0 grid grid-cols-[auto_1fr] gap-x-4 gap-y-1 text-[15px]">
          <dt>System</dt>
          <dd className="m-0 font-semibold">{system || "As quoted"}</dd>
          <dt>Price</dt>
          <dd className="m-0 font-semibold">{aud(v.contractValue)} incl. GST, before STCs</dd>
          {v.depositPaid > 0 && (
            <>
              <dt>Paid so far</dt>
              <dd className="m-0 font-semibold">{aud(v.depositPaid)}, held for your job</dd>
            </>
          )}
          <dt>Address</dt>
          <dd className="m-0 font-semibold">{v.suburb}</dd>
        </dl>
      </section>

      <section className="flex flex-col gap-2 rounded-[16px] border border-[#E3E8EF] bg-white p-5">
        <h2 className="m-0 font-source-sans text-[20px] font-bold text-[#0F172A]">What we&apos;d share with the new installer</h2>
        <ul className="m-0 pl-5 text-[15px] leading-relaxed text-[#334155]">
          {v.shares.map((s) => (
            <li key={s}>{s.charAt(0).toUpperCase() + s.slice(1)}</li>
          ))}
        </ul>
        <p className="m-0 text-[14px] text-[#475569]">Until you approve, installers only see your suburb and system size. We share it with one installer only: whoever takes the job.</p>
      </section>

      {fromInstaller && (
        <section className="flex flex-col gap-2 rounded-[16px] border border-[#E3E8EF] bg-white p-5">
          <h2 className="m-0 font-source-sans text-[20px] font-bold text-[#0F172A]">What happens to {v.from}</h2>
          <p className="m-0 text-[15px] leading-relaxed text-[#334155]">Once a new installer is assigned, {v.from} no longer has access to your job and won&apos;t contact you about it.</p>
        </section>
      )}

      <div className="flex flex-col gap-2">
        <button
          type="button"
          disabled={!!busy}
          onClick={() => decide("approve")}
          className="min-h-[52px] rounded-[14px] bg-[#0B4A7A] px-5 text-[16px] font-semibold text-white hover:bg-[#093d65] disabled:opacity-60"
        >
          {busy === "approve" ? "Saving…" : "Approve"}
        </button>
        <button
          type="button"
          disabled={!!busy}
          onClick={() => decide("decline")}
          className="min-h-[52px] rounded-[14px] border border-[#94A3B8] bg-white px-5 text-[16px] font-semibold text-[#0F172A] hover:border-[#64748B] disabled:opacity-60"
        >
          {busy === "decline" ? "Saving…" : fromInstaller ? `No thanks, keep my job with ${v.from}` : "No thanks"}
        </button>
      </div>
      {error && <p className="m-0 rounded-[10px] bg-[#FEF2F2] p-3 text-[14px] text-[#991B1B]">{error}</p>}
      <p className="m-0 text-[13px] leading-relaxed text-[#475569]">
        If you decline or don&apos;t answer, nothing is shared. Approving doesn&apos;t sign you up for marketing. EasyLink Solar is operated by Easylink Plus Pty Ltd,
        ABN 14 699 805 000. See our{" "}
        <Link href="/privacy-policy" className="font-semibold text-[#0B4A7A] underline">
          privacy policy
        </Link>
        .
      </p>
    </>,
  );
}
