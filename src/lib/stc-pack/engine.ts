import { defaultAbn, defaultCec, defaultSpv, type AbnLookup, type CecCatalogue, type SpvVerifier } from "./adapters";
import { unreadReader, type UnstructuredReader } from "./reader";
import {
  ruleAccreditation,
  ruleBatteryStcs,
  ruleCecAndRatio,
  ruleContacts,
  ruleDates,
  ruleDiscount,
  ruleEquipmentSerials,
  ruleGeotag,
  rulePanelSerials,
  ruleSignatures,
  ruleSolarStcs,
  ruleSystemSize,
} from "./rules";
import type { Acceptance, CompiledStcPack, StcCheck, StcCheckView, StcPackReport } from "./types";

export type CheckerDeps = {
  reader?: UnstructuredReader;
  spv?: SpvVerifier;
  cec?: CecCatalogue;
  abn?: AbnLookup;
};

/** Run the 12 rules on a compiled pack. Deterministic fields win; the reader is only asked about scans and photos. */
export async function checkStcPack(pack: CompiledStcPack, deps: CheckerDeps = {}, acceptances: Acceptance[] = []): Promise<StcPackReport> {
  const full = {
    reader: deps.reader ?? unreadReader,
    spv: deps.spv ?? defaultSpv,
    cec: deps.cec ?? defaultCec,
    abn: deps.abn ?? defaultAbn,
  };
  const checks: StcCheck[] = [
    await ruleSignatures(pack, full),
    await ruleDates(pack, full),
    ruleSystemSize(pack),
    ruleSolarStcs(pack),
    ruleBatteryStcs(pack),
    rulePanelSerials(pack, full),
    ruleEquipmentSerials(pack),
    await ruleGeotag(pack, full),
    ruleAccreditation(pack),
    ruleCecAndRatio(pack, full),
    ruleContacts(pack, full),
    ruleDiscount(pack),
  ];
  return applyAcceptances(checks, acceptances);
}

export function applyAcceptances(checks: StcCheck[], acceptances: Acceptance[]): StcPackReport {
  const byKey = new Map(acceptances.map((a) => [a.ruleKey, a]));
  const views: StcCheckView[] = checks.map((c) => {
    const acceptance = c.result === "check" ? byKey.get(c.key) : undefined;
    return acceptance ? { ...c, acceptance } : { ...c };
  });
  const fix = views.filter((c) => c.result === "fix").length;
  const check = views.filter((c) => c.result === "check" && !c.acceptance).length;
  const ready = fix === 0 && check === 0;
  return {
    checks: views,
    ready,
    fix,
    check,
    canSend: ready,
    blockReason: fix > 0 ? `${fix} item${fix === 1 ? "" : "s"} to fix before the pack can be sent` : check > 0 ? `${check} check${check === 1 ? "" : "s"} still need a person to accept` : null,
  };
}

/** A person may accept a Check. A Fix cannot be accepted. */
export function acceptCheck(report: StcPackReport, acceptance: Acceptance): { ok: true; report: StcPackReport } | { ok: false; error: string } {
  const check = report.checks.find((c) => c.key === acceptance.ruleKey);
  if (!check) return { ok: false, error: "That check is not on this pack" };
  if (check.result === "fix") return { ok: false, error: "A Fix has to be corrected. It cannot be accepted" };
  if (check.result === "pass") return { ok: false, error: "That check already passed" };
  if (acceptance.note.trim().length < 3) return { ok: false, error: "Say why this is being accepted" };
  const others = report.checks.filter((c) => c.acceptance && c.key !== acceptance.ruleKey).map((c) => c.acceptance!);
  return { ok: true, report: applyAcceptances(report.checks, [...others, { ...acceptance, note: acceptance.note.trim() }]) };
}
