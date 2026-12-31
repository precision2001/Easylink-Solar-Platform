"use client";

import { useEffect, useState } from "react";
import type { StaffLevel } from "@/lib/admin/staff-levels";
import { Dialog, Text, call, day, input, para, secondary, send } from "./shared";

type Options = {
  businessName: string; abn: string | null; unpaidJobs: number; stops: string[];
  documents: { kind: string; label: string; status: string; dueAt: string | null }[];
  people: { memberId: string; name: string; email: string; stop: string | null }[];
};
type Result = { newOwnerId: string; name: string; hasPlan: boolean; receipts: boolean | null; told: boolean };

/** Hand a business to someone in its team. Opens once its required documents are on file and current. */
export function TransferOwner({ installerId, onDone }: { installerId: string; onDone: (newOwnerId: string, message: string) => void }) {
  const [d, setD] = useState<Options | null>(null);
  const [level, setLevel] = useState<StaffLevel | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [open, setOpen] = useState(false);
  useEffect(() => {
    call<Options>(`/${installerId}/owner`).then(setD, (e: Error) => setError(e.message));
    send<{ level: StaffLevel }>("/api/admin/staff-levels/me").then((r) => setLevel(r.level), () => {});
  }, [installerId]);
  if (error) return <p role="alert" className="m-0 text-[14px] text-[#B42318]">{error}</p>;
  if (!d) return null;
  const able = d.people.filter((p) => !p.stop);
  const stops = [...d.stops, ...(able.length ? [] : [d.people.length ? "Nobody in the team can take over yet" : "Add the new owner to the team first"])];
  return (
    <section aria-label="Change owner" className="flex flex-col gap-2 border-t border-[#E3E8EF] pt-3">
      <h3 className="m-0 text-[16px] font-bold">Change owner</h3>
      {stops.length ? (
        <>
          <p className={para}>You can hand this business to someone in its team once these are sorted:</p>
          <ul className="m-0 pl-5 text-[14px] text-[#92400E]">{stops.map((s) => <li key={s}>{s}</li>)}{d.people.filter((p) => p.stop).map((p) => <li key={p.memberId}>{p.name}: {p.stop}</li>)}</ul>
        </>
      ) : level && level !== "OWNER" ? <p className={para}>The documents are in order. Only an EasyLink owner can move the business.</p> : (
        <>
          <p className={para}>The required documents are on file and current, so this business can move.</p>
          <button type="button" className={`${secondary} self-start`} onClick={() => setOpen(true)}>Change owner</button>
        </>
      )}
      {open ? (
        <Dialog red title={`Change the owner of ${d.businessName}`} submit="Change owner" onClose={() => setOpen(false)} onSubmit={async (f) => {
          const get = (k: string) => String(f.get(k) ?? "").trim();
          const r = await call<Result>(`/${installerId}/owner`, "POST", { memberId: get("memberId"), abn: get("abn"), checkedDocuments: f.get("checked") === "on", previousOwner: get("previousOwner"), reason: get("reason") });
          setOpen(false);
          onDone(r.newOwnerId, [
            `${r.name} now owns ${d.businessName}.`, r.told ? "Both people have been emailed." : "An email didn't send, so call them.",
            r.hasPlan ? "The plan still charges the same card. If it's the old owner's card, end the plan in Plan so the new owner can start their own." : "",
            r.receipts === false ? "Stripe receipts still go to the old owner's email." : "",
          ].filter(Boolean).join(" "));
        }}>
          <p className={para}>Jobs, customers, documents, plan and payouts move to the new owner&apos;s login. They accept the tax invoice agreement again.</p>
          <label className="flex flex-col gap-1 text-[14px] font-semibold text-[#334155]">New owner
            <select name="memberId" required defaultValue="" className={input}><option value="" disabled>Choose someone</option>{able.map((p) => <option key={p.memberId} value={p.memberId}>{p.name}, {p.email}</option>)}</select>
          </label>
          <Text label="ABN under the new owner" name="abn" inputMode="numeric" required defaultValue={d.abn ?? ""} maxLength={20} />
          {d.unpaidJobs ? <p className="m-0 text-[13px] text-[#78350F]">{d.unpaidJobs} job{d.unpaidJobs === 1 ? "" : "s"} still to be paid out. The money goes to the new owner. To change the ABN, pay these out first.</p> : null}
          <fieldset className="m-0 min-w-0 border-0 p-0 text-[14px]">
            <legend className="p-0 font-semibold text-[#334155]">Previous owner</legend>
            <label className="flex min-h-11 items-center gap-2"><input type="radio" name="previousOwner" value="stay" defaultChecked className="size-5" />Stays in the team as sales</label>
            <label className="flex min-h-11 items-center gap-2"><input type="radio" name="previousOwner" value="leave" className="size-5" />Leaves the team and loses access</label>
          </fieldset>
          <div className="rounded-[10px] bg-[#F8FAFC] p-3 text-[14px]">
            <ul className="m-0 list-none p-0">{d.documents.map((x) => <li key={x.kind}>{x.label}{x.dueAt ? `, expires ${day(x.dueAt)}` : ""}</li>)}</ul>
            <label className="mt-2 flex items-start gap-2 font-semibold"><input type="checkbox" name="checked" required className="mt-0.5 size-5 shrink-0" />I opened these and they cover the business under its new owner</label>
          </div>
          <Text label="Reason" name="reason" required minLength={3} maxLength={300} />
        </Dialog>
      ) : null}
    </section>
  );
}
