import type { PipelineLead } from "@/lib/admin/leads-pipeline";
import {
  PIPELINE_PROJECT_LABEL,
  addressParts,
  pipelineProjectType,
  stageCard,
  suburbLine,
} from "@/lib/admin/pipeline-card";
import { readPhase, type ProjectCardView } from "@/components/pipeline/ProjectCard";
import { formatPersonName, type InstallerLeadSummary } from "@/lib/installers/leads";
import { installerLeadStage } from "@/components/installer/pipeline/pipelineStages";

function money(n: number | null | undefined): string {
  if (typeof n !== "number" || !Number.isFinite(n) || n <= 0) return "—";
  if (n >= 50_000) return `$${Math.round(n / 1000)}k`;
  return new Intl.NumberFormat("en-AU", { style: "currency", currency: "AUD", maximumFractionDigits: 0 }).format(n);
}

function initialsOf(name: string): string {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0]!.toUpperCase())
    .join("");
}

/**
 * An installer's lead on the shared EasyLink project card. The installer
 * leads list carries no next action or system size, so those parts stay
 * empty rather than being filled in.
 */
export function installerCardView(lead: InstallerLeadSummary, href: string): ProjectCardView {
  const asLead = {
    customerName: lead.customerName,
    address: lead.address ?? null,
    source: null,
    roofDesign: null,
    batteryKwh: null,
    projectType: (lead as { projectType?: string | null }).projectType ?? null,
    propertyType: (lead as { propertyType?: string | null }).propertyType ?? null,
    property: lead.design?.title ?? null,
  } as unknown as PipelineLead;
  const type = pipelineProjectType(asLead);
  const parts = addressParts(lead.address);
  const owner = lead.assignedTo ? formatPersonName(lead.assignedTo) : null;
  const lost = lead.status === "LOST";
  return {
    href,
    type,
    typeLabel: PIPELINE_PROJECT_LABEL[type],
    customerName: lead.customerName,
    suburbLine: suburbLine(parts),
    postcodeMissing: !!parts.suburb && !parts.postcode,
    ...stageCard(installerLeadStage(lead)),
    status: lost ? { tone: "late", label: "Lost" } : null,
    metrics: [
      { key: "value", label: "Value", value: money(lead.estimatedValue), icon: "money" },
      {
        key: "intent",
        label: "Intent",
        value: typeof lead.signals?.intent === "number" ? String(lead.signals.intent) : "—",
        icon: "gauge",
      },
      { key: "design", label: "Design", value: lead.design ? (lead.design.status ?? "Started") : "None", icon: "sun" },
    ],
    addon: null,
    nextTitle: lead.design?.title ?? null,
    dueText: null,
    dueLate: false,
    ownerInitials: owner ? initialsOf(owner) : null,
    ownerName: owner,
    supplyPhase: readPhase((lead as { supplyPhase?: string | null }).supplyPhase),
  };
}
