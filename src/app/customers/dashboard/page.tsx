"use client";

import { useMemo, useState } from "react";
import { toast } from "react-toastify";
import { askEasylinkAi } from "@/components/ai-chat/EasylinkAiChatbot";
import { CustomerBookingCard } from "@/components/booking/CustomerBookingCard";
import { CustomerPortalShell } from "@/components/customer/portal/CustomerPortalShell";
import { PortalIcon } from "@/components/customer/portal/PortalIcon";
import { ButtonLink, EmptyNote, JourneySteps, Panel, Skeleton, Stat } from "@/components/customer/portal/PortalParts";
import { DesignChoices } from "@/components/customer/portal/DesignChoices";
import { usePortalHome } from "@/components/customer/home3d/PortalHomeContext";
import { DrillFigure } from "@/components/shared/DrillFigure";
import { formatOptionPrice, selectDesignOption } from "@/lib/customers/design-options";
import { EMPTY_VALUE, selectedDesignOption } from "@/lib/customers/dashboard-summary";
import { insightsFor } from "@/lib/customers/next-best-step";
import { savingsFor, savingsFromBill } from "@/lib/power-bills/portalSavings";

/** Home: the frame shows the 3D home and the next step; this is everything under it. */
export default function CustomerDashboardPage() {
  const { journey, journeyLoading, options, optionsLoading, optionsError, setOptions, steps } = usePortalHome();
  const [savingKey, setSavingKey] = useState<string | null>(null);

  async function choose(key: string) {
    if (savingKey) return;
    setSavingKey(key);
    try {
      setOptions(await selectDesignOption(key));
      toast.success("Saved. That's your selected system.");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not save your choice");
    } finally {
      setSavingKey(null);
    }
  }

  const design = selectedDesignOption(options);
  const loading = optionsLoading || journeyLoading;
  const insights = useMemo(() => insightsFor(options), [options]);

  const price = design ? (design.priceAfterStc && design.priceAfterStc > 0 ? design.priceAfterStc : design.price) : 0;
  const project = journey ? { type: "record" as const, kind: "lead" as const, id: journey.leadId, label: "Your project" } : null;

  return (
    <CustomerPortalShell>
      <CustomerBookingCard variant="row" />

      <Panel title="Your solar journey" meta="Every step explained. We update it as your job moves.">
        {loading ? <Skeleton className="h-[84px]" /> : <JourneySteps milestones={steps} />}
      </Panel>

      {optionsError ? <p role="alert" className="m-0 rounded-[14px] border border-[#FCA5A5] bg-[#FEF2F2] px-4 py-3 text-[14px] text-[#991B1B]">{optionsError}. Refresh the page to try again.</p> : null}

      <div>
        <Panel
          title={design ? `Selected: ${design.title}` : "Your system"}
          meta={design ? (options?.locked ? "Approved" : "You can still change it") : undefined}
        >
          {optionsLoading ? (
            <div className="grid grid-cols-2 gap-3">
              {[0, 1, 2, 3].map((i) => (
                <Skeleton key={i} className="h-[74px]" />
              ))}
            </div>
          ) : design ? (
            <>
              <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
                <Stat label="Solar" value={design.kw > 0 ? <DrillFigure start={project} label={`Solar: ${design.kw.toFixed(1)} kW`}>{`${design.kw.toFixed(1)} kW`}</DrillFigure> : EMPTY_VALUE} hint={design.panelCount > 0 ? `${design.panelCount} panels` : "Panel count at quote"} />
                <Stat
                  label="Battery"
                  value={design.batteryKwh && design.batteryKwh > 0 ? `${design.batteryKwh} kWh` : "None yet"}
                  hint={design.batteryModel ?? (design.batteryKwh ? "Model at quote" : "Can be added later")}
                />
                <Stat label="Est. savings" value={savingsFor(design) > 0 ? `${formatOptionPrice(savingsFor(design))}/yr` : EMPTY_VALUE} hint={savingsFromBill(design) ? "first year, on your power bill" : "first year"} tone="good" />
                <Stat label="Your price" value={price > 0 ? <DrillFigure start={project} label={`Your price: ${formatOptionPrice(price)}`}>{formatOptionPrice(price)}</DrillFigure> : EMPTY_VALUE} hint={design.priceAfterStc ? "after STCs, incl. GST" : "incl. GST"} />
              </div>
              <div className="flex flex-wrap gap-x-5 gap-y-2 text-[14px] font-semibold">
                <a href="/customers/design" className="text-[#1D4ED8] hover:underline">
                  See the full design
                </a>
                <button type="button" onClick={() => askEasylinkAi(`Explain my ${design.title} system: why this size, and what affects my savings?`)} className="flex items-center gap-1.5 text-[#1D4ED8] hover:underline">
                  <PortalIcon name="spark" size={15} />
                  Ask AI to explain it
                </button>
              </div>
            </>
          ) : (
            <EmptyNote icon="design" title="No system chosen yet">
              Pick one of your designs below, or start a new one. Your savings and price show here once you do.
            </EmptyNote>
          )}
        </Panel>
      </div>

      <div className="grid gap-5 md:grid-cols-2 md:max-xl:*:last:col-span-2 xl:grid-cols-3">
        <Panel title="My installer">
          <EmptyNote icon="shield" title="Matched by EasyLink">
            Your accredited local installer appears here once your job is booked. EasyLink checks their licence and insurance.
          </EmptyNote>
          <ButtonLink href="/customers/messages" variant="quiet" icon="messages">
            Message EasyLink
          </ButtonLink>
        </Panel>

        <Panel title={<span className="flex items-center gap-2"><PortalIcon name="spark" size={17} className="text-[#F68A0A]" />EasyLink AI noticed</span>}>
          {optionsLoading ? (
            <Skeleton className="h-28" />
          ) : insights.length ? (
            <ul className="m-0 flex list-none flex-col gap-3 p-0">
              {insights.map((it) => (
                <li key={it.text} className="flex gap-3 text-[14px] leading-[1.5] text-[#334155]">
                  <span className="mt-0.5 flex size-7 shrink-0 items-center justify-center rounded-full bg-[#FFF4D6] text-[#B45309]">
                    <PortalIcon name={it.icon} size={15} />
                  </span>
                  {it.text}
                </li>
              ))}
            </ul>
          ) : (
            <p className="m-0 text-[14px] leading-[1.5] text-[#475569]">Once you choose a system, EasyLink AI points out what matters about it here.</p>
          )}
        </Panel>

        <Panel title="Shortcuts">
          <div className="flex flex-col gap-2">
            {[
              { href: "/designs", label: "Design another system", icon: "design" as const },
              { href: "/customers/project", label: "Track my project", icon: "project" as const },
              { href: "/customers/payments", label: "Payments and receipts", icon: "payments" as const },
              { href: "/customers/products", label: "Add a battery or EV charger", icon: "battery" as const },
            ].map((l) => (
              <a key={l.href} href={l.href} className="flex min-h-[46px] items-center gap-3 rounded-[12px] bg-[#F4F6FA] px-3.5 text-[14px] font-semibold text-[#0F172A] no-underline hover:bg-[#EAEFF5]">
                <PortalIcon name={l.icon} size={18} className="text-[#5B6B80]" />
                <span className="flex-1">{l.label}</span>
                <PortalIcon name="arrow" size={16} className="text-[#94A3B8]" />
              </a>
            ))}
          </div>
        </Panel>
      </div>

      <DesignChoices options={options} loading={optionsLoading} savingKey={savingKey} onChoose={(k) => void choose(k)} />
    </CustomerPortalShell>
  );
}
