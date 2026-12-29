import { describe, expect, it } from "vitest";

import { NextRequest } from "next/server";
import { handlePortalView, isPublicCustomersLanding } from "./proxy";

describe("isPublicCustomersLanding", () => {
  it("lets the bare customers marketing page through", () => {
    expect(isPublicCustomersLanding("/customers")).toBe(true);
    expect(isPublicCustomersLanding("/customers/")).toBe(true);
  });

  it("keeps everything beneath /customers protected", () => {
    expect(isPublicCustomersLanding("/customers/dashboard")).toBe(false);
    expect(isPublicCustomersLanding("/customers/profile")).toBe(false);
    expect(isPublicCustomersLanding("/customers//")).toBe(false);
    expect(isPublicCustomersLanding("/customersx")).toBe(false);
  });
});

describe("viewing an installer's portal", () => {
  const jwt = (secs: number) => `h.${btoa(JSON.stringify({ exp: Math.floor(Date.now() / 1000) + secs, role: "INSTALLER" }))}.s`;
  const req = (path: string, from: string | null, opts: { method?: string; token?: string | null; info?: boolean } = {}) => {
    const token = opts.token === undefined ? jwt(600) : opts.token;
    const cookie = [opts.info === false ? "" : "installer_view_info=x", token ? `installer_view_token=${token}` : "", "admin_access_token=A", "admin_refresh_token=R", "installer_access_token=A", "installer_refresh_token=R", "theme=1"].filter(Boolean).join("; ");
    return new NextRequest(`https://x.test${path}`, { method: opts.method ?? "GET", headers: { host: "x.test", cookie, ...(from ? { referer: `https://x.test${from}` } : {}) } });
  };
  const portal = "/installers/dashboard/today";

  it("swaps in the view token and drops every other sign-in", () => {
    const sent = handlePortalView(req("/api/installers/leads", portal))!.headers.get("x-middleware-request-cookie")!;
    expect(sent).toContain("installer_access_token=h.");
    expect(sent).toContain("theme=1");
    expect(sent).not.toMatch(/admin_|refresh|=A\b/);
  });
  it("refuses changes and chat", () => {
    for (const method of ["POST", "PUT", "PATCH", "DELETE"]) expect(handlePortalView(req("/api/installers/leads", portal, { method }))!.status).toBe(403);
    expect(handlePortalView(req("/api/admin/leads", portal, { method: "POST" }))!.status).toBe(403);
    expect(handlePortalView(req("/api/installers/ws-token", portal))!.status).toBe(403);
    expect(handlePortalView(req("/api/installers/leads", null, { method: "POST" }))!.status).toBe(403);
  });
  it("never falls back to the staff session when the view has run out", () => {
    for (const token of [null, jwt(-5)]) {
      expect(handlePortalView(req("/api/installers/leads", portal, { token }))!.status).toBe(403);
      expect(handlePortalView(req(portal, null, { token }))!.headers.get("location")).toContain("/master/installers");
    }
  });
  it("leaves Operations, stopping the view, and everyone else alone", () => {
    expect(handlePortalView(req("/api/installers/leads", "/master/installers", { method: "POST" }))).toBeNull();
    expect(handlePortalView(req("/master/installers", null))).toBeNull();
    expect(handlePortalView(req("/api/admin/portal-view", portal, { method: "DELETE" }))).toBeNull();
    expect(handlePortalView(req("/api/installers/leads", portal, { method: "POST", info: false }))).toBeNull();
  });
});
