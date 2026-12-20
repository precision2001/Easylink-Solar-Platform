import type { QuotedSystem } from "@/lib/power-bills/energyProfile";
/** Browser side of power bills (C02, C68 to C70): upload, Easylink AI read, save. */
export type BillFigures = {
  dailyKwh: number | null;
  peakRate: number | null;
  offPeakRate: number | null;
  supplyCharge: number | null;
  totalAmount: number | null;
  billDays: number | null;
  nmi: string | null;
  retailer: string | null;
};
export type BillField = keyof BillFigures;
export type Mismatch = { field: BillField; label: string; typed: string; onBill: string };
export type PowerBill = {
  id: string;
  leadId: string | null;
  source: string;
  method: "manual" | "ai";
  fileUrl: string | null;
  fileName: string | null;
  mimeType: string | null;
  status: "added" | "read" | "checked" | "saved";
  /** Easylink AI read this bill (chosen, or the check on a typed bill ran). Missing from older servers. */
  readByAi?: boolean;
  figures: BillFigures;
  mismatches: Mismatch[];
  resolvedAt: string | null;
  createdAt: string;
};
export type BillPortal = "customer" | "installer" | "admin";

export const EMPTY_FIGURES: BillFigures = { dailyKwh: null, peakRate: null, offPeakRate: null, supplyCharge: null, totalAmount: null, billDays: null, nmi: null, retailer: null };

export const FIELDS: { key: BillField; label: string; unit?: string; hint?: string; optional?: boolean }[] = [
  { key: "dailyKwh", label: "Average daily usage", unit: "kWh" },
  { key: "peakRate", label: "Peak rate", unit: "c/kWh" },
  { key: "offPeakRate", label: "Off-peak rate", unit: "c/kWh", optional: true },
  { key: "supplyCharge", label: "Daily supply charge", unit: "c/day" },
  { key: "totalAmount", label: "Bill total", unit: "$", optional: true },
  { key: "billDays", label: "Days on the bill", unit: "days", optional: true },
  { key: "nmi", label: "NMI", hint: "10 or 11 characters, near your address or under Supply details" },
  { key: "retailer", label: "Retailer" },
];

async function json<T>(res: Response): Promise<T> {
  const body = (await res.json().catch(() => ({}))) as { data?: T; message?: string };
  if (!res.ok) throw new Error(body.message || "Something went wrong. Please try again.");
  return body.data as T;
}

export async function uploadBill(file: File): Promise<{ url: string; fileName: string; mimeType: string }> {
  const fd = new FormData();
  fd.append("file", file);
  return json(await fetch("/api/power-bills/upload", { method: "POST", body: fd, credentials: "include" }));
}

export async function readBill(fileUrl: string): Promise<{ figures: BillFigures; unclear: BillField[]; missing: BillField[]; warnings: string[] }> {
  return json(await fetch("/api/power-bills/read", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ fileUrl }), credentials: "include" }));
}

export async function loadBill(portal: BillPortal, leadId?: string | null): Promise<{ leadId: string | null; readingOn: boolean; bill: PowerBill | null; system?: QuotedSystem | null }> {
  const path = portal === "customer" && !leadId ? "mine" : `jobs/${leadId}`;
  return json(await fetch(`/api/power-bills/${portal}/${path}`, { credentials: "include", cache: "no-store" }));
}

export async function saveBill(portal: BillPortal, leadId: string, input: { method: "manual" | "ai"; figures: BillFigures; fileUrl?: string | null; fileName?: string | null }): Promise<{ bill: PowerBill; warnings: string[] }> {
  return json(await fetch(`/api/power-bills/${portal}/jobs/${leadId}`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(input), credentials: "include" }));
}

export async function resolveBill(portal: "installer" | "admin", billId: string, keep: "bill" | "typed"): Promise<PowerBill> {
  return json(await fetch(`/api/power-bills/${portal}/${billId}/resolve`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ keep }), credentials: "include" }));
}

/** AEMO NMI check digit, same rule as the backend. */
export function nmiLooksValid(raw: string | null): boolean {
  const s = (raw ?? "").replace(/\s/g, "").toUpperCase();
  if (!/^[A-HJ-NP-Z0-9]{10}[0-9]?$/.test(s)) return false;
  if (s.length === 10) return true;
  let sum = 0;
  [...s.slice(0, 10)].reverse().forEach((ch, i) => {
    let v = ch.charCodeAt(0);
    if (i % 2 === 0) v *= 2;
    for (const d of String(v)) sum += Number(d);
  });
  return (10 - (sum % 10)) % 10 === Number(s[10]);
}
