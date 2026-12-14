"use client";

import { usePathname, useSearchParams } from "next/navigation";
import { useEffect, useRef } from "react";
import { analyticsAllowed, beaconPath, visitReferrer, visitSource } from "@/lib/tracking/beacon";

const SKIP = [/^\/master(\/|$)/, /^\/installers(\/|$)/, /^\/customers(\/|$)/, /^\/api(\/|$)/];

/**
 * One consented page view for the public site. The cookie policy leaves this
 * on unless the browser sends Do Not Track or Global Privacy Control. The
 * body is the path, a short utm_source and the previous page's host. The
 * address is not in the body; the server hashes it and does not store it.
 */
export function PublicVisitBeacon() {
  const pathname = usePathname();
  const search = useSearchParams();
  const last = useRef<string | null>(null);

  useEffect(() => {
    if (!pathname || SKIP.some((rule) => rule.test(pathname))) return;
    const nav = navigator as Navigator & { globalPrivacyControl?: boolean };
    if (!analyticsAllowed(nav)) return;
    const path = beaconPath(pathname);
    if (!path || path === last.current) return;
    last.current = path;
    const source = visitSource(search.toString());
    const referrer = visitReferrer(document.referrer);
    const body = JSON.stringify({ path, consent: true, ...(source ? { source } : {}), ...(referrer ? { referrer } : {}) });
    if (navigator.sendBeacon) navigator.sendBeacon("/api/track/visit", new Blob([body], { type: "application/json" }));
    else void fetch("/api/track/visit", { method: "POST", body, headers: { "Content-Type": "application/json" }, keepalive: true }).catch(() => undefined);
  }, [pathname, search]);

  return null;
}
