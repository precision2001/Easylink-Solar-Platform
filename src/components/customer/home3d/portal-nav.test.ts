import { readdirSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { PORTAL_PLACES, portalPageFor } from "./portal-nav";

describe("customer portal menu", () => {
  it("reaches every customer page, once", () => {
    const hrefs = PORTAL_PLACES.flatMap((p) => p.pages.map((x) => x.href));
    expect(new Set(hrefs).size).toBe(hrefs.length);
    const outside = ["auth", "overview"]; // sign in; old address that forwards to Home
    const pages = readdirSync(join(__dirname, "../../../app/customers"), { withFileTypes: true }).filter((d) => d.isDirectory() && !outside.includes(d.name));
    expect(pages.map((d) => `/customers/${d.name}`).sort()).toEqual([...hrefs].sort());
  });
  it("leaves the public page and sign in alone", () => {
    expect(portalPageFor("/customers")).toBeNull();
    expect(portalPageFor("/customers/auth")).toBeNull();
    expect(portalPageFor("/customers/designer")).toBeNull();
    expect(portalPageFor("/customers/solar-maintenance/request")?.page.key).toBe("maintenance");
  });
});
