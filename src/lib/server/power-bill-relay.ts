import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { ADMIN_ACCESS_COOKIE } from "@/lib/auth/admin-cookies";
import { CUSTOMER_ACCESS_COOKIE } from "@/lib/auth/customer-cookies";
import { INSTALLER_ACCESS_COOKIE } from "@/lib/auth/installer-cookies";
import { backendAuthedFetch, forwardBackendJson, type BackendPortal } from "@/lib/server/backend-authed-fetch";

const COOKIE: Record<BackendPortal, string> = { installer: INSTALLER_ACCESS_COOKIE, customer: CUSTOMER_ACCESS_COOKIE, admin: ADMIN_ACCESS_COOKIE };

/** The portals this browser is signed in to, staff first. */
export async function signedInPortals(): Promise<BackendPortal[]> {
  const jar = await cookies();
  return (["admin", "installer", "customer"] as BackendPortal[]).filter((p) => !!jar.get(COOKIE[p])?.value);
}

const SAFE_PATH = /^[A-Za-z0-9_-]+(\/[A-Za-z0-9_-]+){0,3}$/;

/**
 * Relays /api/<feature>/<portal>/<path> to the backend's /<feature>/<path> with
 * that portal's session. Only the listed portals, only plain path segments.
 */
export async function relay(request: Request, feature: "power-bills" | "meter-change", portal: string, parts: string[], allowed: BackendPortal[]) {
  if (!allowed.includes(portal as BackendPortal)) return NextResponse.json({ message: "Not found." }, { status: 404 });
  const path = parts.join("/");
  if (!SAFE_PATH.test(path)) return NextResponse.json({ message: "Not found." }, { status: 404 });
  const init: RequestInit = { method: request.method };
  if (request.method !== "GET" && request.method !== "HEAD") {
    const text = await request.text();
    init.body = text || "{}";
  }
  const res = await backendAuthedFetch(portal as BackendPortal, `/${feature}/${path}`, init);
  return forwardBackendJson(res);
}
