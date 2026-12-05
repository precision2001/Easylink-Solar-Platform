import { describe, expect, it } from "vitest";
import { ringCentroid, distanceM, ringAreaM2 } from "./geometry";
import { designRoof, type AiRoofTrace, type RoofDesignContext } from "./engine";
import {
  evaluateTraceCase,
  prepareAiTrace,
  ringIsSimple,
  scoreTrace,
  uncrossRing,
  type SolarSegmentRef,
  type TraceShape,
} from "./tracePrepare";
import { mapPlatformReading } from "./aiFaces";

const LAT0 = -33.85;
const LNG0 = 151.1;
const M_LAT = 111320;
const M_LNG = M_LAT * Math.cos((LAT0 * Math.PI) / 180);
const ll = (x: number, y: number) => ({ lat: LAT0 + y / M_LAT, lng: LNG0 + x / M_LNG });
const xy = (p: { lat: number; lng: number }) => ({ x: (p.lng - LNG0) * M_LNG, y: (p.lat - LAT0) * M_LAT });
const move = (p: { lat: number; lng: number }, dx: number, dy: number) => ll(xy(p).x + dx, xy(p).y + dy);

// 12 × 8 m hip. North and south are trapezoids (32 m²), east and west triangles (16 m²).
const A = ll(-6, 4), B = ll(6, 4), C = ll(6, -4), D = ll(-6, -4), R1 = ll(-2, 0), R2 = ll(2, 0);

function hip(nudge = (p: typeof A) => p): AiRoofTrace {
  const [a, b, c, d, r1, r2] = [A, B, C, D, R1, R2].map(nudge);
  return {
    noRoof: false,
    flat: false,
    outline: [a, b, c, d],
    faces: [
      { name: "North", azimuthDeg: 0, ring: [a, b, r2, r1] },
      { name: "East", azimuthDeg: 90, ring: [b, c, r2] },
      { name: "South", azimuthDeg: 180, ring: [c, d, r1, r2] },
      { name: "West", azimuthDeg: 270, ring: [d, a, r1] },
    ],
    lines: [
      { a, b: r1, kind: "hip", seen: "clear" },
      { a: r1, b: r2, kind: "ridge", seen: "clear" },
    ],
    obstructions: [],
  };
}

const truth = hip();

function segmentsFor(t: TraceShape, pitches = [22, 25, 22, 25]): SolarSegmentRef[] {
  return t.faces.map((f, i) => {
    const pitch = pitches[i] ?? 22;
    const plan = ringAreaM2(f.ring);
    return {
      pitchDegrees: pitch,
      azimuthDegrees: f.azimuthDeg ?? 0,
      areaM2: plan / Math.cos((pitch * Math.PI) / 180),
      center: ringCentroid(f.ring),
    };
  });
}

describe("trace geometry", () => {
  it("uncrosses a single bowtie and leaves a double twist alone", () => {
    const bow = [ll(0, 0), ll(4, 3), ll(0, 3), ll(4, 0)];
    expect(ringIsSimple(bow)).toBe(false);
    const u = uncrossRing(bow);
    expect(u.ok && u.fixed).toBe(true);
    expect(ringIsSimple(u.ring)).toBe(true);
    expect(ringAreaM2(u.ring)).toBeGreaterThan(10);

    const twist = [ll(0, 0), ll(3, 2), ll(0, 2), ll(3, 0), ll(1, -1)];
    const t = uncrossRing(twist);
    if (!ringIsSimple(twist)) expect(t.ok).toBe(ringIsSimple(t.ring));
  });

  it("welds an 8 cm doubled ridge and keeps a 40 cm step", () => {
    const gap = hip((p) => {
      if (p === R1) return move(p, 0, 0.04);
      if (p === R2) return move(p, 0, 0.04);
      return p;
    });
    // South face keeps the ridge 8 cm to the south of the north face's ridge.
    gap.faces[2] = {
      ...gap.faces[2],
      ring: [C, D, move(R1, 0, -0.04), move(R2, 0, -0.04)],
    };
    const { trace } = prepareAiTrace(gap, { solar: "unavailable" });
    const north = trace.faces.find((f) => f.name === "North")!;
    const south = trace.faces.find((f) => f.name === "South")!;
    const nr = north.ring[2];
    const sr = south.ring[3];
    expect(distanceM(nr, sr)).toBeLessThan(0.02);

    const step = hip();
    step.faces[2] = { ...step.faces[2], ring: [C, D, move(R1, 0, -0.4), move(R2, 0, -0.4)] };
    const stepped = prepareAiTrace(step, { solar: "unavailable" }).trace;
    const n2 = stepped.faces.find((f) => f.name === "North")!.ring[2];
    const s2 = stepped.faces.find((f) => f.name === "South")!.ring[3];
    expect(distanceM(n2, s2)).toBeGreaterThan(0.3);
  });
});

/** Furthest a traced outline vertex sits from the true outline, in metres. */
function outlineDeviationM(pred: TraceShape, truthOutline: TraceShape["outline"]): number {
  const edge = truthOutline ?? [];
  let max = 0;
  for (const p of pred.outline ?? []) {
    let m = Infinity;
    for (let i = 0; i < edge.length; i++) {
      const a = edge[i];
      const b = edge[(i + 1) % edge.length];
      const ab = xy(b);
      const ap = xy(p);
      const aa = xy(a);
      const dx = ab.x - aa.x;
      const dy = ab.y - aa.y;
      const l2 = dx * dx + dy * dy;
      const t = l2 > 0 ? Math.max(0, Math.min(1, ((ap.x - aa.x) * dx + (ap.y - aa.y) * dy) / l2)) : 0;
      m = Math.min(m, Math.hypot(ap.x - (aa.x + t * dx), ap.y - (aa.y + t * dy)));
    }
    max = Math.max(max, m);
  }
  return max;
}

describe("measured accuracy", () => {
  it("straightens an eave that bulges off the wall without moving the corners", () => {
    const raw = hip();
    raw.outline = [A, ll(0, 4.08), B, C, D];
    raw.faces[0] = { ...raw.faces[0], ring: [A, ll(0, 4.08), B, R2, R1] };
    const beforeDev = outlineDeviationM(raw, truth.outline);
    const before = scoreTrace(raw, truth);
    const prepared = prepareAiTrace(raw, { segments: segmentsFor(truth), solar: "fresh" }).trace;
    const afterDev = outlineDeviationM(prepared, truth.outline);
    const after = scoreTrace(prepared, truth);
    expect(beforeDev).toBeGreaterThan(0.07);
    expect(afterDev).toBeLessThan(beforeDev);
    expect(afterDev).toBeLessThan(0.02);
    expect(after.vertexMedianM).toBeLessThan(0.03);
    expect(after.meanFaceIoU).toBeGreaterThan(0.9);
    expect(prepared.review?.needsReview).toBe(false);
    expect(prepared.faces.find((f) => f.name === "North")?.pitchDeg).toBe(22);
    expect(prepared.faces.find((f) => f.name === "East")?.pitchDeg).toBe(25);
    expect(after.vertexMedianM).toBeLessThanOrEqual(before.vertexMedianM + 0.01);
    // Measured on this fixture: outline deviation 8.0 cm → 0, corners unmoved, IoU stays 1.
    expect(afterDev).toBe(0);
  });

  it("uncrosses a bowed face so it covers the true plane", () => {
    const raw = hip();
    // A, R2, B, R1 crosses; the true order is A, B, R2, R1.
    raw.faces[0] = { ...raw.faces[0], ring: [A, R2, B, R1] };
    expect(ringIsSimple(raw.faces[0].ring)).toBe(false);
    const before = scoreTrace(raw, truth);
    const prepared = prepareAiTrace(raw, { solar: "unavailable" }).trace;
    const after = scoreTrace(prepared, truth);
    expect(ringIsSimple(prepared.faces.find((f) => f.name === "North")!.ring)).toBe(true);
    expect(after.meanFaceIoU).toBeGreaterThan(before.meanFaceIoU);
    expect(after.meanFaceIoU).toBeGreaterThan(0.9);
    // Measured: bowtie face IoU 0.84 → 1.00.
    expect(before.meanFaceIoU).toBeLessThan(0.9);
  });

  it("moves a corner to the two tracers that agree, not the outlier", () => {
    const near = (dx: number, dy: number) => hip((p) => move(p, dx, dy));
    const outlier = hip((p) => (p === R1 || p === R2 ? move(p, 0.45, 0) : move(p, 0.04, 0.01)));
    outlier.candidates = [near(0.03, 0.02), near(-0.02, 0.03)];
    const before = scoreTrace(outlier, truth);
    const afterTrace = prepareAiTrace(outlier, { solar: "unavailable" }).trace;
    const after = scoreTrace(afterTrace, truth);
    expect(after.vertexMedianM).toBeLessThan(before.vertexMedianM);
    expect(after.vertexMedianM).toBeLessThan(0.08);
    const ridge = afterTrace.faces[0].ring;
    // The north face's ridge end should no longer sit 45 cm east of the truth.
    const truthR2 = truth.faces[0].ring[2];
    const predR2 = ridge.reduce((best, p) => (distanceM(p, truthR2) < distanceM(best, truthR2) ? p : best));
    expect(distanceM(predR2, truthR2)).toBeLessThan(0.1);
    // Measured: that ridge end 45 cm off → 3.0 cm; vertex median 4.1 cm → 3.1 cm.
    expect(distanceM(predR2, truthR2)).toBeLessThan(0.04);
  });

  it("adds a face the kept tracer missed when the other two agree", () => {
    const full = hip();
    const missed = hip();
    missed.faces = missed.faces.filter((f) => f.name !== "East");
    missed.candidates = [full, hip((p) => move(p, 0.03, -0.02))];
    const result = evaluateTraceCase({ name: "missed east", truth, raw: missed, solar: "unavailable" });
    expect(result.before.faceCountError).toBe(-1);
    expect(result.after.faceCountError).toBe(0);
    expect(result.after.meanFaceIoU).toBeGreaterThan(result.before.meanFaceIoU);
    // Measured: mean face IoU 0.75 → 1.00.
    expect(result.before.meanFaceIoU).toBeLessThan(0.8);
    expect(result.after.meanFaceIoU).toBeGreaterThan(0.95);
  });
});

describe("Solar cross-check", () => {
  it("flags a facing disagreement and does not move the traced azimuth", () => {
    const raw = hip();
    raw.faces[0] = { ...raw.faces[0], azimuthDeg: 40 };
    const { trace } = prepareAiTrace(raw, { segments: segmentsFor(truth), solar: "fresh" });
    expect(trace.review?.azimuthMismatches).toBeGreaterThan(0);
    expect(trace.review?.needsReview).toBe(true);
    expect(trace.faces.find((f) => f.name === "North")?.azimuthDeg).toBe(40);
    expect(trace.review?.reasons.some((r) => r.includes("40°"))).toBe(true);
    const recent = new Date(Date.now() - 180 * 24 * 3600 * 1000).toISOString().slice(0, 10);
    const d = designRoof({
      pin: ll(0, 0),
      aiTrace: raw,
      estimate: {
        estimated: false,
        imageryDate: recent,
        roofSegments: segmentsFor(truth).map((s) => ({ ...s, boundingBox: { sw: s.center, ne: s.center } })),
        panelCapacityWatts: 440,
        panelDimensions: { heightM: 1.762, widthM: 1.134 },
      },
    } as unknown as RoofDesignContext)!;
    const reviewNote = d.notes.find((n) => n.includes("needs a check before quoting"));
    expect(reviewNote).toBe(
      "This roof needs a check before quoting (90% confidence): North faces 40°, while the Google Solar segment inside it faces 0° (limit 15°). The traced facing is kept.",
    );
    expect(d.notes.some((n) => n.includes("aren't seen in the image"))).toBe(false);
  });

  it("flags one face covering two segments that face different ways", () => {
    const raw = hip();
    raw.faces = [{ name: "Whole", azimuthDeg: 0, ring: [A, B, C, D] }];
    const segs = segmentsFor(truth);
    const { trace } = prepareAiTrace(raw, { segments: segs, solar: "fresh" });
    expect(trace.review?.mergedFaces).toBeGreaterThan(0);
    expect(trace.review?.needsReview).toBe(true);
    expect(trace.faces).toHaveLength(1);
  });

  it("flags a segment that lands outside every face", () => {
    const raw = hip();
    raw.faces = raw.faces.filter((f) => f.name === "North" || f.name === "South");
    const { trace } = prepareAiTrace(raw, { segments: segmentsFor(truth), solar: "fresh" });
    expect(trace.review?.missedSegments).toBeGreaterThan(0);
    expect(trace.review?.needsReview).toBe(true);
  });

  it("does not fail a roof when Solar has no coverage, and ignores stale Solar", () => {
    const raw = hip();
    raw.faces[0] = { ...raw.faces[0], azimuthDeg: 40 };
    const none = prepareAiTrace(raw, { solar: "unavailable" }).trace;
    expect(none.review?.solar).toBe("unavailable");
    expect(none.review?.needsReview).toBe(false);
    expect(none.review?.notes.some((n) => n.includes("no coverage"))).toBe(true);

    const stale = prepareAiTrace(raw, { segments: segmentsFor(truth), solar: "stale" }).trace;
    expect(stale.review?.solar).toBe("stale");
    expect(stale.review?.azimuthMismatches).toBe(0);
    expect(stale.review?.needsReview).toBe(false);
    expect(stale.faces.find((f) => f.name === "North")?.pitchDeg).toBeUndefined();
  });

  it("flags tracers that disagree on the number of faces", () => {
    const raw = hip();
    raw.ensemble = { points: 16, agreed: 5, disputed: 11, facesAgree: false };
    const { trace } = prepareAiTrace(raw, { solar: "unavailable" });
    expect(trace.review?.needsReview).toBe(true);
    expect(trace.review?.notes.some((n) => n.includes("5 of 16"))).toBe(true);
    expect(trace.review?.confidence).toBeGreaterThan(0.5);
    expect(trace.review?.confidence).toBeLessThan(0.95);
  });
});

describe("designRoof uses the repaired trace", () => {
  it("designs a roof with no Solar coverage and says so", () => {
    const d = designRoof({ pin: ll(0, 0), aiTrace: hip() } as RoofDesignContext)!;
    expect(d.outlineSource).toBe("ai-trace");
    expect(d.faceSet.source).toBe("ai-trace");
    expect(d.faceSet.faces).toHaveLength(4);
    expect(d.panels.length).toBeGreaterThan(0);
    expect(d.faceSet.review?.solar).toBe("unavailable");
    expect(d.faceSet.review?.needsReview).toBe(false);
    expect(d.notes.some((n) => n.includes("no coverage"))).toBe(true);
    const centres = d.panels.map((p) => p.center);
    for (const c of centres) {
      const holders = d.faceSet.faces.filter((f) => {
        let inside = false;
        const ring = f.ring;
        for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
          const a = ring[i], b = ring[j];
          if (a.lat > c.lat !== b.lat > c.lat && c.lng < ((b.lng - a.lng) * (c.lat - a.lat)) / (b.lat - a.lat) + a.lng) inside = !inside;
        }
        return inside;
      });
      expect(holders).toHaveLength(1);
    }
  });

  it("packs each face at the Solar pitch inside it", () => {
    const segs = segmentsFor(truth);
    const estimate = {
      estimated: false,
      imageryDate: new Date(Date.now() - 180 * 24 * 3600 * 1000).toISOString().slice(0, 10),
      roofSegments: segs.map((s) => ({ ...s, boundingBox: { sw: s.center, ne: s.center } })),
      panelCapacityWatts: 440,
      panelDimensions: { heightM: 1.762, widthM: 1.134 },
    };
    const d = designRoof({ pin: ll(0, 0), aiTrace: hip(), estimate } as unknown as RoofDesignContext)!;
    const east = d.faceSet.faces.find((f) => f.azimuthDeg === 90);
    const north = d.faceSet.faces.find((f) => f.azimuthDeg === 0);
    expect(north?.pitchDeg).toBe(22);
    expect(east?.pitchDeg).toBe(25);
    expect(d.faceSet.review?.needsReview).toBe(false);
    expect(d.panels.some((p) => p.slopeDegrees === 25)).toBe(true);
    expect(d.panels.some((p) => p.slopeDegrees === 22)).toBe(true);
  });
});

describe("platform payload", () => {
  it("drops broken rings and keeps ensemble and the other tracers", () => {
    const trace = mapPlatformReading(
      {
        status: "done",
        ensemble: { points: 10, agreed: 4, disputed: 6, facesAgree: true },
        buildings: [
          {
            name: "Main",
            main: true,
            flat: false,
            outline: [[0, 0], [10, 0], [10, 10], [0, 10]],
            points: [
              { id: "a", x: 0, y: 0 },
              { id: "b", x: 10, y: 0 },
            ],
            lines: [
              { from: "a", to: "b", kind: "eave", seen: "clear" },
              { from: "missing", to: "a", kind: "hip", seen: "faint" },
            ],
            faces: [
              { name: "North", bearingDeg: 0, pitchDeg: 22, ring: [[0, 0], [10, 0], [10, 5], [0, 5]] },
              { name: "bad", bearingDeg: null, ring: [[Number.NaN, 0], [1, 1], [2, 2]] },
              { name: "short", bearingDeg: 90, ring: [[1, 1], [2, 2]] },
            ],
            obstructions: [{ kind: "vent", ring: [[1, 1], [2, 1], [1.5, 2]] }],
          },
        ],
        traces: [
          {
            faces: [{ name: "North", bearingDeg: 0, ring: [[0, 0], [10, 0], [10, 5], [0, 5]] }],
          },
        ],
      },
      (x, y) => ({ lat: y / 1000, lng: x / 1000 }),
    )!;
    expect(trace.faces).toHaveLength(1);
    expect(trace.faces[0].pitchDeg).toBe(22);
    expect(trace.faces[0].azimuthDeg).toBe(0);
    expect(trace.lines).toHaveLength(1);
    expect(trace.obstructions).toHaveLength(1);
    expect(trace.ensemble).toEqual({ points: 10, agreed: 4, disputed: 6, facesAgree: true });
    expect(trace.candidates).toHaveLength(1);
    expect(trace.outline).toHaveLength(4);
  });
});
