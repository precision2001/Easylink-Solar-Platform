import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import type { Acceptance } from "./types";

/** Who accepted a Check, and when. Rows are appended; a later row for the same rule replaces it. */
export interface AcceptanceLog {
  list(leadId: string): Acceptance[];
  append(leadId: string, acceptance: Acceptance): void;
}

export function memoryAcceptanceLog(): AcceptanceLog {
  const rows = new Map<string, Acceptance[]>();
  return {
    list(leadId) {
      return rows.get(leadId) ?? [];
    },
    append(leadId, acceptance) {
      const current = rows.get(leadId) ?? [];
      rows.set(leadId, [...current.filter((r) => r.ruleKey !== acceptance.ruleKey), acceptance]);
    },
  };
}

type FileShape = Record<string, Acceptance[]>;

/**
 * JSON file beside the process, not a database table. Survives a restart of this
 * server. A deploy that replaces the disk does not. The backend audit row written
 * when the pack is cleared is the durable copy.
 */
export function fileAcceptanceLog(file = path.join(os.tmpdir(), "easylink-stc-pack-acceptances.json")): AcceptanceLog {
  const read = (): FileShape => {
    try {
      return JSON.parse(fs.readFileSync(file, "utf8")) as FileShape;
    } catch {
      return {};
    }
  };
  return {
    list(leadId) {
      return read()[leadId] ?? [];
    },
    append(leadId, acceptance) {
      const all = read();
      const current = all[leadId] ?? [];
      all[leadId] = [...current.filter((r) => r.ruleKey !== acceptance.ruleKey), acceptance];
      fs.mkdirSync(path.dirname(file), { recursive: true });
      fs.writeFileSync(file, JSON.stringify(all));
    },
  };
}

let shared: AcceptanceLog | null = null;

export function sharedAcceptanceLog(): AcceptanceLog {
  if (!shared) shared = fileAcceptanceLog();
  return shared;
}
