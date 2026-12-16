/** The one header the backend may hash. Anything else about the caller stays here. */
export function clientIpHeader(realIp: string | null | undefined): Record<string, string> {
  const ip = realIp?.trim();
  if (!ip) return {};
  return { "x-easylink-client-ip": ip };
}

/** utm_source only, with the rest of the query dropped. */
export function visitSource(search: string): string | null {
  const value = new URLSearchParams(search).get("utm_source")?.trim() ?? "";
  const clean = value.replace(/[^\w.+-]/g, "").slice(0, 80);
  return clean || null;
}

/** Host and path of the previous page. The query string is not kept. */
export function visitReferrer(raw: string): string | null {
  if (!raw) return null;
  try {
    const url = new URL(raw);
    return `${url.host}${url.pathname}`.slice(0, 160);
  } catch {
    return null;
  }
}

/** The cookie policy leaves analytics on unless the browser asks to be left alone. */
export function analyticsAllowed(nav: { doNotTrack?: string | null; globalPrivacyControl?: boolean } | null | undefined): boolean {
  if (!nav) return false;
  if (nav.doNotTrack === "1") return false;
  if (nav.globalPrivacyControl) return false;
  return true;
}

/** Portals and APIs are not public page views. */
const PUBLIC_VISIT_SKIP = [/^\/master(\/|$)/, /^\/installers(\/|$)/, /^\/customers(\/|$)/, /^\/api(\/|$)/];

export function publicVisitSkipped(pathname: string): boolean {
  return PUBLIC_VISIT_SKIP.some((rule) => rule.test(pathname));
}

/**
 * Where a postcode the visitor typed may go.
 * Staff and installer portals are left out. A signed-in customer page uses
 * the page beacon. Do Not Track and Global Privacy Control send nothing.
 */
export function postcodeBeaconAllowed(
  nav: { doNotTrack?: string | null; globalPrivacyControl?: boolean } | null | undefined,
  pathname: string,
): "visit" | "page" | "no" {
  if (!analyticsAllowed(nav)) return "no";
  if (/^\/master(\/|$)/.test(pathname) || /^\/installers(\/|$)/.test(pathname) || /^\/api(\/|$)/.test(pathname)) return "no";
  if (/^\/customers(\/|$)/.test(pathname)) return "page";
  return "visit";
}

/** Exactly four digits, as a string. The backend ignores anything else. */
export function auPostcode(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const text = value.trim();
  return /^\d{4}$/.test(text) ? text : null;
}

/** Spread into a beacon body. Invalid values are omitted, not sent. */
export function postcodeField(value: unknown): { postcode: string } | Record<string, never> {
  const postcode = auPostcode(value);
  return postcode ? { postcode } : {};
}

/** Body of a consented public visit. Null when the path must not be stored. */
export function visitBeaconBody(input: { path: string; search: string; referrer: string; postcode?: string | null }): string | null {
  const path = beaconPath(input.path);
  if (!path) return null;
  const source = visitSource(input.search);
  const referrer = visitReferrer(input.referrer);
  return JSON.stringify({
    path,
    consent: true,
    ...(source ? { source } : {}),
    ...(referrer ? { referrer } : {}),
    ...postcodeField(input.postcode),
  });
}

/** A path we are willing to record. Query strings are dropped so a token in the URL is not stored. */
export function beaconPath(pathname: string): string | null {
  const path = pathname.split("?")[0]?.split("#")[0] ?? "";
  if (!path.startsWith("/") || path.startsWith("//") || path.includes("..") || path.length > 120) return null;
  return path;
}
