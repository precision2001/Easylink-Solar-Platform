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

/** A path we are willing to record. Query strings are dropped so a token in the URL is not stored. */
export function beaconPath(pathname: string): string | null {
  const path = pathname.split("?")[0]?.split("#")[0] ?? "";
  if (!path.startsWith("/") || path.startsWith("//") || path.includes("..") || path.length > 120) return null;
  return path;
}
