"use client";

import { useState } from "react";
import { Pill } from "@/components/jobs/ui";
import type { InstallerAccount, InstallerDetail, Note } from "@/lib/admin/installer-accounts";
import { movedText } from "@/lib/admin/installer-accounts";
import { Dialog, Text, area, call, day, input, para, secondary, send, time } from "./shared";

type Done = (message: string) => void;
const str = (f: FormData, k: string) => String(f.get(k) ?? "").trim();
const ROLE: Record<string, string> = { owner: "Owner", sales: "Sales", electrician: "Electrician", crew: "Crew" };
const RoleOptions = () => <>{["crew", "electrician", "sales"].map((r) => <option key={r} value={r}>{ROLE[r]}</option>)}</>;
const linkBtn = "min-h-11 px-1 text-[13.5px] font-bold text-[#0B4A7A] underline-offset-2 hover:underline disabled:opacity-50";

/** Set up a new installer. They choose their own password from an emailed link. */
export function InviteInstaller({ onClose, onDone }: { onClose: () => void; onDone: (id: string, message: string) => void }) {
  return (
    <Dialog title="Invite an installer" submit="Send invitation" onClose={onClose} onSubmit={async (f) => {
      const email = str(f, "email");
      const r = await call<{ id: string; inviteSent: boolean }>("/invite", "POST", { businessName: str(f, "business"), firstName: str(f, "first"), lastName: str(f, "last"), email, phone: str(f, "phone") || null });
      onDone(r.id, r.inviteSent ? `Invitation sent to ${email}. The link lasts 7 days.` : `The account is set up, but the email to ${email} didn't send. Use Send invitation again.`);
    }}>
      <p className={para}>They get an email to choose their own password. Their account is approved straight away, and job offers start once their required documents are in.</p>
      <Text label="Business name" name="business" required minLength={2} maxLength={120} />
      <div className="grid gap-3 sm:grid-cols-2">
        <Text label="First name" name="first" required maxLength={80} />
        <Text label="Last name" name="last" required maxLength={80} />
      </div>
      <Text label="Email" name="email" type="email" required maxLength={200} />
      <Text label="Phone (optional)" name="phone" type="tel" maxLength={40} />
    </Dialog>
  );
}

/** View portal, edit details, sign out everywhere, send the invitation again. */
export function ManageButtons({ i, d, onDone }: { i: InstallerAccount; d: InstallerDetail; onDone: Done }) {
  const [open, setOpen] = useState<"view" | "edit" | "signout" | "invite" | null>(null);
  const [email, setEmail] = useState(i.email);
  const close = () => setOpen(null);
  const done = (m: string) => (close(), onDone(m));
  const name = i.worksFor ? i.name : i.businessName || i.name;
  const newEmail = email.trim().toLowerCase() !== i.email.toLowerCase();
  return (
    <>
      <div className="flex flex-wrap gap-2">
        <button type="button" className={secondary} onClick={() => setOpen("view")}>View portal</button>
        <button type="button" className={secondary} onClick={() => (setEmail(i.email), setOpen("edit"))}>Edit details</button>
        <button type="button" className={secondary} onClick={() => setOpen("signout")}>Sign out everywhere</button>
        {d.invitePending ? <button type="button" className={secondary} onClick={() => setOpen("invite")}>Send invitation again</button> : null}
      </div>
      {open === "view" ? (
        <Dialog title={`View ${name}'s portal?`} submit="View portal" onClose={close} onSubmit={async (f) => {
          await send("/api/admin/portal-view", "POST", { id: i.id, reason: str(f, "reason") });
          window.location.assign("/installers/dashboard/today");
        }}>
          <p className={para}>You see exactly what {i.name} sees, for 30 minutes. You can&apos;t change anything. Your name, the time and your reason are kept in their history.</p>
          <Text label="Why are you looking?" name="reason" required minLength={3} maxLength={300} placeholder="They called about a missing quote" />
        </Dialog>
      ) : null}
      {open === "signout" ? (
        <Dialog title={`Sign ${i.name} out everywhere?`} submit="Sign out everywhere" onClose={close} onSubmit={async () => { await call(`/${i.id}/sign-out`, "POST", {}); done(`${i.name} is signed out. Pages already open stop working within 15 minutes.`); }}>
          <p className={para}>Use this for a lost phone or a shared password. They can sign in again with their password, so send a password reset too if someone else knows it.</p>
        </Dialog>
      ) : null}
      {open === "invite" ? (
        <Dialog title="Send the invitation again?" submit="Send invitation" onClose={close} onSubmit={async () => {
          const r = await call<{ inviteSent: boolean }>(`/${i.id}/invite`, "POST", {});
          if (!r.inviteSent) throw new Error("The email didn't send. Try again in a few minutes.");
          done(`Invitation sent to ${i.email}. The link lasts 7 days.`);
        }}><p className={para}>{i.email} gets a new link to choose a password. The old link stops working.</p></Dialog>
      ) : null}
      {open === "edit" ? (
        <Dialog title={`Edit ${name}`} submit="Save" onClose={close} onSubmit={async (f) => {
          const b = d.ownsBusiness && d.business;
          const r = await call<{ emailChanged: boolean; told: boolean | null }>(`/${i.id}/details`, "PUT", {
            firstName: str(f, "first"), lastName: str(f, "last"), phone: str(f, "phone") || null, address: str(f, "address") || null,
            ...(newEmail ? { email: str(f, "email"), reason: str(f, "reason") } : {}),
            ...(b ? { business: { name: str(f, "bName"), abn: str(f, "abn") || null, phone: str(f, "bPhone") || null, email: str(f, "bEmail") || null, address: str(f, "bAddress") || null } } : {}),
          });
          done(r.emailChanged ? (r.told ? "Saved. Both email addresses were told, and they need to sign in again." : "Saved and signed out, but an email telling them didn't send. Call them.") : "Saved.");
        }}>
          <div className="grid gap-3 sm:grid-cols-2">
            <Text label="First name" name="first" defaultValue={d.firstName} required maxLength={80} />
            <Text label="Last name" name="last" defaultValue={d.lastName} maxLength={80} />
          </div>
          <Text label="Phone" name="phone" type="tel" defaultValue={i.phone ?? ""} maxLength={40} />
          <Text label="Address" name="address" defaultValue={i.address ?? ""} maxLength={300} />
          <Text label="Login email" name="email" type="email" value={email} onChange={(e) => setEmail(e.target.value)} required maxLength={200} />
          {newEmail ? (
            <div className="flex flex-col gap-3 rounded-[10px] bg-[#FEF3C7] p-3">
              <p className="m-0 text-[14px] text-[#78350F]">Check it&apos;s really them first, for example by calling the number on file. We email both addresses and sign them out on every device.</p>
              <Text label="Why is the login email changing?" name="reason" required minLength={3} maxLength={300} />
            </div>
          ) : null}
          {d.ownsBusiness && d.business ? (
            <fieldset className="m-0 flex min-w-0 flex-col gap-3 border-0 border-t border-[#E3E8EF] p-0 pt-3">
              <legend className="float-left mb-1 w-full p-0 text-[16px] font-bold">Business</legend>
              <Text label="Business name" name="bName" defaultValue={d.business.name} required minLength={2} maxLength={120} />
              <Text label="ABN" name="abn" inputMode="numeric" defaultValue={d.business.abn ?? ""} maxLength={20} />
              <Text label="Business phone" name="bPhone" type="tel" defaultValue={d.business.phone ?? ""} maxLength={40} />
              <Text label="Business email" name="bEmail" type="email" defaultValue={d.business.email ?? ""} maxLength={200} />
              <Text label="Business address" name="bAddress" defaultValue={d.business.address ?? ""} maxLength={200} />
            </fieldset>
          ) : null}
        </Dialog>
      ) : null}
    </>
  );
}

/** The files behind the required documents, and anything else the business uploaded. */
export function Files({ files }: { files: InstallerDetail["files"] }) {
  if (!files.length) return <p className="m-0 text-[14px] text-[#5B6B80]">Nothing uploaded yet.</p>;
  return (
    <ul className="m-0 list-none p-0" data-clarity-mask="true">
      {files.map((f) => (
        <li key={f.id} className="flex items-center gap-3 border-t border-[#EEF2F6] py-2 text-[14px]">
          <span className="min-w-0 flex-1 break-words"><b>{f.label}</b><span className="block text-[13px] text-[#5B6B80]">{[f.number, f.expiresAt ? `expires ${day(f.expiresAt)}` : null, `added ${day(f.addedAt)}`].filter(Boolean).join(", ")}</span></span>
          {f.fileUrl?.startsWith("/api/files/") ? <a className={`${secondary} no-underline`} href={f.fileUrl} target="_blank" rel="noreferrer" aria-label={`Open ${f.label}`}>Open</a> : <span className="text-[13px] text-[#5B6B80]">No file</span>}
        </li>
      ))}
    </ul>
  );
}

type Member = InstallerDetail["crew"][number];
export function CrewActions({ installerId, m, onDone }: { installerId: string; m: Member; onDone: Done }) {
  const [open, setOpen] = useState<"role" | "remove" | null>(null);
  const [busy, setBusy] = useState(false);
  if (m.role === "owner") return null;
  const path = `/${installerId}/crew/${m.id}`;
  const done = (t: string) => (setOpen(null), onDone(t));
  async function again() {
    setBusy(true);
    try {
      const r = await call<{ inviteSent: boolean }>(`${path}/invite`, "POST", {});
      onDone(r.inviteSent ? `Invitation sent to ${m.email}.` : `The email to ${m.email} didn't send.`);
    } catch (e) {
      onDone(e instanceof Error ? e.message : "That didn't work.");
    } finally {
      setBusy(false);
    }
  }
  return (
    <span className="flex flex-wrap gap-x-3">
      <button type="button" className={linkBtn} onClick={() => setOpen("role")} aria-label={`Change ${m.name}'s job`}>Change job</button>
      {m.status === "invited" ? <button type="button" disabled={busy} className={linkBtn} onClick={() => void again()}>Send invitation again</button> : null}
      <button type="button" className={`${linkBtn} !text-[#B42318]`} onClick={() => setOpen("remove")} aria-label={`Remove ${m.name}`}>Remove</button>
      {open === "role" ? (
        <Dialog title={`Change ${m.name}'s job`} submit="Save" onClose={() => setOpen(null)} onSubmit={async (f) => { await call(path, "PUT", { role: str(f, "role") }); done(`${m.name} is now ${ROLE[str(f, "role")]}.`); }}>
          <p className={para}>Sales can see quotes and prices for the whole business. Crew and electricians see them only on their own jobs.</p>
          <label className="flex flex-col gap-1 text-[14px] font-semibold text-[#334155]">Job<select name="role" defaultValue={m.role} className={input}><RoleOptions /></select></label>
        </Dialog>
      ) : null}
      {open === "remove" ? (
        <Dialog red title={`Remove ${m.name}?`} submit="Remove" onClose={() => setOpen(null)} onSubmit={async () => { const r = await call<{ jobs: number; bookings: number } | null>(path, "DELETE"); done(`${m.name} is removed from the team.${movedText(r, "the owner")}`); }}>
          <p className={para}>They lose access to this business&apos;s customers and paperwork. Their jobs and coming bookings go to the owner. {m.status === "invited" ? "Their invitation stops working." : "Their own login then waits for your approval, so nobody can give them work. Decline it to stop them signing in."}</p>
        </Dialog>
      ) : null}
    </span>
  );
}

export function AddCrew({ installerId, onDone }: { installerId: string; onDone: Done }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button type="button" className={`${secondary} self-start`} onClick={() => setOpen(true)}>Add crew</button>
      {open ? (
        <Dialog title="Add someone to the team" submit="Add and invite" onClose={() => setOpen(false)} onSubmit={async (f) => {
          const r = await call<{ inviteSent: boolean }>(`/${installerId}/crew`, "POST", { name: str(f, "name"), email: str(f, "email"), phone: str(f, "phone") || null, role: str(f, "role") });
          setOpen(false);
          onDone(r.inviteSent ? `${str(f, "name")} is added and invited by email.` : `${str(f, "name")} is added, but the email didn't send.`);
        }}>
          <Text label="Name" name="name" required minLength={2} maxLength={120} />
          <Text label="Email" name="email" type="email" required maxLength={200} />
          <Text label="Phone (optional)" name="phone" type="tel" maxLength={40} />
          <label className="flex flex-col gap-1 text-[14px] font-semibold text-[#334155]">Job<select name="role" className={input}><RoleOptions /></select></label>
        </Dialog>
      ) : null}
    </>
  );
}

const KIND: Record<Note["kind"], { label: string; button: string; help: string; body: string; tone: "neutral" | "bad" | "info" }> = {
  note: { label: "Note", button: "Add note", help: "Only EasyLink staff can see notes.", body: "Note", tone: "neutral" },
  complaint: { label: "Complaint", button: "Record complaint", help: "Only EasyLink staff can see complaints. It stays open until you record the outcome.", body: "What happened?", tone: "bad" },
  message: { label: "Message", button: "Send message", help: "The installer gets this in their notifications and by email.", body: "Message", tone: "info" },
};

/** Notes, complaints and messages about this account. */
export function Notes({ installerId, notes, onDone }: { installerId: string; notes: Note[]; onDone: Done }) {
  const [open, setOpen] = useState<Note["kind"] | null>(null);
  const [resolving, setResolving] = useState<Note | null>(null);
  const k = open ? KIND[open] : null;
  return (
    <>
      <div className="flex flex-wrap gap-2">
        {(["note", "complaint", "message"] as const).map((x) => <button key={x} type="button" className={secondary} onClick={() => setOpen(x)}>{KIND[x].button}</button>)}
      </div>
      {!notes.length ? <p className="m-0 text-[14px] text-[#5B6B80]">Nothing recorded yet.</p> : (
        <ul className="m-0 list-none p-0" data-clarity-mask="true">
          {notes.map((n) => (
            <li key={n.id} className="flex flex-col gap-1 border-t border-[#EEF2F6] py-2.5 text-[14px]">
              <span className="flex flex-wrap items-center gap-2"><Pill tone={n.status === "resolved" ? "good" : KIND[n.kind].tone}>{KIND[n.kind].label}{n.kind === "complaint" ? (n.status === "open" ? ", open" : ", resolved") : ""}</Pill><span className="text-[13px] text-[#5B6B80]">{n.by}, {time(n.at)}</span></span>
              {n.customer ? <span className="text-[13px] text-[#334155]">Customer: {n.customer}</span> : null}
              <span className="whitespace-pre-wrap break-words">{n.body}</span>
              {n.outcome ? <span className="break-words text-[13.5px] text-[#166534]">Outcome: {n.outcome} ({n.resolvedBy}{n.resolvedAt ? `, ${day(n.resolvedAt)}` : ""})</span> : null}
              {n.kind === "complaint" && n.status === "open" ? <button type="button" className={`${linkBtn} self-start`} onClick={() => setResolving(n)}>Resolve</button> : null}
            </li>
          ))}
        </ul>
      )}
      {open && k ? (
        <Dialog title={k.button} submit={k.button} onClose={() => setOpen(null)} onSubmit={async (f) => {
          const r = await call<{ emailed: boolean | null }>(`/${installerId}/notes`, "POST", { kind: open, body: str(f, "body"), customer: str(f, "customer") || null });
          setOpen(null);
          onDone(open === "message" ? (r.emailed ? "Message sent." : "Message is in their notifications, but the email didn't send.") : "Saved.");
        }}>
          <p className={para}>{k.help}</p>
          {open === "complaint" ? <Text label="Customer (optional)" name="customer" maxLength={120} /> : null}
          <label className="flex flex-col gap-1 text-[14px] font-semibold text-[#334155]">{k.body}<textarea name="body" required minLength={2} maxLength={2000} className={area} /></label>
        </Dialog>
      ) : null}
      {resolving ? (
        <Dialog title="Resolve this complaint" submit="Resolve" onClose={() => setResolving(null)} onSubmit={async (f) => { await call(`/${installerId}/notes/${resolving.id}/resolve`, "POST", { outcome: str(f, "outcome") }); setResolving(null); onDone("Complaint resolved."); }}>
          <label className="flex flex-col gap-1 text-[14px] font-semibold text-[#334155]">What was the outcome?<textarea name="outcome" required minLength={3} maxLength={500} className={area} /></label>
        </Dialog>
      ) : null}
    </>
  );
}
