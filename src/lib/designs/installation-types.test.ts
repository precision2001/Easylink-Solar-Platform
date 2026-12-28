import { existsSync, readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { DESIGNS_PROPERTY_TYPES } from "@/utils/constant";

const FOLDER = "public/3d/installation-types/v1";

describe("installation types", () => {
  it("keeps the owner's order, which the 3D sites follow", () => {
    expect(DESIGNS_PROPERTY_TYPES.map((type) => type.label)).toEqual([
      "Residential",
      "Solar & Battery Extension",
      "Battery Only",
      "Commercial",
      "Apartments",
      "Solar Farm",
    ]);
    const world = readFileSync("src/components/designs/components/DesignsPropertyWorld.tsx", "utf8");
    expect(world).toContain('["residential", "extension", "battery", "commercial", "apartments", "farm"]');
  });

  it("ships every 3D file, a fallback picture and a line of text for each type", () => {
    for (const name of ["residential", "extension", "battery", "commercial", "apartments", "farm"]) {
      for (const file of [`site_${name}.json`, `${name}_day.webp`, `${name}_night.webp`]) {
        expect(existsSync(`${FOLDER}/${file}`), file).toBe(true);
      }
    }
    for (const type of DESIGNS_PROPERTY_TYPES) {
      expect(existsSync(`public${type.imageSrc}`), type.imageSrc).toBe(true);
      expect(type.description.length).toBeGreaterThan(0);
    }
  });
});
