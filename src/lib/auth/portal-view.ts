import type { NextRequest } from "next/server";
import { ADMIN_ACCESS_COOKIE, ADMIN_REFRESH_COOKIE } from "@/lib/auth/admin-cookies";
import { CUSTOMER_ACCESS_COOKIE, CUSTOMER_REFRESH_COOKIE } from "@/lib/auth/customer-cookies";
import { INSTALLER_ACCESS_COOKIE, INSTALLER_REFRESH_COOKIE } from "@/lib/auth/installer-cookies";

/**
 * EasyLink staff viewing an installer's portal: view only, 30 minutes.
 * The view token never replaces the staff session. While a view is on,
 * src/proxy.ts swaps it in for requests that come from the installer portal
 * and refuses anything that would save.
 */
export const VIEW_TOKEN_COOKIE = "installer_view_token";
/** Readable by the page (whose portal, until when). Outlives the token, so a page left open can't fall back to the staff session. */
export const VIEW_INFO_COOKIE = "installer_view_info";
export const VIEW_TOKEN_MAX_AGE = 30 * 60;
export const VIEW_INFO_MAX_AGE = 12 * 60 * 60;
export const VIEW_ROUTE = "/api/admin/portal-view";
const PORTAL = "/installers/dashboard";
const under = (path: string, base: string) => path === base || path.startsWith(`${base}/`);

function cameFrom(referer: string | null, host: string | null): string | null {
  try {
    const u = new URL(referer ?? "");
    return u.host === host ? u.pathname : null;
  } catch {
    return null;
  }
}

/** Does this request belong to the installer portal being viewed? Unsure counts as yes for installer data. */
export function belongsToView(path: string, referer: string | null, host: string | null): boolean {
  if (path === VIEW_ROUTE) return false;
  if (under(path, PORTAL)) return true;
  if (!path.startsWith("/api/")) return false;
  const from = cameFrom(referer, host);
  if (from && under(from, PORTAL)) return true;
  return under(path, "/api/installers") && !(from && under(from, "/master"));
}

const SESSION_COOKIES = new Set([ADMIN_ACCESS_COOKIE, ADMIN_REFRESH_COOKIE, CUSTOMER_ACCESS_COOKIE, CUSTOMER_REFRESH_COOKIE, INSTALLER_ACCESS_COOKIE, INSTALLER_REFRESH_COOKIE, VIEW_TOKEN_COOKIE]);

/** The request's headers with every sign-in removed and the view token in the installer's place. */
export function viewHeaders(request: NextRequest, token: string): Headers {
  const headers = new Headers(request.headers);
  const kept = request.cookies.getAll().filter((c) => !SESSION_COOKIES.has(c.name)).map((c) => `${c.name}=${encodeURIComponent(c.value)}`);
  headers.set("cookie", [...kept, `${INSTALLER_ACCESS_COOKIE}=${token}`].join("; "));
  return headers;
}

export type ViewInfo = { name: string; until: string };
export function readViewInfo(raw: string | undefined): ViewInfo | null {
  try {
    const v = JSON.parse(raw ?? "") as Partial<ViewInfo>;
    return typeof v.name === "string" && typeof v.until === "string" ? { name: v.name, until: v.until } : null;
  } catch {
    return null;
  }
}
