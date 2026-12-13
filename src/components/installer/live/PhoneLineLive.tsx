"use client";

import { useState } from "react";
import { State } from "./Shell";
import { day, useLive } from "./useLive";

type D = {
  myRole: string;
  areas: { code: string; label: string }[];
  line: { status: string; areaLabel: string; phoneNumber: string | null; requestedAt: string; declineReason: string | null; activatedAt: string | null; lastError: string | null } | null;
  team: { memberId: string; name: string; role: string; hasPhoneLogin: boolean; username: string | null }[];
};

const STATUS: Record<string, string> = {
  requested: "Waiting for EasyLink to approve",
  provisioning: "Being set up",
  failed: "Set-up paused: EasyLink is looking into it",
  active: "Live",
  declined: "Not approved",
  released: "Number given back",
};
const primary = "rounded-lg bg-[#1E3A8A] px-3 py-1.5 text-[13px] font-semibold text-white disabled:opacity-50";
const btn = "rounded-lg border border-[#DCE2EE] px-3 py-1.5 text-[13px] font-semibold disabled:opacity-50";

/** Your business phone number on EasyLink's phone system: ask, wait for approval, then add your team. */
export function PhoneLineLive() {
  const { data, error, reload } = useLive<D>("/api/installers/phone/me");
  const [area, setArea] = useState("02");
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  const owner = data?.myRole === "owner";
  const canAsk = !data?.line || ["declined", "released"].includes(data.line.status);

  async function post(url: string, body: unknown) {
    setBusy(true);
    setMsg(null);
    try {
      const r = await fetch(url, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
      const b = await r.json().catch(() => ({}));
      if (!r.ok) throw new Error(b?.message || "That didn't go through");
      reload();
    } catch (e) {
      setMsg(e instanceof Error ? e.message : "That didn't go through");
    } finally {
      setBusy(false);
    }
  }

  return (
    <section aria-labelledby="line-h" className="rounded-2xl border border-[#DCE2EE] bg-white p-4">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h2 id="line-h" className="m-0 text-[16px] font-bold">Your business phone number</h2>
        <span className="text-[12.5px] text-[#5A6478]">Live · on EasyLink&apos;s phone system</span>
      </div>
      <State error={error} loading={!data && !error} />
      {msg && <p role="alert" className="mb-0 mt-2 text-[13px] font-semibold text-[#B42318]">{msg}</p>}
      {data && (
        <div className="mt-2 text-[13px]">
          {data.line && (
            <p className="m-0">
              {data.line.phoneNumber && <strong className="mr-2 text-[18px]">{data.line.phoneNumber}</strong>}
              <span className="rounded bg-[#EEF2FF] px-1.5 py-0.5 font-semibold">{STATUS[data.line.status] ?? data.line.status}</span>
              <span className="ml-2 text-[#5A6478]">
                {data.line.areaLabel} · asked {day(data.line.requestedAt)}{data.line.activatedAt ? ` · live since ${day(data.line.activatedAt)}` : ""}
              </span>
            </p>
          )}
          {data.line?.status === "declined" && data.line.declineReason && <p className="mb-0 mt-1 text-[#5A6478]">Reason: {data.line.declineReason}</p>}
          {data.line?.status === "active" && (
            <>
              <p className="mb-0 mt-1 text-[#5A6478]">Callers hear your business name and the recording notice, then ring your team during business hours. Out of hours or when nobody answers, they press 1 for a call back, which rings your team when someone is free. Your calls show this number as caller ID.</p>
              {data.team.some((m) => m.hasPhoneLogin) && (
                <button type="button" className={`${primary} mt-2`} onClick={() => window.open("/api/installers/phone/login", "easylink-phone", "width=420,height=640")}>Open your phone</button>
              )}
            </>
          )}

          {canAsk && (owner ? (
            <div className="mt-2 flex flex-wrap items-end gap-2">
              <label className="flex flex-col gap-1">
                <span className="font-semibold">Area for your number</span>
                <select className="rounded-lg border border-[#DCE2EE] px-2 py-1.5" value={area} onChange={(e) => setArea(e.target.value)}>
                  {data.areas.map((a) => <option key={a.code} value={a.code}>{a.label}</option>)}
                </select>
              </label>
              <button type="button" className={primary} disabled={busy} onClick={() => post("/api/installers/phone/request", { areaCode: area })}>Ask EasyLink for a number</button>
              <span className="basis-full text-[12.5px] text-[#5A6478]">EasyLink Ops approves each number before it&apos;s set up.</span>
            </div>
          ) : <p className="mb-0 mt-2 text-[#5A6478]">Your business owner can ask EasyLink for a phone number.</p>)}

          {data.line?.status === "active" && (
            <div className="mt-3">
              <h3 className="m-0 text-[14px] font-bold">Who answers</h3>
              <ul className="m-0 mt-1 list-none p-0">
                {data.team.map((m) => (
                  <li key={m.memberId} className="flex flex-wrap items-center gap-2 border-t border-[#EEF1F7] py-1.5">
                    <span className="grow"><strong>{m.name}</strong> <span className="text-[#5A6478]">· {m.role}</span></span>
                    {m.hasPhoneLogin ? <span className="text-[#166534]">Phone login ready</span>
                      : owner ? <button type="button" className={btn} disabled={busy} onClick={() => post("/api/installers/phone/seats", { memberId: m.memberId })}>Give a phone login</button>
                        : <span className="text-[#5A6478]">No phone login</span>}
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>
      )}
    </section>
  );
}
