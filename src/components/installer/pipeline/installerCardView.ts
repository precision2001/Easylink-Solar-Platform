import type { PipelineLead } from "@/lib/admin/leads-pipeline";
import type { ProjectCardView } from "@/components/pipeline/ProjectCard";
import { leadCardView } from "@/components/master-dashboard/quotes-leads/PipelineLeadCard";
import type { InstallerLeadSummary } from "@/lib/installers/leads";
import { installerLeadStage } from "@/components/installer/pipeline/pipelineStages";

/**
 * An installer's lead on the shared EasyLink project card, by the same rules as
 * the Operations board: the installer leads list carries the same next action,
 * roof design and quotes, so both portals show the same figures for a job.
 */
export function installerCardView(lead: InstallerLeadSummary, href: string): ProjectCardView {
  const row = lead as InstallerLeadSummary & Partial<PipelineLead>;
  const asLead = {
    ...row,
    address: lead.address ?? null,
    source: row.source ?? null,
    estimatedValue: lead.estimatedValue ?? null,
    createdAt: lead.createdAt ?? new Date(0).toISOString(),
    lostReason: row.lostReason ?? null,
    stage: installerLeadStage(lead),
    owner: lead.assignedTo
      ? { id: lead.assignedTo.id, firstName: lead.assignedTo.firstName ?? "", lastName: lead.assignedTo.lastName ?? "" }
      : null,
    nextAction: row.nextAction ?? null,
    respondBy: row.respondBy ?? null,
    responseOverdue: row.responseOverdue ?? false,
  } as unknown as PipelineLead;
  return leadCardView(asLead, { href });
}
