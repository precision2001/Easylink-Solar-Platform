"use client";

import { ButtonLink, EmptyCard } from "@/components/customer/portal/PortalParts";
import { PortalPageHeader } from "@/components/customer/portal/CustomerPortalShell";
import { useEffect, useState } from "react";
import { CustomerBookingCard } from "@/components/booking/CustomerBookingCard";
import { ProjectWorkspace } from "@/components/ai/ProjectWorkspace";
import { MyJob } from "@/components/jobs/JobWorkspace";
import { CustomerStcSigning } from "@/components/customer/signing/CustomerStcSigning";
import { CustomerHandover } from "@/components/customer/handover/CustomerHandover";
import { CustomerPreferences } from "@/components/customer/signing/CustomerPreferences";
import { ai, AiNotConnectedError, type RecordRef } from "@/lib/ai-platform/client";
import { useAppSelector } from "@/lib/store/hooks";
import { WhatsAppContact } from "@/components/whatsapp/WhatsAppContact";
import { PowerBillCard } from "@/components/power-bills/PowerBillCard";

/** "My Project": every file, message and step on the customer's install, from EasyLink and every installer assigned. */
export default function CustomerProjectPage() {
  const user = useAppSelector((s) => s.customerAuth.user);
  const [project, setProject] = useState<RecordRef | null>(null);
  const [state, setState] = useState<"loading" | "ready" | "none" | "offline">("loading");

  useEffect(() => {
    ai.projects("customer")
      .then((rows) => {
        const first = rows.find((r) => r.ref.type === "customer") ?? rows[0];
        setProject(first?.ref ?? null);
        setState(first ? "ready" : "none");
      })
      .catch((e: unknown) => setState(e instanceof AiNotConnectedError ? "offline" : "none"));
  }, []);

  return (
    <div className="flex flex-col">
      <main className="mx-auto flex w-full max-w-[1100px] flex-1 flex-col gap-4 px-4 py-5 md:px-5">
        <PortalPageHeader title="My project" intro="Your installation step by step, and every document, photo and message from EasyLink and your installer." />
        <CustomerBookingCard variant="row" />
        <WhatsAppContact title="Questions about your installation?" line="WhatsApp the EasyLink Solar team about bookings, install day or paperwork." context="I have a question about my project." />
        {state === "loading" && <p className="text-[14px] text-[#475569]">Loading…</p>}
        {state === "none" && <EmptyCard icon="project" title="Your project hasn't started yet" actions={<ButtonLink href="/customers/pricing" variant="dark">See price and rebates</ButtonLink>}>Every step of your install shows here once EasyLink has set up your project.</EmptyCard>}
        {state === "offline" && <EmptyCard icon="project" title="Your project files are on the way">They will show here soon.</EmptyCard>}
        <MyJob />
        <PowerBillCard portal="customer" />
        <CustomerStcSigning />
        <CustomerHandover />
        <CustomerPreferences />
        {state === "ready" && project && (
          <>
            <h2 className="m-0 mt-2 font-source-sans text-[20px] font-bold text-[#0F172A]">Everything on your project</h2>
            <ProjectWorkspace portal="customer" project={project} />
          </>
        )}
      </main>
    </div>
  );
}
