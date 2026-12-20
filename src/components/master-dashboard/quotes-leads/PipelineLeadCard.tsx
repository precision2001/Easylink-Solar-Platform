"use client";

import { initials, personName, type PipelineLead } from "@/lib/admin/leads-pipeline";
import { cardValue, pipelineCardModel, quoteCount, suburbLine, type PipelineCardMetric } from "@/lib/admin/pipeline-card";
import { ProjectCard, readPhase, type CardFaceSize, type ProjectCardMetric, type ProjectCardView } from "@/components/pipeline/ProjectCard";

function iconFor(m: PipelineCardMetric): ProjectCardMetric["icon"] {
  if (m.key === "rating") return m.label === "Intent" ? "gauge" : m.label === "Value" ? "money" : "star";
  if (m.key === "capacity") return m.label === "Storage" || m.hint === "Storage" || m.hint === "Battery" ? "battery" : "sun";
  return m.label === "System" ? "sun" : "money";
}

/**
 * Three figures, matching the customer record: system size (or battery), the
 * selected quote (or "from" several options, or the estimate), and every quote
 * on the lead.
 */
function cardMetrics(lead: PipelineLead, metrics: PipelineCardMetric[]): ProjectCardMetric[] {
  const capacity = metrics[1];
  const money = cardValue(lead);
  const n = quoteCount(lead);
  return [
    capacity
      ? { key: capacity.key, label: capacity.label, value: capacity.value, icon: iconFor(capacity) }
      : { key: "capacity", label: "Capacity", value: "—", icon: "sun" },
    { key: "value", label: money.label, value: money.value, icon: "money" },
    { key: "quotes", label: n === 1 ? "Quote" : "Quotes", value: n == null ? "—" : `${n} in all`, icon: "money" },
  ];
}

/** One live lead as the shared EasyLink project card's view. */
export function leadCardView(
  lead: PipelineLead,
  opts: { busy?: boolean; menuSpace?: boolean; href?: string } = {},
): ProjectCardView {
  const model = pipelineCardModel(lead);
  return {
    href: opts.href ?? `/master/customers/${lead.id}`,
    type: model.type,
    typeLabel: model.typeLabel,
    customerName: model.customerName,
    suburbLine: suburbLine(model),
    postcodeMissing: !!model.suburb && !model.postcode,
    stageIndex: model.stageIndex,
    stageLabel: model.stageLabel,
    accent: model.accent,
    status: model.status,
    metrics: cardMetrics(lead, model.metrics),
    addon: model.droneCleaning ? { title: "Drone cleaning membership", text: "On this customer's account" } : null,
    nextTitle: model.nextTitle,
    dueText: model.dueText,
    dueLate: model.overdue,
    ownerInitials: lead.owner ? initials(lead.owner) : null,
    ownerName: lead.owner ? personName(lead.owner) : null,
    busy: opts.busy ?? false,
    menuSpace: opts.menuSpace ?? false,
    supplyPhase: readPhase(lead.supplyPhase),
    systemKw: model.systemKw,
    batteryKwh: model.batteryKwh,
  };
}

/** Operations pipeline card: one live lead on the shared EasyLink project card. */
export function PipelineLeadCard({
  lead,
  busy = false,
  menuSpace = false,
  size = "full",
}: {
  lead: PipelineLead;
  busy?: boolean;
  /** Leave room in the top-right corner for the board's move menu. */
  menuSpace?: boolean;
  size?: CardFaceSize;
}) {
  return <ProjectCard size={size} view={leadCardView(lead, { busy, menuSpace })} />;
}
