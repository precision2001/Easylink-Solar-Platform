import type { AiControlResponse } from "@/lib/ai-platform/client";

/** Control panels (Operations): the shapes the backend returns, and the AI rows filled in from the AI control centre. */
export type ControlSource = "policy" | "platform" | "plan" | "account" | "default" | "ai_platform";
export type ControlGroup = "ai" | "messages" | "features" | "tasks" | "limits";

export type ControlRow = {
  key: string;
  label: string;
  group: ControlGroup;
  type: "level" | "switch" | "value";
  value: string | null;
  source: ControlSource;
  why: string;
  agentId?: string;
};

export type PanelListRow = { id: string; kind: "customer" | "installer"; name: string; detail: string | null; signIn: boolean; createdAt: string };

type Count = { panels: number; expected: number };
export type PanelSummary = { customers: Count; jobsWithoutSignIn: Count; installers: Count; complete: boolean; updatedAt: string | null };

export type PanelDetail = {
  id: string;
  kind: "customer" | "installer";
  signIn: boolean;
  createdAt: string;
  name: string;
  email: string | null;
  address: string | null;
  plan: string | null;
  jobs: { id: string; reference: string | null }[];
  rows: ControlRow[];
  changes: { id: string; control: string; oldValue: string | null; newValue: string | null; reason: string | null; setBy: string; createdAt: string }[];
};

export const GROUPS: { key: ControlGroup; title: string }[] = [
  { key: "ai", title: "AI" },
  { key: "messages", title: "Messages and sharing" },
  { key: "features", title: "Features" },
  { key: "tasks", title: "Automatic tasks" },
  { key: "limits", title: "Limits" },
];

export const SOURCE_LABEL: Record<ControlSource, string> = {
  policy: "Policy",
  platform: "EasyLink, for everyone",
  plan: "Plan",
  account: "This account",
  default: "Default",
  ai_platform: "AI control centre",
};

/** "loading" while it is being asked, "offline" when it can't be reached. Neither is ever shown as a setting. */
export type AiState = AiControlResponse | "loading" | "offline";

/** AI run by the AI platform is set there, so its rows are read from there. Other rows come back unchanged. */
export function withAi(row: ControlRow, ai: AiState): ControlRow {
  if (row.source !== "ai_platform" || !row.agentId) return row;
  if (ai === "loading") return { ...row, value: null, why: "Loading…" };
  if (ai === "offline") return { ...row, value: "Unknown", why: "The AI platform can't be reached right now" };
  const { control } = ai;
  const paused = !!control.pausedAgents[row.agentId];

  if (row.agentId === "roof-designer" || row.agentId === "installer-assistant") {
    const off = paused || (row.agentId === "roof-designer" && !!control.familiesOff.roof);
    return { ...row, value: off ? "Off" : "On", why: off ? "Switched off for everyone" : "On for everyone" };
  }

  const agent = ai.agents.find((a) => a.id === row.agentId);
  if (!agent) return { ...row, value: "Unknown", why: "The AI platform doesn't list this agent" };
  if (paused || agent.paused) return { ...row, value: "Shadow", why: "Paused for everyone: it only records what it would do" };
  if (control.globalRecommendOnly) return { ...row, value: agent.label, why: "All agents are set to ask first" };
  return { ...row, value: agent.label, why: "Its highest level for any action, for everyone" };
}

/** Kinds of AI action that are switched off for everyone, whatever each agent's level says. */
export function actionsOff(ai: AiState): string[] {
  return typeof ai === "string" ? [] : ai.families.filter((f) => f.off).map((f) => f.label);
}

export const kindLabel = (k: PanelListRow["kind"], signIn: boolean) => (k === "installer" ? "Installer" : signIn ? "Customer" : "Customer, no sign-in yet");
