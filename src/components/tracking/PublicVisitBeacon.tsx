"use client";

import { usePathname, useSearchParams } from "next/navigation";
import { useEffect, useRef } from "react";
import { analyticsAllowed, beaconPath, publicVisitSkipped } from "@/lib/tracking/beacon";
import { sendPublicVisit, storedVisitorPostcode } from "@/lib/tracking/postcode";

/**
 * One consented page view for the public site. The cookie policy leaves this
 * on unless the browser sends Do Not Track or Global Privacy Control. The
 * body is the path, a short utm_source, the previous page's host, and a
 * 4-digit postcode when this browser has one. The network address is not in
 * the body; the server hashes it and does not store it.
 */
export function PublicVisitBeacon() {
  const pathname = usePathname();
  const search = useSearchParams();
  const last = useRef<string | null>(null);

  useEffect(() => {
    if (!pathname || publicVisitSkipped(pathname)) return;
    const nav = navigator as Navigator & { globalPrivacyControl?: boolean };
    if (!analyticsAllowed(nav)) return;
    const path = beaconPath(pathname);
    if (!path || path === last.current) return;
    last.current = path;
    sendPublicVisit({ path: pathname, search: search.toString(), referrer: document.referrer, postcode: storedVisitorPostcode() });
  }, [pathname, search]);

  return null;
}
