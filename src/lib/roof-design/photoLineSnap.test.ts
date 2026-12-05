import { afterEach, describe, expect, it } from "vitest";
import { designRoof, type AiRoofTrace, type RoofDesignContext } from "./engine";
import type { GeoTiffRaster } from "@/utils/geotiff";

const LAT0 = -33.85;
const LNG0 = 151.1;
const M = 111320;
const ML = M * Math.cos((LAT0 * Math.PI) / 180);
const ll = (x: number, y: number) => ({ lat: LAT0 + y / M, lng: LNG0 + x / ML });
const xm = (p: { lng: number }) => (p.lng - LNG0) * ML;

/**
 * 24 x 16 m hip. The real west eave is at x = 0 and is almost the same tone
 * as the ground. A tree line 0.55 m further west is the only strong edge.
 * PR #172 treated that tree line as the eave.
 */
function treeEdgeRoof(): RoofDesignContext {
  const A = ll(0, 16), B = ll(24, 16), C = ll(24, 0), D = ll(0, 0);
  const R1 = ll(6, 8), R2 = ll(18, 8);
  const trace: AiRoofTrace = {
    noRoof: false,
    flat: false,
    outline: [A, B, C, D],
    faces: [
      { name: "North", azimuthDeg: 0, ring: [A, B, R2, R1] },
      { name: "East", azimuthDeg: 90, ring: [B, C, R2] },
      { name: "South", azimuthDeg: 180, ring: [C, D, R1, R2] },
      { name: "West", azimuthDeg: 270, ring: [D, A, R1] },
    ],
    lines: [],
    obstructions: [],
  };
  const RES = 0.1;
  const X0 = -4;
  const Y1 = 18;
  const W = Math.round((28 - X0) / RES);
  const H = Math.round((Y1 - -2) / RES);
  const data = new Float32Array(W * H);
  for (let r = 0; r < H; r++) {
    for (let c = 0; c < W; c++) {
      const x = X0 + c * RES;
      const y = Y1 - r * RES;
      const onRoof = x >= 0 && x <= 24 && y >= 0 && y <= 16;
      let v = onRoof ? 125 : 118;
      if (x < -0.55) v = 15;
      data[r * W + c] = v;
    }
  }
  const luma: GeoTiffRaster = {
    data,
    width: W,
    height: H,
    bounds: { north: ll(0, Y1).lat, south: ll(0, -2).lat, west: ll(X0, 0).lng, east: ll(28, 0).lng },
    noDataValue: null,
  };
  return { pin: ll(12, 8), aiTrace: trace, rgbLuma: luma };
}

function westExtentM(ctx: RoofDesignContext): number {
  const design = designRoof(ctx)!;
  let minX = Infinity;
  for (const f of design.faceSet.faces) for (const p of f.ring) minX = Math.min(minX, xm(p));
  return 0 - minX;
}

describe("photo-edge snap stays off unless asked", () => {
  afterEach(() => {
    delete process.env.ROOF_PHOTO_LINES;
  });

  it("does not pull the west eave out to a tree line", () => {
    delete process.env.ROOF_PHOTO_LINES;
    expect(westExtentM(treeEdgeRoof())).toBeLessThan(0.05);
  });

  it("does pull the eave when ROOF_PHOTO_LINES=1", () => {
    process.env.ROOF_PHOTO_LINES = "1";
    expect(westExtentM(treeEdgeRoof())).toBeGreaterThan(0.3);
  });
});
