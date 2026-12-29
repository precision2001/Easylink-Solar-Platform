"use client";

import { useCallback, useEffect, useState } from "react";
import { movedText } from "@/lib/admin/installer-accounts";

/**
 * Installer Portal: Crew & accreditations, on real data. The business (name,
 * ABN), the team (owner, sales, electricians, crew) and everyone's licences
 * and accreditations with expiry dates. Replaces the sample-data screen.
 */

type Cred = { id: string; kind: string; number: string; expiresAt: string | null; state: "valid" | "expiring" | "expired" | "no_expiry" };
type Member = { id: string; name: string; email: string; phone: string | null; role: string; status: string; credentials: Cred[] };
type Org = {
  invite?: { id: string; business: string } | null;
  inviteSent?: boolean;
  moved?: { jobs: number; bookings: number };
  myRole: string;
  organisation: { name: string; abn: string | null; abnValid: boolean; phone: string | null; email: string | null; address: string | null };
  members: Member[];
  alerts: { memberId: string; name: string; kind: string; expiresAt: string | null; state: string }[];
};

const KIND: Record<string, string> = {
  electrical_licence: "Electrical licence",
  saa_accreditation: "SAA accreditation",
  battery_endorsement: "Battery endorsement",
  white_card: "White card",
  working_at_heights: "Working at heights",
  other: "Other",
};
const ROLE: Record<string, string> = { owner: "Owner", sales: "Sales", electrician: "Electrician", crew: "Crew" };
const STATE: Record<string, string> = {
  valid: "bg-[#DCFCE7] text-[#14532D]",
  expiring: "bg-[#FEF3C7] text-[#78350F]",
  expired: "bg-[#FEE2E2] text-[#7F1D1D]",
  no_expiry: "bg-[#EEF1F7] text-[#39445A]",
};
const day = (iso: string | null) =>
  iso ? new Date(iso).toLocaleDateString("en-AU", { day: "numeric", month: "short", year: "numeric", timeZone: "Australia/Sydney" }) : "No expiry";
const input = "h-10 rounded-lg border border-[#CBD5E1] bg-white px-3 text-[14px]";
const btn = "h-10 rounded-lg px-4 text-[13.5px] font-bold disabled:opacity-40";

async function call(url: string, method: string, body?: unknown): Promise<Org> {
  const res = await fetch(url, { method, headers: { "Content-Type": "application/json" }, body: body ? JSON.stringify(body) : undefined, cache: "no-store" });
  const b = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(b?.message || `Request failed (${res.status})`);
  return b.data as Org;
}

export function InstallerTeam() {
  const [org, setOrg] = useState<Org | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [biz, setBiz] = useState({ name: "", abn: "", phone: "", email: "", address: "" });
  const [invite, setInvite] = useState({ name: "", email: "", phone: "", role: "crew" });
  const [cred, setCred] = useState<{ memberId: string; kind: string; number: string; expiresAt: string } | null>(null);

  const apply = useCallback((o: Org) => {
    setOrg(o);
    setBiz({ name: o.organisation.name ?? "", abn: o.organisation.abn ?? "", phone: o.organisation.phone ?? "", email: o.organisation.email ?? "", address: o.organisation.address ?? "" });
  }, []);

  useEffect(() => {
    call("/api/installers/org/me", "GET").then(apply).catch((e: unknown) => setError(e instanceof Error ? e.message : "Couldn't load your team"));
  }, [apply]);

  async function run(fn: () => Promise<Org>) {
    setBusy(true);
    setError(null);
    setNotice(null);
    try {
      const next = await fn();
      apply(next);
      if (next.inviteSent === false) setError("They're added, but the invitation email didn't send. Use Send invitation again.");
      return true;
    } catch (e) {
      setError(e instanceof Error ? e.message : "Something went wrong");
      return false;
    } finally {
      setBusy(false);
    }
  }

  const owner = org?.myRole === "owner";

  return (
    <div className="mx-auto flex max-w-[1180px] flex-col gap-4 text-[#0B1324]">
      <div>
        <div className="text-[12px] font-extrabold uppercase tracking-[.14em] text-[#5A6478]">Installer account</div>
        <h1 className="m-0 mt-1 text-[28px] font-bold tracking-tight">Crew &amp; accreditations</h1>
        <p className="m-0 mt-1 text-[13.5px] text-[#39445A]">Add your crew, keep everyone&apos;s licences up to date, and check your business details. Expiring licences are flagged 60 days ahead.</p>
      </div>
      {error && <p className="rounded-xl bg-[#FEE2E2] px-4 py-3 text-[13px] text-[#7F1D1D]">{error}</p>}
      {notice && <p role="status" className="m-0 rounded-xl bg-[#DCFCE7] px-4 py-3 text-[14px] font-semibold text-[#14532D]">{notice}</p>}
      {org?.invite && (
        <section className="flex flex-wrap items-center gap-3 rounded-2xl border border-[#7DD3FC] bg-[#F0F9FF] px-4 py-3 text-[14px]">
          <p className="m-0 min-w-0 flex-1"><b>{org.invite.business}</b> has invited you to join their team. You&apos;ll share their jobs and paperwork, and they&apos;ll see yours.</p>
          <button type="button" disabled={busy} className={`${btn} bg-[#0B1A2E] text-white`} onClick={() => void run(() => call(`/api/installers/org/invites/${org.invite!.id}/accept`, "POST"))}>Accept</button>
        </section>
      )}
      {!org && !error && <p className="text-[13px] text-[#5A6478]">Loading…</p>}

      {org && org.alerts.length > 0 && (
        <section className="rounded-2xl border border-[#FDE68A] bg-[#FFFBEB] px-4 py-3 text-[13px] text-[#78350F]">
          <b>Needs attention</b>
          <ul className="m-0 mt-1 pl-5">
            {org.alerts.map((a, i) => (
              <li key={i}>
                {a.name}: {KIND[a.kind] ?? a.kind} {a.state === "expired" ? "expired" : "expires"} {day(a.expiresAt)}
              </li>
            ))}
          </ul>
        </section>
      )}

      {org && (
        <section className="rounded-2xl border border-[#DCE2EE] bg-white p-4">
          <h2 className="m-0 text-[18px] font-bold">Team</h2>
          {owner && (
            <form
              id="add-person"
              className="mt-3 scroll-mt-20 rounded-xl bg-[#F4F6FA] p-4"
              onSubmit={(e) => {
                e.preventDefault();
                void run(() => call("/api/installers/org/me/members", "POST", { ...invite, phone: invite.phone || null })).then((done) => {
                  if (done) {
                    setNotice(`${invite.name.trim()} is added.`);
                    setInvite({ name: "", email: "", phone: "", role: "crew" });
                  }
                });
              }}
            >
              <h3 className="m-0 text-[15px] font-bold">Add a person</h3>
              <div className="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                <label className="flex flex-col gap-1 text-[13px] font-semibold text-[#334155]">Name
                  <input className={input} required minLength={2} value={invite.name} onChange={(e) => setInvite({ ...invite, name: e.target.value })} />
                </label>
                <label className="flex flex-col gap-1 text-[13px] font-semibold text-[#334155]">Email
                  <input className={input} type="email" required value={invite.email} onChange={(e) => setInvite({ ...invite, email: e.target.value })} />
                </label>
                <label className="flex flex-col gap-1 text-[13px] font-semibold text-[#334155]">Mobile
                  <input className={input} type="tel" value={invite.phone} onChange={(e) => setInvite({ ...invite, phone: e.target.value })} />
                </label>
                <label className="flex flex-col gap-1 text-[13px] font-semibold text-[#334155]">Job
                  <select className={input} value={invite.role} onChange={(e) => setInvite({ ...invite, role: e.target.value })}>
                    {["crew", "electrician", "sales"].map((r) => (
                      <option key={r} value={r}>{ROLE[r]}</option>
                    ))}
                  </select>
                </label>
              </div>
              <div className="mt-3 flex flex-wrap items-center gap-3">
                <button type="submit" disabled={busy || invite.name.trim().length < 2 || !invite.email.includes("@")} className={`${btn} bg-[#F68A0A] text-[#1A1208]`}>
                  Add to team
                </button>
                <span className="text-[13px] text-[#5A6478]">We email them an invitation to join. They choose their own password.</span>
              </div>
            </form>
          )}
          <ul className="m-0 mt-3 flex list-none flex-col gap-3 p-0">
            {org.members.map((m) => (
              <li key={m.id} className="rounded-xl border border-[#EEF1F7] p-3">
                <div className="flex flex-wrap items-center gap-2">
                  <b className="text-[14.5px]">{m.name}</b>
                  <span className="text-[12.5px] text-[#5A6478]">{m.email}</span>
                  {owner && m.role !== "owner" ? (
                    <select
                      aria-label={`Role for ${m.name}`}
                      className="h-8 rounded-lg border border-[#CBD5E1] px-2 text-[12.5px]"
                      value={m.role}
                      disabled={busy}
                      onChange={(e) => void run(() => call(`/api/installers/org/me/members/${m.id}`, "PATCH", { role: e.target.value }))}
                    >
                      {["sales", "electrician", "crew"].map((r) => (
                        <option key={r} value={r}>{ROLE[r]}</option>
                      ))}
                    </select>
                  ) : (
                    <span className="rounded-full bg-[#0B1A2E] px-2 py-0.5 text-[11px] font-bold text-white">{ROLE[m.role] ?? m.role}</span>
                  )}
                  {m.status === "invited" && <span className="rounded-full bg-[#E0F2FE] px-2 py-0.5 text-[11px] font-bold text-[#0C4A6E]">Invited, hasn&apos;t joined yet</span>}
                  {owner && m.status === "invited" && (
                    <button type="button" className="min-h-8 text-[13px] font-bold text-[#0369A1]" disabled={busy} onClick={() => {
                      setBusy(true);
                      setError(null);
                      setNotice(null);
                      call(`/api/installers/org/me/members/${m.id}/invite`, "POST")
                        .then((r) => (r.inviteSent === false ? setError("The email didn't send. Try again in a few minutes.") : setNotice(`Invitation sent again to ${m.email}.`)))
                        .catch((e: unknown) => setError(e instanceof Error ? e.message : "The email didn't send"))
                        .finally(() => setBusy(false));
                    }}>Send invitation again</button>
                  )}
                  {owner && m.role !== "owner" && (
                    <button
                      type="button"
                      className="ml-auto text-[12.5px] font-bold text-[#B91C1C]"
                      disabled={busy}
                      onClick={() => {
                        if (!window.confirm(`Remove ${m.name} from your team? They lose access to your customers. Their jobs and coming bookings move to you.`)) return;
                        let left: Org["moved"];
                        void run(async () => {
                          const next = await call(`/api/installers/org/me/members/${m.id}`, "DELETE");
                          left = next.moved;
                          return next;
                        }).then((ok) => ok && setNotice(`${m.name} is removed.${movedText(left, "you")}${left?.bookings ? " Check the times still work." : ""}`));
                      }}
                    >
                      Remove
                    </button>
                  )}
                </div>
                <div className="mt-2 flex flex-wrap gap-2">
                  {m.credentials.length === 0 && <span className="text-[12.5px] text-[#5A6478]">No licences added yet.</span>}
                  {m.credentials.map((c) => (
                    <span key={c.id} className={`inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1 text-[12px] font-semibold ${STATE[c.state]}`}>
                      {KIND[c.kind] ?? c.kind} {c.number} · {day(c.expiresAt)}
                      <button
                        type="button"
                        aria-label="Remove licence"
                        className="font-extrabold"
                        disabled={busy}
                        onClick={() => void run(() => call(`/api/installers/org/me/members/${m.id}/credentials/${c.id}`, "DELETE"))}
                      >
                        ×
                      </button>
                    </span>
                  ))}
                  <button
                    type="button"
                    className="rounded-lg border border-dashed border-[#CBD5E1] px-2.5 py-1 text-[12px] font-bold text-[#0369A1]"
                    onClick={() => setCred({ memberId: m.id, kind: "electrical_licence", number: "", expiresAt: "" })}
                  >
                    + Licence or accreditation
                  </button>
                </div>
                {cred?.memberId === m.id && (
                  <div className="mt-2 flex flex-wrap items-end gap-2">
                    <select className={input} value={cred.kind} onChange={(e) => setCred({ ...cred, kind: e.target.value })}>
                      {Object.entries(KIND).map(([k, v]) => (
                        <option key={k} value={k}>{v}</option>
                      ))}
                    </select>
                    <input className={input} placeholder="Number" value={cred.number} onChange={(e) => setCred({ ...cred, number: e.target.value })} />
                    <label className="flex flex-col text-[11.5px] text-[#5A6478]">
                      Expires
                      <input type="date" className={input} value={cred.expiresAt} onChange={(e) => setCred({ ...cred, expiresAt: e.target.value })} />
                    </label>
                    <button
                      type="button"
                      disabled={busy || !cred.number.trim()}
                      className={`${btn} bg-[#0B1A2E] text-white`}
                      onClick={async () => {
                        const done = await run(() =>
                          call(`/api/installers/org/me/members/${m.id}/credentials`, "PUT", {
                            kind: cred.kind,
                            number: cred.number.trim(),
                            expiresAt: cred.expiresAt || null,
                          }),
                        );
                        if (done) setCred(null);
                      }}
                    >
                      Save
                    </button>
                    <button type="button" className={`${btn} border border-[#DCE2EE] bg-white`} onClick={() => setCred(null)}>
                      Cancel
                    </button>
                  </div>
                )}
              </li>
            ))}
          </ul>
        </section>
      )}
      {org && (
        <section className="rounded-2xl border border-[#DCE2EE] bg-white p-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="m-0 text-[16px] font-bold">Business</h2>
            {org.organisation.abn && (
              <span className={`rounded-full px-2.5 py-0.5 text-[11.5px] font-extrabold ${org.organisation.abnValid ? STATE.valid : STATE.expired}`}>
                ABN {org.organisation.abnValid ? "checks out" : "doesn't check out"}
              </span>
            )}
          </div>
          <div className="mt-3 grid gap-2 sm:grid-cols-2">
            {(
              [
                ["name", "Business name"],
                ["abn", "ABN"],
                ["phone", "Phone"],
                ["email", "Email"],
                ["address", "Address"],
              ] as const
            ).map(([k, label]) => (
              <label key={k} className="flex flex-col gap-1 text-[12.5px] text-[#5A6478]">
                {label}
                <input className={input} value={biz[k]} disabled={!owner} onChange={(e) => setBiz({ ...biz, [k]: e.target.value })} />
              </label>
            ))}
          </div>
          {owner && (
            <button
              type="button"
              disabled={busy}
              className={`${btn} mt-3 bg-[#F68A0A] text-[#1A1208]`}
              onClick={() => void run(() => call("/api/installers/org/me", "PUT", { ...biz, abn: biz.abn || null }))}
            >
              Save business details
            </button>
          )}
        </section>
      )}

    </div>
  );
}
