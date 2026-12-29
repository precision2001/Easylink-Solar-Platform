import { fetchWithInstallerSession } from "@/lib/installers/installer-fetch-client";
import { compressImageForUpload } from "@/lib/images/compress-browser";
import { documentFileName } from "@/lib/installers/site-documents";

export type InstallerCustomerDocument = {
  id: string;
  installerId: string;
  customerId: string;
  fileName: string;
  mimeType: string;
  sizeBytes: number;
  url: string;
  leadId?: string | null;
  aiLabels?: unknown;
  /** confirmed | needs_review once EasyLink AI has checked it. */
  reviewState?: string | null;
  aiIssues?: unknown;
  /** Who uploaded it, when recorded. */
  uploadedBy?: string | null;
  createdAt: string;
};

type ApiEnvelope<T> = {
  success?: boolean;
  message?: string;
  data?: T;
};

export async function fetchInstallerCustomerDocuments(
  customerId: string,
  init?: RequestInit,
): Promise<InstallerCustomerDocument[]> {
  const res = await fetchWithInstallerSession(
    `/api/installers/customers/${encodeURIComponent(customerId)}/documents`,
    { cache: "no-store", ...init },
  );
  const json = (await res.json()) as ApiEnvelope<InstallerCustomerDocument[]>;
  if (!res.ok) {
    throw new Error(json.message || "Failed to load documents");
  }
  return Array.isArray(json.data) ? json.data : [];
}

export async function uploadInstallerCustomerDocument(
  customerId: string,
  file: File,
  /** The job it belongs to, and which document it is (site-documents.ts). */
  filing?: { leadId?: string; type?: string; slot?: string },
): Promise<InstallerCustomerDocument> {
  const formData = new FormData();
  // Images are shrunk before upload (lib/images/policy.ts); other files untouched.
  const small = await compressImageForUpload(file);
  formData.set("file", small, filing?.type ? documentFileName(filing.type, small.name) : small.name);
  if (filing?.leadId) formData.set("leadId", filing.leadId);
  if (filing?.slot ?? filing?.type) formData.set("slot", (filing.slot ?? filing.type)!);

  const res = await fetchWithInstallerSession(
    `/api/installers/customers/${encodeURIComponent(customerId)}/documents`,
    {
      method: "POST",
      body: formData,
    },
  );
  const json = (await res.json()) as ApiEnvelope<InstallerCustomerDocument>;
  if (!res.ok || !json.data) {
    throw new Error(json.message || "Failed to upload document");
  }
  return json.data;
}

/** Takes a document off the job. It stays in the document trail and can be put back. */
export async function deleteInstallerCustomerDocument(id: string, reason?: string): Promise<void> {
  const res = await fetchWithInstallerSession(
    `/api/installers/customer-documents/${encodeURIComponent(id)}`,
    { method: "DELETE", headers: { "Content-Type": "application/json" }, body: JSON.stringify(reason ? { reason } : {}) },
  );
  const json = (await res.json()) as ApiEnvelope<unknown>;
  if (!res.ok) {
    throw new Error(json.message || "Failed to delete document");
  }
}

export function formatDocumentSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}
