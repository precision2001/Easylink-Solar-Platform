/**
 * Repair and score an AI roof trace before the engine treats it as the design.
 *
 * The AI platform (three Opus tracers) returns one kept trace. Independent
 * tracers agree within 100 mm on only about one corner in five, so a kept
 * trace still has doubled corners, the odd self-crossing face, and edges that
 * wobble off the walls. This module, all local and free of model calls:
 *
 *  1. Drops duplicate points, and points within 10 cm of the line between
 *     their neighbours. Uncrosses a single bowtie. A face that still crosses
 *     itself is dropped.
 *  2. Welds corners within 100 mm into one shared intersection point
 *     (the owner's line tolerance). A step further apart is left alone.
 *  3. When other tracers are attached, moves each corner to the median of
 *     the tracers that sit within 100 mm of each other. Two agreeing tracers
 *     outvote a third. A lone close-up is not pulled toward an outlier.
 *  4. A face seen by two tracers and missed by the kept trace is added.
 *  5. Straightens edges onto the walls, 90° or 45°, and keeps the result
 *     only when no corner moves more than 12 cm and the area changes by
 *     less than 8%. A larger move can erase a real step (66 Frances St).
 *  6. Cross-checks fresh Google Solar segments: azimuth within 15°, plan
 *     area within 10%, one segment centre per face. Pitch is copied from
 *     the segment that falls inside a face. Stale or missing Solar data
 *     never vetoes the trace — rural addresses have no coverage.
 *
 * Lines are not moved to match Google. A mismatch is a needs-review flag.
 */
import { DESIGN_RULES } from "@/lib/designer/designRules";
import { regularizeRoofOutlines } from "@/lib/designer/roofLines";
import {
  fromLocalXY,
  pointInRing,
  ringAreaM2,
  toLocalXY,
  type LatLng,
  type LatLngRing,
} from "./geometry";

type XY = { x: number; y: number };

export type TraceEnsemble = { points: number; agreed: number; disputed: number; facesAgree?: boolean };

export type TraceFace = { ring: LatLngRing; azimuthDeg?: number; pitchDeg?: number; name?: string };

export type TraceLine = { a: LatLng; b: LatLng; kind: string; seen: "clear" | "faint" };

export type TraceShape = {
  noRoof: boolean;
  flat: boolean;
  outline: LatLngRing | null;
  faces: TraceFace[];
  lines: TraceLine[];
  obstructions: { kind: string; ring: LatLngRing }[];
  candidates?: TraceShape[];
  ensemble?: TraceEnsemble;
  review?: TraceReview;
};

export type SolarSegmentRef = {
  pitchDegrees: number;
  azimuthDegrees: number;
  /** Sloped area, as Google Solar reports it. */
  areaM2: number;
  center: LatLng;
};

export type SolarFreshness = "fresh" | "stale" | "unavailable";

export type TraceReview = {
  /** 0–1. Geometry problems and Solar disagreements lower it. A typical tracer disagreement does not, on its own, force a review. */
  confidence: number;
  needsReview: boolean;
  /** Why a person should check the roof before quoting. */
  reasons: string[];
  /** Extra context, including "no Solar coverage". */
  notes: string[];
  solar: "agreed" | "mismatch" | "unavailable" | "stale";
  segments: number;
  matched: number;
  azimuthMismatches: number;
  missedSegments: number;
  mergedFaces: number;
  droppedFaces: number;
  /** |traced plan area − Google ground area| / Google ground area. */
  areaRelErr: number | null;
  /** Share of traced roof area that sits in two faces at once. */
  overlapShare: number;
  agreedPoints: number;
  disputedPoints: number;
  weldedPoints: number;
  /** Corners moved onto the wall / 45° axes. */
  axisSnapped: boolean;
};

export type PrepareOpts = {
  segments?: SolarSegmentRef[] | null;
  solar?: SolarFreshness;
};

const WELD_M = 0.1;
const AGREE_M = 0.1;
const SEARCH_M = 1;
const AXIS_MAX_SHIFT_M = 0.12;
const AXIS_MAX_AREA_CHANGE = 0.08;
const MIN_FACE_M2 = 0.8;
const COLLINEAR_M = 0.1;
const AZIMUTH_OK_DEG = 15;
const AREA_OK = 0.1;
const OVERLAP_OK = 0.08;
const IOU_SAME_FACE = 0.55;
const IOU_ALREADY_KEPT = 0.35;

const angDiff = (a: number, b: number) => Math.abs((((a - b) % 360) + 540) % 360 - 180);

function finiteRing(ring: LatLngRing | null | undefined): LatLngRing | null {
  if (!ring || ring.length < 3) return null;
  const pts = ring.filter((p) => Number.isFinite(p.lat) && Number.isFinite(p.lng));
  return pts.length >= 3 ? pts : null;
}

function dedupe(r: XY[], tol = 0.04): XY[] {
  const out: XY[] = [];
  for (const p of r) {
    const last = out[out.length - 1];
    if (!last || Math.hypot(last.x - p.x, last.y - p.y) > tol) out.push(p);
  }
  if (out.length > 1 && Math.hypot(out[0].x - out[out.length - 1].x, out[0].y - out[out.length - 1].y) <= tol) out.pop();
  return out;
}

function dropCollinear(r: XY[], tolM: number): XY[] {
  let cur = r;
  let changed = true;
  while (changed && cur.length > 3) {
    changed = false;
    const next: XY[] = [];
    for (let i = 0; i < cur.length; i++) {
      const a = cur[(i - 1 + cur.length) % cur.length];
      const b = cur[i];
      const c = cur[(i + 1) % cur.length];
      const dx = c.x - a.x;
      const dy = c.y - a.y;
      const len2 = dx * dx + dy * dy;
      const len = Math.sqrt(len2) || 1e-9;
      const dist = Math.abs(dy * b.x - dx * b.y + c.x * a.y - c.y * a.x) / len;
      const along = len2 > 0 ? ((b.x - a.x) * dx + (b.y - a.y) * dy) / len2 : 0;
      if (dist <= tolM && along > -0.01 && along < 1.01) {
        changed = true;
        continue;
      }
      next.push(b);
    }
    if (next.length >= 3) cur = next;
    else break;
  }
  return cur;
}

function segmentsCross(a: XY, b: XY, c: XY, d: XY): boolean {
  const o = (p: XY, q: XY, r: XY) => (q.x - p.x) * (r.y - p.y) - (q.y - p.y) * (r.x - p.x);
  return o(a, b, c) * o(a, b, d) < 0 && o(c, d, a) * o(c, d, b) < 0;
}

/** True when no non-adjacent edges cross. Exported for the geometry tests. */
export function ringIsSimple(ring: LatLngRing): boolean {
  if (ring.length < 3) return false;
  const o = ring[0];
  const r = ring.map((p) => toLocalXY(p, o));
  return simpleXY(r);
}

function simpleXY(r: XY[]): boolean {
  const n = r.length;
  if (n < 3) return false;
  for (let i = 0; i < n; i++) {
    for (let j = i + 1; j < n; j++) {
      if (Math.abs(i - j) <= 1 || (i === 0 && j === n - 1)) continue;
      if (segmentsCross(r[i], r[(i + 1) % n], r[j], r[(j + 1) % n])) return false;
    }
  }
  return true;
}

/**
 * A polygon with exactly one pair of crossing edges is a single twist.
 * Reversing the vertex run between those edges uncrosses it. Anything
 * with two or more crossings is left alone — guessing the right order
 * would invent a roof.
 */
export function uncrossRing(ring: LatLngRing): { ring: LatLngRing; fixed: boolean; ok: boolean } {
  const origin = ring[0];
  if (!origin) return { ring, fixed: false, ok: false };
  const xy = ring.map((p) => toLocalXY(p, origin));
  const back = (pts: XY[]) => pts.map((p) => fromLocalXY(p, origin));
  if (simpleXY(xy)) return { ring, fixed: false, ok: true };
  const n = xy.length;
  let only: [number, number] | null = null;
  let count = 0;
  for (let i = 0; i < n; i++) {
    for (let j = i + 1; j < n; j++) {
      if (Math.abs(i - j) <= 1 || (i === 0 && j === n - 1)) continue;
      if (segmentsCross(xy[i], xy[(i + 1) % n], xy[j], xy[(j + 1) % n])) {
        count++;
        only = [i, j];
      }
    }
  }
  if (count !== 1 || !only) return { ring, fixed: false, ok: false };
  const [i, j] = only;
  const next = xy.slice();
  const span = next.slice(i + 1, j + 1).reverse();
  for (let k = 0; k < span.length; k++) next[i + 1 + k] = span[k];
  if (!simpleXY(next) || Math.abs(shoelace(next)) < MIN_FACE_M2) return { ring, fixed: false, ok: false };
  return { ring: back(next), fixed: true, ok: true };
}

function shoelace(r: XY[]): number {
  let a = 0;
  for (let i = 0; i < r.length; i++) {
    const p = r[i];
    const q = r[(i + 1) % r.length];
    a += p.x * q.y - q.x * p.y;
  }
  return a / 2;
}

type Clean = { ring: LatLngRing; dropped: boolean; uncrossed: boolean };

function cleanRing(ring: LatLngRing, origin: LatLng, minArea = MIN_FACE_M2): Clean {
  let xy = dedupe(ring.map((p) => toLocalXY(p, origin)));
  xy = dropCollinear(dedupe(xy, 0.02), COLLINEAR_M);
  xy = dedupe(xy, 0.02);
  if (xy.length < 3) return { ring, dropped: true, uncrossed: false };
  const ll = xy.map((p) => fromLocalXY(p, origin));
  const u = uncrossRing(ll);
  if (!u.ok) return { ring, dropped: true, uncrossed: false };
  if (ringAreaM2(u.ring) < minArea) return { ring: u.ring, dropped: true, uncrossed: u.fixed };
  return { ring: u.ring, dropped: false, uncrossed: u.fixed };
}

/** Median so one outlier tracer doesn't pull the corner. */
function medianPoint(pts: XY[]): XY {
  const mid = (s: number[]) => {
    const a = [...s].sort((x, y) => x - y);
    const m = Math.floor(a.length / 2);
    return a.length % 2 ? a[m] : (a[m - 1] + a[m]) / 2;
  };
  return { x: mid(pts.map((p) => p.x)), y: mid(pts.map((p) => p.y)) };
}

/**
 * Points within `tol` of each other (and of every other point in the
 * cluster — no chaining across a step) become their median.
 */
function weldRings(rings: LatLngRing[], origin: LatLng, tol: number): { rings: LatLngRing[]; welded: number } {
  type P = { ri: number; i: number; x: number; y: number };
  const pts: P[] = [];
  rings.forEach((ring, ri) =>
    ring.forEach((p, i) => {
      const q = toLocalXY(p, origin);
      pts.push({ ri, i, x: q.x, y: q.y });
    }),
  );
  const used = new Array(pts.length).fill(false);
  const at: XY[] = new Array(pts.length);
  let welded = 0;
  for (let i = 0; i < pts.length; i++) {
    if (used[i]) continue;
    const cluster = [i];
    used[i] = true;
    for (let j = i + 1; j < pts.length; j++) {
      if (used[j]) continue;
      const nearAll = cluster.every((k) => Math.hypot(pts[j].x - pts[k].x, pts[j].y - pts[k].y) <= tol);
      if (nearAll) {
        cluster.push(j);
        used[j] = true;
      }
    }
    const m = medianPoint(cluster.map((k) => pts[k]));
    for (const k of cluster) at[k] = m;
    if (cluster.length > 1) welded += cluster.length - 1;
  }
  const rebuilt = rings.map((ring) => ring.map(() => ({ lat: 0, lng: 0 })));
  for (let k = 0; k < pts.length; k++) {
    const p = pts[k];
    rebuilt[p.ri][p.i] = fromLocalXY(at[k], origin);
  }
  const cleaned = rebuilt.map((ring) => {
    const xy = dedupe(ring.map((p) => toLocalXY(p, origin)), 0.02);
    return xy.length >= 3 ? xy.map((p) => fromLocalXY(p, origin)) : ring;
  });
  return { rings: cleaned, welded };
}

function distPointToRing(p: XY, ring: XY[]): number {
  let m = Infinity;
  for (let i = 0; i < ring.length; i++) {
    const A = ring[i];
    const B = ring[(i + 1) % ring.length];
    const dx = B.x - A.x;
    const dy = B.y - A.y;
    const l2 = dx * dx + dy * dy;
    const t = l2 > 0 ? Math.max(0, Math.min(1, ((p.x - A.x) * dx + (p.y - A.y) * dy) / l2)) : 0;
    m = Math.min(m, Math.hypot(p.x - (A.x + t * dx), p.y - (A.y + t * dy)));
  }
  return m;
}

function deviationM(before: LatLngRing, after: LatLngRing, origin: LatLng): number {
  const b = before.map((p) => toLocalXY(p, origin));
  const a = after.map((p) => toLocalXY(p, origin));
  let max = 0;
  for (const p of a) max = Math.max(max, distPointToRing(p, b));
  for (const p of b) max = Math.max(max, distPointToRing(p, a));
  return max;
}

/**
 * Straighten every ring together so shared corners stay shared, then keep
 * the result only when it is a small tidy-up. One ring jumping further than
 * AXIS_MAX_SHIFT_M rejects the whole straighten — a step must survive.
 */
function alignRings(rings: LatLngRing[], origin: LatLng): { rings: LatLngRing[]; snapped: boolean } {
  if (rings.length === 0 || rings.every((r) => r.length < 3)) return { rings, snapped: false };
  let aligned: LatLngRing[];
  try {
    aligned = regularizeRoofOutlines(rings, { mergeM: WELD_M, snapDeg: DESIGN_RULES.roofLineSnapDeg });
  } catch {
    return { rings, snapped: false };
  }
  if (aligned.length !== rings.length) return { rings, snapped: false };
  for (let i = 0; i < rings.length; i++) {
    if (aligned[i].length < 3) return { rings, snapped: false };
    if (!ringIsSimple(aligned[i])) return { rings, snapped: false };
    if (deviationM(rings[i], aligned[i], origin) > AXIS_MAX_SHIFT_M) return { rings, snapped: false };
    const before = ringAreaM2(rings[i]);
    const after = ringAreaM2(aligned[i]);
    if (before > 1 && Math.abs(after - before) / before > AXIS_MAX_AREA_CHANGE) return { rings, snapped: false };
  }
  return { rings: aligned, snapped: true };
}

function inXY(p: XY, ring: XY[]): boolean {
  let inside = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const a = ring[i];
    const b = ring[j];
    if (a.y > p.y !== b.y > p.y && p.x < ((b.x - a.x) * (p.y - a.y)) / (b.y - a.y) + a.x) inside = !inside;
  }
  return inside;
}

/** Grid IoU. Identical rings score 1. A huge bbox (a bad coordinate) scores 0. */
export function ringIou(a: LatLngRing, b: LatLngRing, stepM = 0.2): number {
  if (a.length < 3 || b.length < 3) return 0;
  const origin = a[0];
  const A = a.map((p) => toLocalXY(p, origin));
  const B = b.map((p) => toLocalXY(p, origin));
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  for (const p of [...A, ...B]) {
    x0 = Math.min(x0, p.x); y0 = Math.min(y0, p.y); x1 = Math.max(x1, p.x); y1 = Math.max(y1, p.y);
  }
  const cols = Math.ceil((x1 - x0) / stepM);
  const rows = Math.ceil((y1 - y0) / stepM);
  if (cols < 1 || rows < 1 || cols * rows > 250_000) return 0;
  let both = 0, only = 0;
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const p = { x: x0 + (c + 0.5) * stepM, y: y0 + (r + 0.5) * stepM };
      const ia = inXY(p, A);
      const ib = inXY(p, B);
      if (ia && ib) both++;
      else if (ia || ib) only++;
    }
  }
  const union = both + only;
  return union > 0 ? both / union : 0;
}

function meanBestIou(a: LatLngRing[], b: LatLngRing[]): number {
  if (a.length === 0 || b.length === 0) return 0;
  let s = 0;
  for (const r of a) {
    let best = 0;
    for (const q of b) best = Math.max(best, ringIou(r, q));
    s += best;
  }
  return s / a.length;
}

function overlapShare(faces: LatLngRing[]): number {
  const rings = faces.filter((f) => f.length >= 3);
  if (rings.length < 2) return 0;
  const origin = rings[0][0];
  const xy = rings.map((r) => r.map((p) => toLocalXY(p, origin)));
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  for (const r of xy) for (const p of r) {
    x0 = Math.min(x0, p.x); y0 = Math.min(y0, p.y); x1 = Math.max(x1, p.x); y1 = Math.max(y1, p.y);
  }
  const step = 0.25;
  const cols = Math.ceil((x1 - x0) / step);
  const rows = Math.ceil((y1 - y0) / step);
  if (cols < 1 || rows < 1 || cols * rows > 250_000) return 0;
  let covered = 0, stacked = 0;
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const p = { x: x0 + (c + 0.5) * step, y: y0 + (r + 0.5) * step };
      let n = 0;
      for (const ring of xy) if (inXY(p, ring)) n++;
      if (n >= 1) covered++;
      if (n >= 2) stacked++;
    }
  }
  return covered > 0 ? stacked / covered : 0;
}

function nearest(pts: XY[], p: XY, maxM: number): XY | null {
  let best: XY | null = null;
  let d = maxM;
  for (const q of pts) {
    const dist = Math.hypot(q.x - p.x, q.y - p.y);
    if (dist <= d) {
      d = dist;
      best = q;
    }
  }
  return best;
}

/**
 * For each kept corner, look at the nearest corner on every other tracer
 * (within 1 m). If at least two of those points lie within 100 mm of each
 * other, the corner moves to their median — a third tracer 40 cm away
 * does not get a vote. Returns how many corners were agreed or disputed.
 */
function voteVertices(
  rings: LatLngRing[],
  others: LatLngRing[][],
  origin: LatLng,
): { rings: LatLngRing[]; agreed: number; disputed: number } {
  if (others.length === 0) return { rings, agreed: 0, disputed: 0 };
  const otherPts = others.map((set) => set.flat().map((p) => toLocalXY(p, origin)));
  let agreed = 0;
  let disputed = 0;
  const next = rings.map((ring) =>
    ring.map((p) => {
      const q = toLocalXY(p, origin);
      const group: XY[] = [q];
      for (const cloud of otherPts) {
        const n = nearest(cloud, q, SEARCH_M);
        if (n) group.push(n);
      }
      if (group.length < 2) return p;
      let bi = 0, bj = 1, bd = Infinity;
      for (let i = 0; i < group.length; i++) {
        for (let j = i + 1; j < group.length; j++) {
          const d = Math.hypot(group[i].x - group[j].x, group[i].y - group[j].y);
          if (d < bd) {
            bd = d;
            bi = i;
            bj = j;
          }
        }
      }
      if (bd > AGREE_M) {
        disputed++;
        return p;
      }
      const mid = { x: (group[bi].x + group[bj].x) / 2, y: (group[bi].y + group[bj].y) / 2 };
      const cluster = group.filter((g) => Math.hypot(g.x - mid.x, g.y - mid.y) <= AGREE_M);
      if (cluster.length === group.length) agreed++;
      else disputed++;
      return fromLocalXY(medianPoint(cluster), origin);
    }),
  );
  return { rings: next, agreed, disputed };
}

function allRingsOf(t: TraceShape): LatLngRing[] {
  return [...(t.outline && t.outline.length >= 3 ? [t.outline] : []), ...t.faces.map((f) => f.ring)];
}

/**
 * A face two tracers drew and the kept trace missed is added. A face only
 * one tracer drew is not — that is the missed-section case the close-up
 * is for, and adding it here would invent a plane.
 */
function adoptMajorityFaces(kept: TraceFace[], others: TraceShape[]): { faces: TraceFace[]; added: number } {
  if (others.length === 0) return { faces: kept, added: 0 };
  type Item = { trace: number; face: TraceFace };
  const items: Item[] = [];
  others.forEach((t, ti) => t.faces.forEach((f) => items.push({ trace: ti + 1, face: f })));
  const parent = items.map((_, i) => i);
  const find = (i: number): number => (parent[i] === i ? i : (parent[i] = find(parent[i])));
  for (let i = 0; i < items.length; i++) {
    for (let j = i + 1; j < items.length; j++) {
      if (ringIou(items[i].face.ring, items[j].face.ring) >= IOU_SAME_FACE) parent[find(i)] = find(j);
    }
  }
  const groups = new Map<number, Item[]>();
  items.forEach((it, i) => {
    const r = find(i);
    const g = groups.get(r);
    if (g) g.push(it);
    else groups.set(r, [it]);
  });
  const faces = kept.slice();
  let added = 0;
  for (const group of groups.values()) {
    const traces = new Set(group.map((g) => g.trace));
    if (traces.size < 2) continue;
    const best = group
      .map((g) => ({
        g,
        score: group.reduce((s, h) => s + (h === g ? 0 : ringIou(g.face.ring, h.face.ring)), 0),
      }))
      .sort((a, b) => b.score - a.score)[0].g.face;
    const already = faces.some((f) => ringIou(f.ring, best.ring) >= IOU_ALREADY_KEPT);
    if (already) continue;
    if (ringAreaM2(best.ring) < MIN_FACE_M2) continue;
    const cleaned = cleanRing(best.ring, best.ring[0]);
    if (cleaned.dropped) continue;
    const az = group.map((g) => g.face.azimuthDeg).filter((a): a is number => typeof a === "number" && Number.isFinite(a));
    const spread = az.length >= 2 ? Math.max(...az.map((a) => angDiff(a, az[0]))) : 0;
    faces.push({
      ...best,
      ring: cleaned.ring,
      azimuthDeg: az.length === 0 ? best.azimuthDeg : spread <= AZIMUTH_OK_DEG ? circMean(az) : best.azimuthDeg,
    });
    added++;
  }
  return { faces, added };
}

function circMean(degs: number[]): number {
  let s = 0, c = 0;
  for (const d of degs) {
    const r = (d * Math.PI) / 180;
    s += Math.sin(r);
    c += Math.cos(r);
  }
  return (Math.atan2(s, c) * 180 / Math.PI + 360) % 360;
}

function snapLines(lines: TraceLine[], vertices: LatLng[], origin: LatLng): TraceLine[] {
  const xy = vertices.map((p) => toLocalXY(p, origin));
  const snap = (p: LatLng): LatLng => {
    const q = toLocalXY(p, origin);
    const n = nearest(xy, q, 0.25);
    return n ? fromLocalXY(n, origin) : p;
  };
  return lines
    .map((l) => ({ ...l, a: snap(l.a), b: snap(l.b) }))
    .filter((l) => {
      const d = Math.hypot(toLocalXY(l.a, origin).x - toLocalXY(l.b, origin).x, toLocalXY(l.a, origin).y - toLocalXY(l.b, origin).y);
      return d >= 0.2;
    });
}

function distinctCandidates(kept: TraceShape, cands: TraceShape[]): TraceShape[] {
  const faces = kept.faces.map((f) => f.ring);
  return cands.filter((c) => {
    if (c.noRoof || c.faces.length === 0) return false;
    const theirs = c.faces.map((f) => f.ring);
    // A duplicate is the same faces both ways. A tracer that found an extra
    // face still matches every kept face, so the reverse IoU is what keeps it.
    const forward = meanBestIou(faces, theirs);
    const back = meanBestIou(theirs, faces);
    return forward < 0.98 || back < 0.98;
  });
}

type SolarResult = {
  faces: TraceFace[];
  solar: TraceReview["solar"];
  segments: number;
  matched: number;
  azimuthMismatches: number;
  missedSegments: number;
  mergedFaces: number;
  areaRelErr: number | null;
  reasons: string[];
  notes: string[];
};

function crossCheckSolar(trace: TraceShape, faces: TraceFace[], opts: PrepareOpts): SolarResult {
  const solar = opts.solar ?? "unavailable";
  const notes: string[] = [];
  const reasons: string[] = [];
  if (solar === "unavailable") {
    notes.push("Google Solar has no coverage for this address, so pitch and facing were not cross-checked. The roof is traced from the photo only.");
    return { faces, solar: "unavailable", segments: 0, matched: 0, azimuthMismatches: 0, missedSegments: 0, mergedFaces: 0, areaRelErr: null, reasons, notes };
  }
  if (solar === "stale") {
    notes.push("Google's roof data for this address is too old to cross-check the trace. Faces stay as traced from the photo.");
    return { faces, solar: "stale", segments: 0, matched: 0, azimuthMismatches: 0, missedSegments: 0, mergedFaces: 0, areaRelErr: null, reasons, notes };
  }
  const outline = trace.outline;
  const segs = (opts.segments ?? []).filter((s) => Number.isFinite(s.pitchDegrees) && Number.isFinite(s.azimuthDegrees) && s.areaM2 > 0 && Number.isFinite(s.center?.lat));
  const inside = outline && outline.length >= 3 ? segs.filter((s) => pointInRing(s.center, outline)) : segs;
  const flat = trace.flat || (inside.length > 0 && inside.every((s) => s.pitchDegrees < DESIGN_RULES.flatRoofMaxPitchDeg));
  let matched = 0, azimuthMismatches = 0, missedSegments = 0, mergedFaces = 0;
  const next = faces.map((f) => ({ ...f, ring: f.ring.slice() }));
  for (const seg of inside) {
    const holders = next.filter((f) => f.ring.length >= 3 && pointInRing(seg.center, f.ring));
    if (holders.length === 0) {
      missedSegments++;
      continue;
    }
    if (holders.length > 1) {
      azimuthMismatches++;
      continue;
    }
    const f = holders[0];
    const pitch = Math.min(Math.max(seg.pitchDegrees, 0), DESIGN_RULES.maxRoofPitchDeg);
    if (f.pitchDeg === undefined) f.pitchDeg = pitch;
    if (flat) {
      matched++;
      continue;
    }
    if (f.azimuthDeg === undefined || !Number.isFinite(f.azimuthDeg)) {
      f.azimuthDeg = (seg.azimuthDegrees + 360) % 360;
      matched++;
    } else if (angDiff(f.azimuthDeg, seg.azimuthDegrees) <= AZIMUTH_OK_DEG) {
      matched++;
    } else {
      azimuthMismatches++;
      reasons.push(
        `${f.name ? `${f.name} ` : "A face "}faces ${Math.round(f.azimuthDeg)}°, while the Google Solar segment inside it faces ${Math.round(seg.azimuthDegrees)}° (limit ${AZIMUTH_OK_DEG}°). The traced facing is kept.`,
      );
    }
  }
  if (!flat) {
    for (const f of next) {
      const held = inside.filter((s) => pointInRing(s.center, f.ring));
      let merged = false;
      for (let i = 0; i < held.length && !merged; i++) {
        for (let j = i + 1; j < held.length; j++) {
          if (angDiff(held[i].azimuthDegrees, held[j].azimuthDegrees) > 30) {
            merged = true;
            break;
          }
        }
      }
      if (merged) {
        mergedFaces++;
        f.pitchDeg = undefined;
      }
    }
  }
  if (missedSegments > 0) reasons.push(`${missedSegments} Google Solar roof segment${missedSegments === 1 ? "" : "s"} fall outside every traced face, so a face may be missing.`);
  if (mergedFaces > 0) reasons.push(`${mergedFaces} traced face${mergedFaces === 1 ? "" : "s"} cover two Google segments that face different ways, so a hip, valley or ridge may have been merged.`);
  let areaRelErr: number | null = null;
  const ground = inside.reduce((s, g) => s + g.areaM2 * Math.cos((g.pitchDegrees * Math.PI) / 180), 0);
  const plan = next.reduce((s, f) => s + ringAreaM2(f.ring), 0);
  if (ground > 5) {
    areaRelErr = Math.abs(plan - ground) / ground;
    if (areaRelErr > AREA_OK) {
      reasons.push(`Traced plan area is ${Math.round(plan)} m² against Google's ${Math.round(ground)} m² ground area (${Math.round(areaRelErr * 100)}% apart; limit ${Math.round(AREA_OK * 100)}%).`);
    }
  }
  const mismatch = azimuthMismatches > 0 || missedSegments > 0 || mergedFaces > 0 || (areaRelErr != null && areaRelErr > AREA_OK);
  return {
    faces: next,
    solar: mismatch ? "mismatch" : "agreed",
    segments: inside.length,
    matched,
    azimuthMismatches,
    missedSegments,
    mergedFaces,
    areaRelErr,
    reasons,
    notes,
  };
}

function reviewOf(partial: Omit<TraceReview, "confidence" | "needsReview" | "solar"> & { solar: TraceReview["solar"]; facesAgree?: boolean }): TraceReview {
  let c = 1;
  c -= Math.min(0.25, partial.droppedFaces * 0.12);
  c -= Math.min(0.2, partial.azimuthMismatches * 0.1);
  c -= Math.min(0.2, partial.missedSegments * 0.08);
  c -= Math.min(0.25, partial.mergedFaces * 0.12);
  if (partial.areaRelErr != null && partial.areaRelErr > AREA_OK) c -= 0.12;
  if (partial.overlapShare > OVERLAP_OK) c -= 0.1;
  const voted = partial.agreedPoints + partial.disputedPoints;
  if (voted > 0) c -= Math.min(0.15, 0.15 * (partial.disputedPoints / voted));
  if (partial.facesAgree === false) c -= 0.1;
  const confidence = Math.max(0, Math.min(1, c));
  const needsReview =
    partial.droppedFaces > 0 ||
    partial.azimuthMismatches > 0 ||
    partial.missedSegments > 0 ||
    partial.mergedFaces > 0 ||
    (partial.areaRelErr != null && partial.areaRelErr > AREA_OK) ||
    partial.overlapShare > OVERLAP_OK ||
    partial.facesAgree === false ||
    confidence < 0.5;
  return { ...partial, confidence, needsReview };
}

/**
 * Repair `input` and attach a review. Does not call a model. Safe to run
 * on every design, including a trace loaded from the 30-day cache.
 */
export function prepareAiTrace<T extends TraceShape>(input: T, opts: PrepareOpts = {}): { trace: T } {
  if (input.noRoof) {
    const review = reviewOf({
      reasons: [],
      notes: ["The photo shows no building roof here."],
      solar: "unavailable",
      segments: 0, matched: 0, azimuthMismatches: 0, missedSegments: 0, mergedFaces: 0, droppedFaces: 0,
      areaRelErr: null, overlapShare: 0, agreedPoints: 0, disputedPoints: 0, weldedPoints: 0, axisSnapped: false,
    });
    return { trace: { ...input, review, candidates: undefined } };
  }
  const origin = input.outline?.[0] ?? input.faces[0]?.ring[0] ?? { lat: 0, lng: 0 };
  let droppedFaces = 0;
  const cleanFaces: TraceFace[] = [];
  for (const f of input.faces) {
    const ring = finiteRing(f.ring);
    if (!ring) {
      droppedFaces++;
      continue;
    }
    const c = cleanRing(ring, origin);
    if (c.dropped) {
      droppedFaces++;
      continue;
    }
    cleanFaces.push({ ...f, ring: c.ring });
  }
  let outline = finiteRing(input.outline);
  if (outline) {
    const c = cleanRing(outline, origin, 1);
    outline = c.dropped ? finiteRing(input.outline) : c.ring;
  }

  const candidates = distinctCandidates({ ...input, faces: cleanFaces, outline }, input.candidates ?? []);
  let faces = cleanFaces;
  let addedFromVote = 0;
  if (candidates.length >= 1) {
    const adopted = adoptMajorityFaces(faces, candidates);
    faces = adopted.faces;
    addedFromVote = adopted.added;
  }

  let agreedPoints = 0;
  let disputedPoints = 0;
  const bundles: LatLngRing[] = [...(outline ? [outline] : []), ...faces.map((f) => f.ring)];
  if (candidates.length >= 1 && bundles.length > 0) {
    const voted = voteVertices(bundles, candidates.map(allRingsOf), origin);
    agreedPoints = voted.agreed;
    disputedPoints = voted.disputed;
    if (outline) outline = voted.rings[0];
    faces = faces.map((f, i) => ({ ...f, ring: voted.rings[(outline ? 1 : 0) + i] }));
  }

  let weldedPoints = 0;
  const toWeld = [...(outline ? [outline] : []), ...faces.map((f) => f.ring)];
  if (toWeld.length > 0) {
    const w = weldRings(toWeld, origin, WELD_M);
    weldedPoints = w.welded;
    if (outline) outline = w.rings[0];
    faces = faces.map((f, i) => ({ ...f, ring: w.rings[(outline ? 1 : 0) + i] }));
  }

  let axisSnapped = false;
  const toAlign = [...(outline ? [outline] : []), ...faces.map((f) => f.ring)];
  if (toAlign.length > 0 && toAlign.every((r) => r.length >= 3)) {
    const aligned = alignRings(toAlign, origin);
    axisSnapped = aligned.snapped;
    if (aligned.snapped) {
      if (outline) outline = aligned.rings[0];
      faces = faces.map((f, i) => ({ ...f, ring: aligned.rings[(outline ? 1 : 0) + i] }));
    }
  }

  // Weld again: straightening can leave two copies of one corner a few centimetres apart.
  const again = [...(outline ? [outline] : []), ...faces.map((f) => f.ring)];
  if (again.length > 0) {
    const w = weldRings(again, origin, WELD_M);
    weldedPoints += w.welded;
    if (outline) outline = w.rings[0];
    faces = faces.map((f, i) => ({ ...f, ring: w.rings[(outline ? 1 : 0) + i] }));
  }

  // Drop anything the straighten collapsed.
  const kept: TraceFace[] = [];
  for (const f of faces) {
    if (f.ring.length >= 3 && ringIsSimple(f.ring) && ringAreaM2(f.ring) >= MIN_FACE_M2) kept.push(f);
    else droppedFaces++;
  }
  faces = kept;

  if (faces.length === 0 && input.faces.length > 0) {
    // Repair rejected every face. Hand the original trace back with a review
    // so the engine can still draw it, and a person is told to check it.
    const review = reviewOf({
      reasons: ["Every traced face failed the geometry check (self-crossing or collapsed). The original trace is shown unchanged and needs a hand check."],
      notes: [],
      solar: "unavailable",
      segments: 0, matched: 0, azimuthMismatches: 0, missedSegments: 0, mergedFaces: 0,
      droppedFaces: input.faces.length, areaRelErr: null, overlapShare: 0, agreedPoints, disputedPoints, weldedPoints, axisSnapped: false,
      facesAgree: input.ensemble?.facesAgree,
    });
    return { trace: { ...input, review, candidates: undefined } };
  }

  const solar = crossCheckSolar({ ...input, outline, faces }, faces, opts);
  faces = solar.faces;
  const overlap = overlapShare(faces.map((f) => f.ring));
  const reasons = [...solar.reasons];
  const notes = [...solar.notes];
  if (droppedFaces > 0) reasons.push(`${droppedFaces} traced face${droppedFaces === 1 ? "" : "s"} crossed ${droppedFaces === 1 ? "itself" : "themselves"} or collapsed and ${droppedFaces === 1 ? "was" : "were"} dropped.`);
  if (overlap > OVERLAP_OK) reasons.push(`Traced faces overlap on ${Math.round(overlap * 100)}% of the roof, so two planes may have been drawn on top of each other.`);
  if (addedFromVote > 0) notes.push(`${addedFromVote} face${addedFromVote === 1 ? "" : "s"} missed by the kept tracer ${addedFromVote === 1 ? "was" : "were"} added because the other tracers agreed on ${addedFromVote === 1 ? "it" : "them"}.`);
  if (input.ensemble && input.ensemble.points > 0) {
    notes.push(`3 tracers: ${input.ensemble.agreed} of ${input.ensemble.points} corners placed within 100 mm by all.`);
  } else if (agreedPoints + disputedPoints > 0) {
    notes.push(`${agreedPoints} corners agreed within 100 mm across tracers; ${disputedPoints} did not.`);
  }
  if (input.ensemble?.facesAgree === false) reasons.push("The tracers disagreed on how many faces the roof has.");

  const review = reviewOf({
    reasons,
    notes,
    solar: solar.solar,
    segments: solar.segments,
    matched: solar.matched,
    azimuthMismatches: solar.azimuthMismatches,
    missedSegments: solar.missedSegments,
    mergedFaces: solar.mergedFaces,
    droppedFaces,
    areaRelErr: solar.areaRelErr,
    overlapShare: overlap,
    agreedPoints: input.ensemble?.points ? input.ensemble.agreed : agreedPoints,
    disputedPoints: input.ensemble?.points ? input.ensemble.disputed : disputedPoints,
    weldedPoints,
    axisSnapped,
    facesAgree: input.ensemble?.facesAgree,
  });

  const vertices = [...(outline ?? []), ...faces.flatMap((f) => f.ring)];
  const lines = snapLines(input.lines, vertices, origin);
  const obstructions = input.obstructions
    .map((o) => {
      const ring = finiteRing(o.ring);
      if (!ring) return null;
      const c = cleanRing(ring, origin, 0.05);
      return c.dropped && !c.uncrossed ? null : { ...o, ring: c.ring };
    })
    .filter((o): o is TraceShape["obstructions"][number] => Boolean(o));

  const trace = {
    ...input,
    outline,
    faces,
    lines,
    obstructions,
    review,
    candidates: undefined,
  } as T;
  return { trace };
}

/* ── Evaluation (no network, no model) ─────────────────────────────── */

export type TraceScore = {
  /** Median distance from each true corner to its matched traced corner, metres. */
  vertexMedianM: number;
  vertexMeanM: number;
  /** Mean best-match IoU of true faces, with extra traced faces counted as misses. */
  meanFaceIoU: number;
  azimuthMaeDeg: number | null;
  faceCountError: number;
};

function uniqueVertices(t: TraceShape): LatLng[] {
  const origin = t.outline?.[0] ?? t.faces[0]?.ring[0];
  if (!origin) return [];
  const out: LatLng[] = [];
  const seen: XY[] = [];
  for (const p of allRingsOf(t).flat()) {
    const q = toLocalXY(p, origin);
    if (seen.some((s) => Math.hypot(s.x - q.x, s.y - q.y) < 0.05)) continue;
    seen.push(q);
    out.push(p);
  }
  return out;
}

/** How close `pred` is to `truth`. Used by the fixture harness; not called in production. */
export function scoreTrace(pred: TraceShape, truth: TraceShape): TraceScore {
  const tv = uniqueVertices(truth);
  const pv = uniqueVertices(pred);
  const origin = tv[0] ?? { lat: 0, lng: 0 };
  const T = tv.map((p) => toLocalXY(p, origin));
  const P = pv.map((p) => toLocalXY(p, origin));
  const pairs: { i: number; j: number; d: number }[] = [];
  for (let i = 0; i < T.length; i++) {
    for (let j = 0; j < P.length; j++) pairs.push({ i, j, d: Math.hypot(T[i].x - P[j].x, T[i].y - P[j].y) });
  }
  pairs.sort((a, b) => a.d - b.d);
  const usedT = new Set<number>();
  const usedP = new Set<number>();
  const errs: number[] = [];
  for (const pair of pairs) {
    if (usedT.has(pair.i) || usedP.has(pair.j)) continue;
    usedT.add(pair.i);
    usedP.add(pair.j);
    errs.push(pair.d);
    if (usedT.size === T.length) break;
  }
  while (errs.length < T.length) errs.push(1);
  const sorted = [...errs].sort((a, b) => a - b);
  const vertexMedianM = sorted.length ? sorted[Math.floor(sorted.length / 2)] : 0;
  const vertexMeanM = errs.length ? errs.reduce((s, n) => s + n, 0) / errs.length : 0;

  const tf = truth.faces.map((f) => f.ring);
  const pf = pred.faces.map((f) => f.ring);
  const used = new Set<number>();
  let iouSum = 0;
  for (const t of tf) {
    let best = 0, bi = -1;
    pf.forEach((p, i) => {
      if (used.has(i)) return;
      const v = ringIou(t, p);
      if (v > best) {
        best = v;
        bi = i;
      }
    });
    if (bi >= 0) used.add(bi);
    iouSum += best;
  }
  const extras = Math.max(0, pf.length - used.size);
  const meanFaceIoU = tf.length + extras > 0 ? iouSum / (tf.length + extras) : 0;

  const azErr: number[] = [];
  truth.faces.forEach((t) => {
    if (t.azimuthDeg === undefined) return;
    let best = 0, bi = -1;
    pred.faces.forEach((p, i) => {
      const v = ringIou(t.ring, p.ring);
      if (v > best) {
        best = v;
        bi = i;
      }
    });
    const az = bi >= 0 ? pred.faces[bi].azimuthDeg : undefined;
    if (az !== undefined && best >= 0.3) azErr.push(angDiff(az, t.azimuthDeg));
  });
  return {
    vertexMedianM,
    vertexMeanM,
    meanFaceIoU,
    azimuthMaeDeg: azErr.length ? azErr.reduce((s, n) => s + n, 0) / azErr.length : null,
    faceCountError: pred.faces.length - truth.faces.length,
  };
}

export type TraceEvalCase = {
  name: string;
  truth: TraceShape;
  /** The trace as it would arrive from one tracer, before repair. */
  raw: TraceShape;
  segments?: SolarSegmentRef[];
  solar?: SolarFreshness;
};

export type TraceEvalResult = {
  name: string;
  before: TraceScore;
  after: TraceScore;
  review: TraceReview;
};

/** Score a fixture before and after repair. No network and no model calls. */
export function evaluateTraceCase(c: TraceEvalCase): TraceEvalResult {
  const before = scoreTrace(c.raw, c.truth);
  const { trace } = prepareAiTrace(c.raw, { segments: c.segments, solar: c.solar ?? (c.segments?.length ? "fresh" : "unavailable") });
  const after = scoreTrace(trace, c.truth);
  return { name: c.name, before, after, review: trace.review! };
}
