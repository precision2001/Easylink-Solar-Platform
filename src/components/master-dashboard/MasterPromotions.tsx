"use client";

import { useCallback, useEffect, useMemo, useState } from "react";

/**
 * Promotions: the codes installers enter at membership checkout (e.g.
 * AILAUNCH = first month free), and the memberships bought with them.
 * Staff create codes, choose which levels they work on, set an expiry or a
 * use limit, and pause a code at any time.
 */
const API = "/api/admin/memberships";
const LEVELS = [
  ["standard", "Standard"],
  ["pro", "Pro"],
  ["elite", "Elite"],
] as const;
type Level = (typeof LEVELS)[number][0];

type Promo = {
  id: string;
  code: string;
  description: string | null;
  discountType: "FREE_MONTHS" | "PERCENT_OFF";
  freeMonths: number | null;
  percentOff: number | null;
  durationMonths: number | null;
  levels: Level[];
  active: boolean;
  startsAt: string | null;
  expiresAt: string | null;
  maxRedemptions: number | null;
  redemptionCount: number;
  onePerInstaller: boolean;
  summary: string;
  createdAt: string;
};

type MembershipRow = {
  id: string;
  level: Level;
  designs: number;
  priceMonthly: number;
  status: string;
  promoCode: string | null;
  trialEndsAt: string | null;
  createdAt: string;
  installer: { email: string; firstName: string; lastName: string } | null;
};

async function call<T>(path: string, init?: RequestInit): Promise<T> {
  const res = await fetch(`${API}${path}`, { credentials: "include", cache: "no-store", ...init });
  const json = (await res.json().catch(() => null)) as { success?: boolean; message?: string; data?: T } | null;
  if (res.status === 401) throw new Error("signedout");
  if (!res.ok || !json?.success) throw new Error(json?.message || "Something went wrong. Try again.");
  return json.data as T;
}

const sydney = (iso: string) =>
  new Date(iso).toLocaleDateString("en-AU", { timeZone: "Australia/Sydney", day: "numeric", month: "short", year: "numeric" });
const levelName = (l: string) => LEVELS.find((x) => x[0] === l)?.[1] ?? l;
const STATUS: Record<string, [string, string]> = {
  TRIALING: ["Free period", "bg-[#FFF7CC] text-[#7c4a03]"],
  ACTIVE: ["Active", "bg-[#DCFCE7] text-[#166534]"],
  PAST_DUE: ["Payment due", "bg-[#FEE2E2] text-[#991B1B]"],
  CANCELLED: ["Cancelled", "bg-[#F1F5F9] text-[#475569]"],
  PENDING: ["At checkout", "bg-[#E0F2FE] text-[#075985]"],
  EXPIRED: ["Abandoned", "bg-[#F1F5F9] text-[#94A3B8]"],
};

function promoState(p: Promo): [string, string] {
  const now = Date.now();
  if (!p.active) return ["Paused", "bg-[#F1F5F9] text-[#475569]"];
  if (p.expiresAt && new Date(p.expiresAt).getTime() < now) return ["Expired", "bg-[#F1F5F9] text-[#94A3B8]"];
  if (p.startsAt && new Date(p.startsAt).getTime() > now) return ["Scheduled", "bg-[#E0F2FE] text-[#075985]"];
  if (p.maxRedemptions != null && p.redemptionCount >= p.maxRedemptions) return ["Used up", "bg-[#F1F5F9] text-[#94A3B8]"];
  return ["Live", "bg-[#DCFCE7] text-[#166534]"];
}

const field = "min-h-[42px] rounded-[8px] border border-[#CBD5E1] bg-white px-3 text-[15px] text-[#0F172A] outline-none focus:border-[#F68A0A]";

const blank = {
  code: "",
  description: "",
  discountType: "FREE_MONTHS" as Promo["discountType"],
  freeMonths: "1",
  percentOff: "20",
  durationMonths: "",
  levels: ["standard", "pro", "elite"] as Level[],
  expiresAt: "",
  maxRedemptions: "",
  onePerInstaller: true,
};

export function MasterPromotions() {
  const [codes, setCodes] = useState<Promo[] | null>(null);
  const [members, setMembers] = useState<MembershipRow[] | null>(null);
  const [state, setState] = useState<"loading" | "ready" | "signedout" | "error">("loading");
  const [form, setForm] = useState(blank);
  const [showForm, setShowForm] = useState(false);
  const [saving, setSaving] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [note, setNote] = useState<{ ok: boolean; text: string } | null>(null);

  const load = useCallback(async () => {
    try {
      const [c, m] = await Promise.all([call<Promo[]>("/promo-codes"), call<MembershipRow[]>("")]);
      setCodes(c);
      setMembers(m);
      setState("ready");
    } catch (e) {
      setState((e as Error).message === "signedout" ? "signedout" : "error");
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const totals = useMemo(() => {
    const live = (members ?? []).filter((m) => ["TRIALING", "ACTIVE", "PAST_DUE"].includes(m.status));
    return {
      liveCodes: (codes ?? []).filter((c) => promoState(c)[0] === "Live").length,
      redemptions: (codes ?? []).reduce((a, c) => a + c.redemptionCount, 0),
      members: live.length,
      free: live.filter((m) => m.status === "TRIALING").length,
    };
  }, [codes, members]);

  const create = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setNote(null);
    try {
      const body = {
        code: form.code.trim().toUpperCase(),
        description: form.description.trim() || null,
        discountType: form.discountType,
        freeMonths: form.discountType === "FREE_MONTHS" ? Number(form.freeMonths) : null,
        percentOff: form.discountType === "PERCENT_OFF" ? Number(form.percentOff) : null,
        durationMonths: form.discountType === "PERCENT_OFF" && form.durationMonths ? Number(form.durationMonths) : null,
        levels: form.levels,
        expiresAt: form.expiresAt ? new Date(`${form.expiresAt}T23:59:59+11:00`).toISOString() : null,
        maxRedemptions: form.maxRedemptions ? Number(form.maxRedemptions) : null,
        onePerInstaller: form.onePerInstaller,
      };
      const made = await call<Promo>("/promo-codes", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
      setNote({ ok: true, text: `${made.code} is live.` });
      setForm(blank);
      setShowForm(false);
      await load();
    } catch (err) {
      setNote({ ok: false, text: (err as Error).message });
    } finally {
      setSaving(false);
    }
  };

  const patch = async (p: Promo, body: Partial<Promo>, done: string) => {
    setBusyId(p.id);
    setNote(null);
    try {
      await call(`/promo-codes/${p.id}`, { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
      setNote({ ok: true, text: done });
      await load();
    } catch (err) {
      setNote({ ok: false, text: (err as Error).message });
    } finally {
      setBusyId(null);
    }
  };

  if (state === "signedout") {
    return <p className="p-8 text-[15px] text-[#475569]">Your session has ended. Sign in again to manage promotions.</p>;
  }

  return (
    <div className="flex flex-col gap-6 p-[clamp(16px,3vw,32px)]">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="m-0 text-[13px] font-bold uppercase tracking-[.1em] text-[#F68A0A]">Admin · Memberships</p>
          <h1 className="m-0 mt-1 font-source-sans text-[30px] font-bold text-[#0F172A]">Promotions</h1>
          <p className="m-0 mt-1 max-w-[680px] text-[15px] text-[#5B6B80]">
            Codes installers enter at membership checkout. A code counts as used when the installer completes checkout.
          </p>
        </div>
        <button
          type="button"
          onClick={() => setShowForm((v) => !v)}
          className="min-h-[44px] rounded-[8px] bg-gradient-to-r from-[#FFE866] to-[#F68A0A] px-5 text-[15px] font-bold text-[#3B1D00]"
        >
          {showForm ? "Close" : "New promotion code"}
        </button>
      </header>

      <div className="flex flex-wrap gap-4">
        {[
          ["Live codes", String(totals.liveCodes), "Can be used at checkout now"],
          ["Times used", String(totals.redemptions), "Completed checkouts with a code"],
          ["Paying members", String(totals.members), "Free period, active or payment due"],
          ["In free period", String(totals.free), "Billing starts when it ends"],
        ].map(([l, v, sub]) => (
          <section key={l} className="flex min-w-[180px] flex-1 flex-col gap-1 rounded-[14px] border border-[#E3E8EF] bg-white p-5">
            <h2 className="m-0 text-[14px] font-semibold text-[#475569]">{l}</h2>
            <div className="font-source-sans text-[30px] font-bold leading-none tabular-nums text-[#0F172A]">{state === "ready" ? v : "–"}</div>
            <div className="text-[13px] text-[#64748B]">{sub}</div>
          </section>
        ))}
      </div>

      {note ? (
        <p role="status" className={`m-0 rounded-[10px] px-4 py-3 text-[15px] font-semibold ${note.ok ? "bg-[#DCFCE7] text-[#166534]" : "bg-[#FEE2E2] text-[#991B1B]"}`}>
          {note.text}
        </p>
      ) : null}

      {showForm ? (
        <form onSubmit={create} className="grid gap-4 rounded-[14px] border border-[#E3E8EF] bg-white p-6 md:grid-cols-2">
          <label className="flex flex-col gap-1 text-[14px] font-semibold text-[#334155]">
            Code
            <input
              required
              value={form.code}
              onChange={(e) => setForm({ ...form, code: e.target.value.toUpperCase() })}
              placeholder="e.g. SPRING20"
              pattern="[A-Za-z0-9_\-]{3,32}"
              title="3 to 32 letters, numbers, dashes or underscores"
              className={`${field} font-mono uppercase tracking-[.06em]`}
            />
          </label>
          <label className="flex flex-col gap-1 text-[14px] font-semibold text-[#334155]">
            Description (staff only)
            <input value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} placeholder="What it's for" className={field} />
          </label>
          <fieldset className="flex flex-col gap-2">
            <legend className="mb-1 text-[14px] font-semibold text-[#334155]">Discount</legend>
            <div className="flex flex-wrap items-center gap-3 text-[15px]">
              <label className="flex items-center gap-2">
                <input type="radio" checked={form.discountType === "FREE_MONTHS"} onChange={() => setForm({ ...form, discountType: "FREE_MONTHS" })} />
                Free months
              </label>
              <label className="flex items-center gap-2">
                <input type="radio" checked={form.discountType === "PERCENT_OFF"} onChange={() => setForm({ ...form, discountType: "PERCENT_OFF" })} />
                Percent off
              </label>
            </div>
            {form.discountType === "FREE_MONTHS" ? (
              <label className="flex items-center gap-2 text-[15px]">
                <input type="number" min={1} max={24} required value={form.freeMonths} onChange={(e) => setForm({ ...form, freeMonths: e.target.value })} className={`${field} w-[90px]`} />
                month(s) free, then billed monthly
              </label>
            ) : (
              <div className="flex flex-wrap items-center gap-2 text-[15px]">
                <input type="number" min={1} max={100} required value={form.percentOff} onChange={(e) => setForm({ ...form, percentOff: e.target.value })} className={`${field} w-[90px]`} />
                % off for
                <input type="number" min={1} max={36} value={form.durationMonths} onChange={(e) => setForm({ ...form, durationMonths: e.target.value })} placeholder="1st" className={`${field} w-[80px]`} />
                month(s)
              </div>
            )}
          </fieldset>
          <fieldset className="flex flex-col gap-2">
            <legend className="mb-1 text-[14px] font-semibold text-[#334155]">Works on</legend>
            <div className="flex flex-wrap gap-2">
              {LEVELS.map(([k, name]) => {
                const on = form.levels.includes(k);
                return (
                  <button
                    key={k}
                    type="button"
                    aria-pressed={on}
                    onClick={() => setForm({ ...form, levels: on ? form.levels.filter((l) => l !== k) : [...form.levels, k] })}
                    className={`min-h-[40px] rounded-full px-4 text-[14px] font-bold ${on ? "bg-[#0B1A2E] text-white" : "bg-[#F1F5F9] text-[#475569]"}`}
                  >
                    {name}
                  </button>
                );
              })}
            </div>
          </fieldset>
          <label className="flex flex-col gap-1 text-[14px] font-semibold text-[#334155]">
            Expires (optional, end of day Sydney time)
            <input type="date" value={form.expiresAt} onChange={(e) => setForm({ ...form, expiresAt: e.target.value })} className={field} />
          </label>
          <label className="flex flex-col gap-1 text-[14px] font-semibold text-[#334155]">
            Use limit (optional)
            <input type="number" min={1} value={form.maxRedemptions} onChange={(e) => setForm({ ...form, maxRedemptions: e.target.value })} placeholder="No limit" className={field} />
          </label>
          <label className="flex items-center gap-2 text-[15px] text-[#334155]">
            <input type="checkbox" checked={form.onePerInstaller} onChange={(e) => setForm({ ...form, onePerInstaller: e.target.checked })} />
            Once per installer
          </label>
          <div className="flex items-center justify-end md:col-span-2">
            <button
              type="submit"
              disabled={saving || form.levels.length === 0}
              className="min-h-[44px] rounded-[8px] bg-[#0B1A2E] px-6 text-[15px] font-bold text-white disabled:opacity-50"
            >
              {saving ? "Creating…" : "Create code"}
            </button>
          </div>
        </form>
      ) : null}

      <section className="overflow-hidden rounded-[14px] border border-[#E3E8EF] bg-white">
        <h2 className="m-0 border-b border-[#E3E8EF] px-5 py-4 text-[17px] font-bold text-[#0F172A]">Promotion codes</h2>
        {state === "loading" ? (
          <p className="m-0 p-5 text-[15px] text-[#64748B]">Loading…</p>
        ) : state === "error" ? (
          <p className="m-0 p-5 text-[15px] text-[#991B1B]">Couldn&apos;t load promotions. Refresh to try again.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[860px] border-collapse text-left text-[14px]">
              <thead className="bg-[#F8FAFC] text-[13px] text-[#475569]">
                <tr>
                  {["Code", "Discount", "Levels", "Used", "Expires", "Status", ""].map((h) => (
                    <th key={h} scope="col" className="px-5 py-3 font-semibold">
                      {h}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {(codes ?? []).map((p) => {
                  const [label, cls] = promoState(p);
                  return (
                    <tr key={p.id} className="border-t border-[#EEF2F6] align-top">
                      <td className="px-5 py-3">
                        <div className="font-mono text-[15px] font-bold tracking-[.06em] text-[#0F172A]">{p.code}</div>
                        {p.description ? <div className="text-[13px] text-[#64748B]">{p.description}</div> : null}
                      </td>
                      <td className="px-5 py-3 text-[#0F172A]">{p.summary}</td>
                      <td className="px-5 py-3 text-[#334155]">{p.levels.map(levelName).join(", ")}</td>
                      <td className="px-5 py-3 tabular-nums text-[#0F172A]">
                        {p.redemptionCount}
                        {p.maxRedemptions != null ? ` of ${p.maxRedemptions}` : ""}
                        {p.onePerInstaller ? <div className="text-[12px] text-[#64748B]">once per installer</div> : null}
                      </td>
                      <td className="px-5 py-3 text-[#334155]">{p.expiresAt ? sydney(p.expiresAt) : "Never"}</td>
                      <td className="px-5 py-3">
                        <span className={`rounded-full px-[10px] py-[3px] text-[12px] font-bold ${cls}`}>{label}</span>
                      </td>
                      <td className="px-5 py-3 text-right">
                        <button
                          type="button"
                          disabled={busyId === p.id}
                          onClick={() => patch(p, { active: !p.active }, `${p.code} ${p.active ? "paused" : "is live again"}.`)}
                          className="min-h-[36px] rounded-[8px] border border-[#CBD5E1] px-3 text-[13px] font-bold text-[#0F172A] disabled:opacity-50"
                        >
                          {p.active ? "Pause" : "Resume"}
                        </button>
                      </td>
                    </tr>
                  );
                })}
                {codes && codes.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="px-5 py-6 text-center text-[#64748B]">
                      No promotion codes yet.
                    </td>
                  </tr>
                ) : null}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <section className="overflow-hidden rounded-[14px] border border-[#E3E8EF] bg-white">
        <h2 className="m-0 border-b border-[#E3E8EF] px-5 py-4 text-[17px] font-bold text-[#0F172A]">Membership checkouts</h2>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[760px] border-collapse text-left text-[14px]">
            <thead className="bg-[#F8FAFC] text-[13px] text-[#475569]">
              <tr>
                {["Installer", "Level", "Price", "Code", "Status", "Started"].map((h) => (
                  <th key={h} scope="col" className="px-5 py-3 font-semibold">
                    {h}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {(members ?? []).map((m) => {
                const [label, cls] = STATUS[m.status] ?? [m.status, "bg-[#F1F5F9] text-[#475569]"];
                return (
                  <tr key={m.id} className="border-t border-[#EEF2F6]">
                    <td className="px-5 py-3">
                      <div className="font-semibold text-[#0F172A]">{m.installer ? `${m.installer.firstName} ${m.installer.lastName}`.trim() : "Unknown"}</div>
                      <div className="text-[13px] text-[#64748B]">{m.installer?.email}</div>
                    </td>
                    <td className="px-5 py-3 text-[#334155]">
                      {levelName(m.level)} · {m.designs >= 1000 ? `${m.designs / 1000}K` : m.designs} designs
                    </td>
                    <td className="px-5 py-3 tabular-nums text-[#334155]">${m.priceMonthly.toLocaleString("en-AU")}/mo ex GST</td>
                    <td className="px-5 py-3 font-mono text-[#0F172A]">{m.promoCode ?? "–"}</td>
                    <td className="px-5 py-3">
                      <span className={`rounded-full px-[10px] py-[3px] text-[12px] font-bold ${cls}`}>{label}</span>
                      {m.status === "TRIALING" && m.trialEndsAt ? <div className="mt-1 text-[12px] text-[#64748B]">until {sydney(m.trialEndsAt)}</div> : null}
                    </td>
                    <td className="px-5 py-3 text-[#334155]">{sydney(m.createdAt)}</td>
                  </tr>
                );
              })}
              {members && members.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-5 py-6 text-center text-[#64748B]">
                    No membership checkouts yet.
                  </td>
                </tr>
              ) : null}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
