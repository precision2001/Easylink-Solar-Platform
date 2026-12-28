"use client";

import { useEffect } from "react";
import { getBrowserSettings } from "@/lib/public/browserSettings";

/**
 * Microsoft Clarity (recordings, heatmaps and the stats on Ops › Insights · Clarity).
 *
 * - Masking: the root layout's <body data-clarity-mask="true"> masks every word and every typed
 *   value on every page, so recordings show layout, clicks and scrolling only, never a customer's
 *   name, address, bill, quote or message. Individual `data-clarity-mask` tags remain as a second layer.
 * - Projects: the public website records into CLARITY_WEBSITE_ID; the Ops, installer and customer
 *   portals into CLARITY_PORTALS_ID (none set: no recording there). IDs are read from the server's
 *   .env at page load (the build server has none).
 * - Only in production, and once per page load.
 */
const PORTAL = /^\/(master|installers|customers|crew|admin)(\/|$)/;
let started = false;

export function ClarityAnalytics() {
  useEffect(() => {
    if (started || process.env.NODE_ENV !== "production") return;
    started = true;
    // Same as the site's own tracking (privacy policy): no recording for Do Not Track or Global Privacy Control.
    const nav = navigator as Navigator & { globalPrivacyControl?: boolean };
    if (nav.doNotTrack === "1" || nav.globalPrivacyControl === true) return;
    const portal = PORTAL.test(window.location.pathname);
    void getBrowserSettings().then((s) => {
      const id = (portal ? s.clarityPortalsId : s.clarityWebsiteId).trim();
      if (!/^[a-z0-9]{6,20}$/i.test(id)) return;
      if (!document.body.hasAttribute("data-clarity-mask")) document.body.setAttribute("data-clarity-mask", "true");
      const w = window as unknown as { clarity?: ((...a: unknown[]) => void) & { q?: unknown[][] } };
      w.clarity = w.clarity || Object.assign((...a: unknown[]) => { (w.clarity!.q = w.clarity!.q || []).push(a); }, {});
      const t = document.createElement("script");
      t.async = true;
      t.src = `https://www.clarity.ms/tag/${id}`;
      document.head.appendChild(t);
      w.clarity("set", "area", portal ? "portals" : "website");
    });
  }, []);
  return null;
}
