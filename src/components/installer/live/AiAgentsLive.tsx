"use client";

import { LiveShell } from "./Shell";
import { PhoneLineLive } from "./PhoneLineLive";
import { useLive } from "./useLive";

const AGENTS = [
  { name: "Receptionist", kind: "Voice · answers your line when nobody can", does: ["Books a site visit in your calendar", "Takes a message as a callback task", "Sends a confirmation text"] },
  { name: "Reminder", kind: "Voice · confirms visits and installs 48 hours ahead", does: ["Confirms or moves the appointment", "Updates the job", "Texts the new time"] },
  { name: "Proposal follow-up", kind: "Voice · 3 days after a customer opens a proposal", does: ["Answers questions about the proposal", "Books a call with you", "Logs the outcome on the lead"] },
  { name: "Web chat", kind: "Chat · on your website", does: ["Captures a lead into Customers", "Books a site visit", "Hands the chat to your Inbox"] },
];

const LIMITS = [
  "Every call and chat says it's an AI assistant.",
  "Calls only from 9 am to 8 pm on weekdays and 9 am to 5 pm on Saturdays, never on Sundays or national public holidays, in the customer's time zone.",
  "Never offers a discount or changes a price (POL-DISC-02).",
  "Never signs, submits or approves anything (POL-SIGN-01).",
  "Anyone upset, unwell or vulnerable goes to a person straight away (POL-CARE-01).",
  "Nobody who has said no to calls or texts is contacted (POL-CONTACT-01).",
];

type Line = { line: { status: string } | null };

/** AI agents & numbers: your phone line is live; agents are switched on by EasyLink once your line is live. */
export function AiAgentsLive() {
  const { data } = useLive<Line>("/api/installers/phone/me");
  const lineLive = data?.line?.status === "active";
  return (
    <LiveShell eyebrow="Communication" title="AI agents & numbers" intro="Your business phone number, and the EasyLink AI agents that can work on it. EasyLink Operations switches agents on for your line; the limits below always apply and can't be turned off.">
      <PhoneLineLive />
      <section aria-labelledby="ag-h" className="rounded-2xl border border-[#DCE2EE] bg-white p-4">
        <h2 id="ag-h" className="m-0 text-[16px] font-bold">Agents</h2>
        <p className="m-0 mt-1 text-[13px] text-[#5A6478]">
          {lineLive ? "Your line is live. None of these agents is switched on for it yet: ask EasyLink Operations when you're ready." : "Agents work on your business phone number, so they can be switched on once your number is live."}
        </p>
        <ul className="m-0 mt-3 grid list-none gap-3 p-0 md:grid-cols-2">
          {AGENTS.map((a) => (
            <li key={a.name} className="rounded-xl border border-[#EEF1F7] p-3 text-[13px]">
              <div className="flex items-baseline justify-between gap-2"><strong className="text-[14px]">{a.name}</strong><span className="rounded bg-[#F1F5F9] px-1.5 py-0.5 text-[11px] font-bold text-[#5B6B80]">Off</span></div>
              <div className="text-[#5A6478]">{a.kind}</div>
              <ul className="m-0 mt-1 pl-5">{a.does.map((d) => <li key={d}>{d}</li>)}</ul>
            </li>
          ))}
        </ul>
      </section>
      <section aria-labelledby="lim-h" className="rounded-2xl border border-[#DCE2EE] bg-white p-4">
        <h2 id="lim-h" className="m-0 text-[16px] font-bold">Limits EasyLink sets for every installer</h2>
        <ul className="m-0 mt-2 pl-5 text-[13px]">{LIMITS.map((l) => <li key={l}>{l}</li>)}</ul>
      </section>
    </LiveShell>
  );
}
