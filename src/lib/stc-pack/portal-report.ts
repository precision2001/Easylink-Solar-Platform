import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { INSTALLER_ACCESS_COOKIE } from "@/lib/auth/installer-cookies";
import { backendAuthedFetch } from "@/lib/server/backend-authed-fetch";
import { fixtureSpv } from "./adapters";
import { compilePack, type CompileInput } from "./compile";
import { applyAcceptances, checkStcPack } from "./engine";
import { sharedAcceptanceLog } from "./acceptance-log";
import type { StcCheck, StcPackReport } from "./types";

type Envelope = { success?: boolean; message?: string; data?: Record<string, unknown> };

function asChecks(value: unknown): StcCheck[] | null {
  if (!Array.isArray(value)) return null;
  const out: StcCheck[] = [];
  for (const row of value) {
    if (!row || typeof row !== "object") return null;
    const item = row as Record<string, unknown>;
    if (typeof item.key !== "string" || typeof item.rule !== "string" || typeof item.finding !== "string") return null;
    if (item.result !== "pass" && item.result !== "fix" && item.result !== "check") return null;
    out.push({ key: item.key, rule: item.rule, result: item.result, finding: item.finding });
  }
  return out;
}

function jsonResponse(status: number, body: unknown, contentType: string | null): NextResponse {
  return new NextResponse(JSON.stringify(body), {
    status,
    headers: { "Content-Type": contentType ?? "application/json" },
  });
}

async function backendData(path: string): Promise<unknown | null> {
  const res = await backendAuthedFetch("installer", path);
  if (res instanceof NextResponse) return null;
  if (!res.ok) {
    await res.text().catch(() => "");
    return null;
  }
  const body = (await res.json().catch(() => null)) as { data?: unknown } | null;
  return body?.data ?? null;
}

/**
 * Run the portal checker when the job's documents have an STC assignment form.
 * Falls back to null when they don't, so the backend result is kept.
 */
export async function reportFromJob(leadId: string): Promise<StcPackReport | null> {
  const lead = (await backendData(`/leads/${leadId}`)) as { customerId?: string; customer?: { id?: string } } | null;
  const customerId = lead?.customerId ?? lead?.customer?.id;
  const [quotes, documents] = await Promise.all([
    backendData(`/quotes?leadId=${encodeURIComponent(leadId)}`),
    customerId
      ? backendData(`/installer-customer-documents?customerId=${encodeURIComponent(customerId)}`)
      : Promise.resolve([]),
  ]);
  const quoteList = Array.isArray(quotes) ? quotes : [];
  const quote = quoteList.find((q) => q && typeof q === "object" && (q as { status?: string }).status === "ACCEPTED") ?? quoteList[0] ?? null;
  const compiled = compilePack({
    leadId,
    lead: lead && typeof lead === "object" ? (lead as CompileInput["lead"]) : null,
    quote: quote && typeof quote === "object" ? (quote as CompileInput["quote"]) : null,
    documents: Array.isArray(documents) ? (documents as CompileInput["documents"]) : [],
  });
  if (!compiled) return null;
  return checkStcPack(compiled.pack, { spv: fixtureSpv(compiled.spvVerified) }, sharedAcceptanceLog().list(leadId));
}

/** The pack checks for a job. The portal checker runs when the assignment form is on the job; otherwise the backend result is used. */
export async function loadPackReport(leadId: string): Promise<{ response: NextResponse; report: StcPackReport | null }> {
  const [res, compiled] = await Promise.all([
    backendAuthedFetch("installer", `/doc-checks/jobs/${leadId}/stc-pack`),
    reportFromJob(leadId).catch(() => null),
  ]);
  if (res instanceof NextResponse) return { response: res, report: null };
  if (res.status === 401 || res.status === 403 || res.status === 404) {
    const text = await res.text();
    return { response: new NextResponse(text, { status: res.status, headers: { "Content-Type": res.headers.get("content-type") ?? "application/json" } }), report: null };
  }
  if (compiled) {
    await res.text().catch(() => "");
    return {
      report: compiled,
      response: jsonResponse(200, { success: true, message: "STC pack checks", data: { leadId, source: "checker", ...compiled } }, "application/json"),
    };
  }
  const text = await res.text();
  const contentType = res.headers.get("content-type");
  let parsed: Envelope;
  try {
    parsed = JSON.parse(text) as Envelope;
  } catch {
    return { response: new NextResponse(text, { status: res.status, headers: { "Content-Type": contentType ?? "text/plain" } }), report: null };
  }
  const checks = asChecks(parsed.data?.checks);
  if (!res.ok || !checks) {
    return { response: jsonResponse(res.status, parsed, contentType), report: null };
  }
  const report = applyAcceptances(checks, sharedAcceptanceLog().list(leadId));
  return {
    report,
    response: jsonResponse(res.status, { ...parsed, data: { ...parsed.data, source: "backend", ...report } }, contentType),
  };
}

/** Name and id from the installer access token. The signature is checked by the backend on the same request. */
export async function installerActor(): Promise<{ id: string; name: string } | null> {
  const token = (await cookies()).get(INSTALLER_ACCESS_COOKIE)?.value;
  if (!token) return null;
  const parts = token.split(".");
  if (parts.length !== 3 || !parts[1]) return null;
  try {
    const json = JSON.parse(Buffer.from(parts[1], "base64url").toString("utf8")) as Record<string, unknown>;
    const id = [json.userId, json.sub, json.id].find((v) => typeof v === "string" && v) as string | undefined;
    const first = typeof json.firstName === "string" ? json.firstName : "";
    const last = typeof json.lastName === "string" ? json.lastName : "";
    const combined = `${first} ${last}`.trim();
    const name =
      (typeof json.name === "string" && json.name) ||
      combined ||
      (typeof json.email === "string" && json.email) ||
      "Signed-in user";
    return { id: id ?? "signed-in", name };
  } catch {
    return null;
  }
}
