import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import {
  clearCustomerAuthCookies,
  CUSTOMER_ACCESS_COOKIE,
  CUSTOMER_REFRESH_COOKIE,
  setCustomerSessionCookies,
} from "@/lib/auth/customer-cookies";
import { executeTokenRefresh } from "@/lib/auth/execute-token-refresh";
import {
  clearInstallerAuthCookies,
  INSTALLER_ACCESS_COOKIE,
  INSTALLER_REFRESH_COOKIE,
  setInstallerSessionCookies,
} from "@/lib/auth/installer-cookies";
import { isAccessTokenExpired } from "@/lib/auth/middleware-session";
import {
  ADMIN_ACCESS_COOKIE,
  ADMIN_REFRESH_COOKIE,
  setAdminSessionCookies,
} from "@/lib/auth/admin-cookies";
import { VIEW_INFO_COOKIE, VIEW_TOKEN_COOKIE, belongsToView, viewHeaders } from "@/lib/auth/portal-view";
import { SSO_ALLOWED_ORIGINS } from "@/lib/auth/portal-paths";
import { safeReturnTarget } from "@/lib/auth/return-path";
import { requestBackendSsoCode } from "@/lib/customers/sso-issue-backend";

const CUSTOMER_DASHBOARD = "/customers/dashboard";
const CUSTOMER_LOGIN = "/customers/auth";
const INSTALLER_DASHBOARD_HOME = "/installers/dashboard/today";
const INSTALLER_LOGIN = "/installers/auth";

function customerLoginRedirect(request: NextRequest, fromPath: string) {
  const url = request.nextUrl.clone();
  url.pathname = CUSTOMER_LOGIN;
  url.searchParams.set("from", fromPath);
  return NextResponse.redirect(url);
}

function installerLoginRedirect(request: NextRequest, fromPath: string) {
  const url = request.nextUrl.clone();
  url.pathname = INSTALLER_LOGIN;
  url.searchParams.set("from", fromPath);
  return NextResponse.redirect(url);
}

/**
 * Where an already-authenticated visitor to /customers/auth should land.
 * Honours `?from=` the same way the sign-in form itself does (same allowlist,
 * same SSO handoff to another Easylink site) — without this, an authenticated
 * visitor never reaches page.tsx at all (this runs at the edge, before it),
 * so `from` would otherwise be silently dropped in favour of the dashboard.
 */
async function resolveCustomerAuthDestination(
  request: NextRequest,
  accessToken: string,
): Promise<URL> {
  const from = request.nextUrl.searchParams.get("from");
  const target = safeReturnTarget(
    from,
    CUSTOMER_LOGIN,
    CUSTOMER_DASHBOARD,
    SSO_ALLOWED_ORIGINS,
  );

  if (target.startsWith("/")) {
    return new URL(target, request.url);
  }

  // External allowlisted target (e.g. easylinkplus.com) — trade the session
  // for a one-time code rather than ever exposing the real tokens in a URL.
  const backendBaseUrl = process.env.BACKEND_API_BASE_URL;
  const code = backendBaseUrl
    ? await requestBackendSsoCode(backendBaseUrl, accessToken)
    : null;

  if (!code) {
    // No code, no safe way to prove identity to the other site — land the
    // customer on the target anyway rather than stranding them here.
    return new URL(target);
  }

  const url = new URL(target);
  url.searchParams.set("code", code);
  return url;
}

async function handleCustomerAuthPage(request: NextRequest): Promise<NextResponse> {
  const access = request.cookies.get(CUSTOMER_ACCESS_COOKIE)?.value;
  const refresh = request.cookies.get(CUSTOMER_REFRESH_COOKIE)?.value;

  if (access && !isAccessTokenExpired(access)) {
    return NextResponse.redirect(
      await resolveCustomerAuthDestination(request, access),
    );
  }

  if (!refresh) {
    return NextResponse.next();
  }

  const outcome = await executeTokenRefresh(refresh);
  if (outcome.ok) {
    const redirect = NextResponse.redirect(
      await resolveCustomerAuthDestination(request, outcome.accessToken),
    );
    setCustomerSessionCookies(redirect, {
      accessToken: outcome.accessToken,
      refreshToken: outcome.refreshToken,
    });
    return redirect;
  }
  if (outcome.clearSession) {
    const next = NextResponse.next();
    clearCustomerAuthCookies(next);
    return next;
  }
  return NextResponse.next();
}

async function handleCustomerProtected(
  request: NextRequest,
): Promise<NextResponse> {
  const { pathname } = request.nextUrl;
  const access = request.cookies.get(CUSTOMER_ACCESS_COOKIE)?.value;
  const refresh = request.cookies.get(CUSTOMER_REFRESH_COOKIE)?.value;

  if (access && !isAccessTokenExpired(access)) {
    return NextResponse.next();
  }

  if (refresh) {
    const outcome = await executeTokenRefresh(refresh);
    if (outcome.ok) {
      const next = NextResponse.next();
      setCustomerSessionCookies(next, {
        accessToken: outcome.accessToken,
        refreshToken: outcome.refreshToken,
      });
      return next;
    }
    if (outcome.clearSession) {
      const redirect = customerLoginRedirect(request, pathname);
      clearCustomerAuthCookies(redirect);
      return redirect;
    }
    return NextResponse.next();
  }

  return customerLoginRedirect(request, pathname);
}

async function handleInstallerAuthPage(request: NextRequest): Promise<NextResponse> {
  const access = request.cookies.get(INSTALLER_ACCESS_COOKIE)?.value;
  const refresh = request.cookies.get(INSTALLER_REFRESH_COOKIE)?.value;

  if (access && !isAccessTokenExpired(access)) {
    return NextResponse.redirect(new URL(INSTALLER_DASHBOARD_HOME, request.url));
  }

  if (!refresh) {
    return NextResponse.next();
  }

  const outcome = await executeTokenRefresh(refresh);
  if (outcome.ok) {
    const redirect = NextResponse.redirect(
      new URL(INSTALLER_DASHBOARD_HOME, request.url),
    );
    setInstallerSessionCookies(redirect, {
      accessToken: outcome.accessToken,
      refreshToken: outcome.refreshToken,
    });
    return redirect;
  }
  if (outcome.clearSession) {
    const next = NextResponse.next();
    clearInstallerAuthCookies(next);
    return next;
  }
  return NextResponse.next();
}

async function handleInstallerProtected(
  request: NextRequest,
): Promise<NextResponse> {
  const { pathname } = request.nextUrl;
  const access = request.cookies.get(INSTALLER_ACCESS_COOKIE)?.value;
  const refresh = request.cookies.get(INSTALLER_REFRESH_COOKIE)?.value;

  if (access && !isAccessTokenExpired(access)) {
    return NextResponse.next();
  }

  if (refresh) {
    const outcome = await executeTokenRefresh(refresh);
    if (outcome.ok) {
      const next = NextResponse.next();
      setInstallerSessionCookies(next, {
        accessToken: outcome.accessToken,
        refreshToken: outcome.refreshToken,
      });
      return next;
    }
    if (outcome.clearSession) {
      const redirect = installerLoginRedirect(request, pathname);
      clearInstallerAuthCookies(redirect);
      return redirect;
    }
    return NextResponse.next();
  }

  return installerLoginRedirect(request, pathname);
}

/**
 * The operations portal's data calls use the admin session. Keep it renewed
 * on navigation like the other portals; the page gate itself is unchanged.
 */
async function handleMasterProtected(request: NextRequest): Promise<NextResponse> {
  const access = request.cookies.get(ADMIN_ACCESS_COOKIE)?.value;
  const refresh = request.cookies.get(ADMIN_REFRESH_COOKIE)?.value;
  const gate = await handleInstallerProtected(request);
  if (!refresh || (access && !isAccessTokenExpired(access))) return gate;
  if (gate.headers.get("location")) return gate;
  const outcome = await executeTokenRefresh(refresh);
  if (outcome.ok) {
    setAdminSessionCookies(gate, { accessToken: outcome.accessToken, refreshToken: outcome.refreshToken });
  }
  return gate;
}

/** Exactly "/customers" or "/customers/" — not anything beneath it. */
export function isPublicCustomersLanding(pathname: string): boolean {
  return pathname === "/customers" || pathname === "/customers/";
}

/**
 * The partner embed is the one page meant to be framed by another site.
 *
 * `frame-ancestors` is set to the framing origin rather than a wildcard,
 * and only for /p/<key>/embed. That origin is not taken on trust: the page
 * itself 404s unless the backend recognises it as one the installer
 * registered, so a site that frames an embed it is not entitled to gets an
 * empty 404 inside its iframe.
 *
 * The header has to be set here because `frame-ancestors` is only honoured
 * as a real response header; a page cannot declare one about itself.
 */
function handlePartnerEmbed(request: NextRequest): NextResponse {
  const response = NextResponse.next();
  const origin = request.headers.get('origin');

  // A direct visit (no Origin) is not framed, so nothing may frame it.
  response.headers.set(
    'Content-Security-Policy',
    `frame-ancestors ${origin ?? "'none'"}`,
  );
  // X-Frame-Options has no per-origin form, and setting DENY would block
  // the allowed case too. frame-ancestors supersedes it where both apply.
  response.headers.delete('X-Frame-Options');
  return response;
}

/** Staff viewing an installer's portal. Null when this request isn't part of a view. */
export function handlePortalView(request: NextRequest): NextResponse | null {
  if (!request.cookies.has(VIEW_INFO_COOKIE)) return null;
  const path = request.nextUrl.pathname;
  if (!belongsToView(path, request.headers.get("referer"), request.headers.get("host"))) return null;
  const token = request.cookies.get(VIEW_TOKEN_COOKIE)?.value;
  if (!token || isAccessTokenExpired(token, 0)) {
    if (path.startsWith("/api/")) return NextResponse.json({ message: "Your 30-minute view has ended." }, { status: 403 });
    const ended = NextResponse.redirect(new URL("/master/installers", request.url));
    ended.cookies.set(VIEW_INFO_COOKIE, "", { path: "/", maxAge: 0 });
    return ended;
  }
  // Chat needs a token in the page, so it stays off while viewing.
  if ((request.method !== "GET" && request.method !== "HEAD") || path === "/api/installers/ws-token") {
    return NextResponse.json({ message: "You are viewing this portal. Nothing can be changed." }, { status: 403 });
  }
  return NextResponse.next({ request: { headers: viewHeaders(request, token) } });
}

export async function proxy(request: NextRequest): Promise<NextResponse> {
  const view = handlePortalView(request);
  if (view) return view;

  const { pathname } = request.nextUrl;

  // Customer documents and chat files are private: old public links go through
  // the signed-in file route instead of being served straight from /public.
  const privateFile = /^\/uploads\/(customer-documents|chat)\/(.+)$/.exec(pathname);
  if (privateFile) {
    const url = request.nextUrl.clone();
    url.pathname = `/api/files/${privateFile[1]}/${privateFile[2]}`;
    return NextResponse.rewrite(url);
  }

  // Only the embed view is framable; the /p/<key> landing page is not.
  if (/^\/p\/[^/]+\/embed\/?$/.test(pathname)) {
    return handlePartnerEmbed(request);
  }

  if (pathname.startsWith("/customers/auth")) {
    return handleCustomerAuthPage(request);
  }

  // The bare /customers page is the public customer marketing page; only the
  // portal routes beneath it need a session.
  if (isPublicCustomersLanding(pathname)) {
    return NextResponse.next();
  }

  if (pathname.startsWith("/customers")) {
    return handleCustomerProtected(request);
  }

  if (pathname.startsWith("/installers/auth")) {
    return handleInstallerAuthPage(request);
  }

  if (pathname.startsWith("/installers/dashboard")) {
    return handleInstallerProtected(request);
  }

  if (
    process.env.NODE_ENV === "development" &&
    pathname === "/master/signals" &&
    (request.nextUrl.searchParams.get("preview") === "live" || request.nextUrl.searchParams.get("preview") === "empty")
  ) {
    return NextResponse.next();
  }

  if (pathname.startsWith("/master")) {
    return handleMasterProtected(request);
  }

  return NextResponse.next();
}

export const config = {
  matcher: [
    // API calls pass through here only while staff are viewing an installer's portal.
    { source: "/api/:path*", has: [{ type: "cookie", key: "installer_view_info" }] },
    "/uploads/customer-documents/:path*",
    "/uploads/chat/:path*",
    "/p/:path*",
    "/customers/:path*",
    "/installers/auth",
    "/installers/dashboard/:path*",
    "/master/:path*",
  ],
};
