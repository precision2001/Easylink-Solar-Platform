import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { backendAuthedFetch, type BackendPortal } from "@/lib/server/backend-authed-fetch";
import { ADMIN_ACCESS_COOKIE } from "@/lib/auth/admin-cookies";
import { CUSTOMER_ACCESS_COOKIE } from "@/lib/auth/customer-cookies";
import { INSTALLER_ACCESS_COOKIE } from "@/lib/auth/installer-cookies";
import {
  PRIVATE_KINDS, contentTypeFor, fileUrls, findPrivateFile, readPrivateFile, safeParts, showsInline, type PrivateKind,
} from "@/lib/server/private-files";

/**
 * Customer documents and chat files, only for people who are signed in:
 * - a customer document: an installer, customer or EasyLink staff member whose
 *   document list for that customer includes this file;
 * - a business document: someone in that installer business, or EasyLink staff;
 * - a chat file: anyone with a valid portal session (the name is random and
 *   only appears inside their conversation).
 * Old /uploads/… links are sent here by src/proxy.ts.
 */
type Ctx = { params: Promise<{ path: string[] }> };
const COOKIE: Record<BackendPortal, string> = { installer: INSTALLER_ACCESS_COOKIE, customer: CUSTOMER_ACCESS_COOKIE, admin: ADMIN_ACCESS_COOKIE };

const deny = () => new NextResponse("Not found", { status: 404, headers: { "Cache-Control": "no-store" } });

async function signedInPortals(): Promise<BackendPortal[]> {
  const jar = await cookies();
  return (Object.keys(COOKIE) as BackendPortal[]).filter((p) => !!jar.get(COOKIE[p])?.value);
}

async function okJson(portal: BackendPortal, path: string): Promise<unknown | null> {
  try {
    const res = await backendAuthedFetch(portal, path);
    if (!(res instanceof Response) || !res.ok) return null;
    return await res.json().catch(() => null);
  } catch {
    return null;
  }
}

async function mayOpen(kind: PrivateKind, parts: string[]): Promise<boolean> {
  const portals = await signedInPortals();
  if (!portals.length) return false;
  if (kind === "business-documents") {
    for (const p of portals) {
      if (p === "customer") continue;
      const body = (await okJson(p, `/installer-org/files/check?url=${encodeURIComponent(`/api/files/${kind}/${parts.join("/")}`)}`)) as { data?: { allowed?: boolean } } | null;
      if (body?.data?.allowed === true) return true;
    }
    return false;
  }
  if (kind === "chat") {
    for (const p of portals) if (await okJson(p, "/users/me")) return true;
    return false;
  }
  const [customerId] = parts;
  const urls = new Set(fileUrls(kind, parts));
  for (const p of portals) {
    const body = (await okJson(p, `/installer-customer-documents?customerId=${encodeURIComponent(customerId!)}`)) as { data?: unknown } | null;
    const list = Array.isArray(body?.data) ? body.data : Array.isArray((body?.data as { items?: unknown })?.items) ? (body!.data as { items: unknown[] }).items : [];
    if ((list as { url?: string }[]).some((d) => !!d?.url && urls.has(d.url.split("?")[0]!))) return true;
  }
  return false;
}

export async function GET(_req: Request, ctx: Ctx) {
  const { path } = await ctx.params;
  const kind = path?.[0] as PrivateKind;
  const parts = safeParts(path?.slice(1) ?? []);
  if (!PRIVATE_KINDS.includes(kind) || !parts) return deny();
  if ((kind === "customer-documents" || kind === "business-documents") && parts.length !== 2) return deny();
  if (kind === "chat" && parts.length !== 1) return deny();

  if (!(await mayOpen(kind, parts))) return deny();
  const file = await findPrivateFile(kind, parts);
  if (!file) return deny();

  const name = parts[parts.length - 1]!;
  const body = await readPrivateFile(file);
  return new NextResponse(new Uint8Array(body), {
    status: 200,
    headers: {
      "Content-Type": contentTypeFor(name),
      "Content-Disposition": `${showsInline(name) ? "inline" : "attachment"}; filename="${name}"`,
      "Cache-Control": "private, max-age=300",
      "X-Content-Type-Options": "nosniff",
      // A file is never allowed to run script on this site.
      "Content-Security-Policy": "sandbox; default-src 'none'; img-src 'self' data:; style-src 'unsafe-inline'; object-src 'self'",
    },
  });
}
