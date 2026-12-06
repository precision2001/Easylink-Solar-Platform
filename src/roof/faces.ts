import { z } from "zod";
import { isAstraModel, modelCostAud, type ChatMessage, type ModelClient, type ModelTurn, type TokenUsage } from "../ai/model.js";
import { lineEvidence } from "./lineEvidence.js";
import { checkByCloseups, confirmPoints, enlargeRegion, mapBuildings } from "./refine.js";
import { placeIntersections } from "./intersections.js";
import { decodePng, encodePng, traceOverlay } from "./overlay.js";

/**
 * Roof faces read from a zoom-21 satellite image by the smart model
 * (Claude Opus 5.5, Sydney). The EasyLink Roof Designer (website,
 * src/lib/roof-design) asks for this as one more reading of a roof and scores
 * it on the same priority tests as its other readings — Google's segments,
 * then the image both ways — after moving its lines onto the edges seen in the
 * image. The AI never has the last word on a line: the image does.
 *
 * Checked on three roofs drawn by hand (8 Nov 2026, Opus 5.5, effort high):
 * every face found (4/4, 6/6, 10/10), faces overlapping the drawn ones 75–93%
 * on the simpler two, corners typically 0.2–0.4 m out (worst 1.4 m on a
 * ten-face roof) — inside the ±1.2 m the line check corrects.
 */

export const ROOF_FACES_SYSTEM = `You trace roofs in Sydney, Australia for solar panel layout, from zoom-21 satellite images (north is up). EasyLink's roof rules, in priority order — follow every one:

1. INTERSECTION POINTS FIRST — THE INTERSECTION RULE (the first rule, above all others). Find and place the intersection points of the roof before anything else. Corners are calculated, never placed by eye: for each point, follow every line that meets there along its CLEAR length, away from the blurred corner — an eave from inside the tiles outwards (the shadow beside the house is not roof; skip the thin gutter line: the edge is where the tiles start), a hip, ridge or valley where the two faces' tiles meet — and put the point where those lines, extended straight, cross. If an edge can't be followed, put the point on the last pixel that is clearly tile and mark its lines "seen":"faint" for a site check. (After you answer, every line is measured along its length and every point is recalculated as the crossing of the fitted lines, then checked on a close-up and confirmed on its own before the lines are joined.)
2. VISIBLE LINES (rule 1 continued). Before naming any face, find every roof line you can SEE: eaves (roof edges), hips, ridges, valleys, steps between levels, the edges of raised boxes and parapets. Mark every point where two or more of those lines meet, or where a line meets the roof's border: these are the intersection points. Each intersection point is ONE point shared by every line that meets there — give it one id and reuse it. Lines run straight from intersection point to intersection point; trace them on the line seen in the image, not where geometry says they should be.
3. BORDERS. Trace the border (outline) of every roof along its eaves, with straight walls and a corner wherever two eaves meet. Then every face gets its own border made of those lines. The border takes in roof surface only: never a courtyard, light well, void, balcony, terrace, pool, ground or the gap beside a lower roof, even where the roof wraps around it; step the border in around them.
4. FACES FROM THE LINES. A face is one continuous plane bounded by the lines in rule 1. Find every face, including narrow strips and small triangles (a light or dark strip between faces is its own face). Never merge faces across a hip, valley or ridge. Adjacent faces share their corner points exactly.
5. FLAT OR LOW-PITCH ROOFS (white or grey metal sheet, under about 5 degrees). There are no hips. A flat roof is ONE face unless a visible line runs between two intersection points: split ONLY where the image shows that line. No visible line connecting two intersection points means no split. Sections of a flat roof are the closed shapes the visible lines make (steps across the roof, raised boxes, folds).
6. PITCHED ROOFS (tiles or pitched metal). A hip, valley or ridge the roof's shape requires stays even where it shows only faintly (two faces lit alike) — mark it "seen":"faint" so it is checked on site. Never drop it: a panel must never sit across one. Hips usually run at 45 degrees to the walls in plan; a hip end and a gable end look different (a gable end has no hip lines and a straight eave across the end) — read which one the image shows.
7. SHADOWS POINT TO ROOF LINES. A shadow on a roof means something higher stands beside it, on the sun side (north). Trace the edge that casts the shadow. If that edge meets the border or another roof line at an intersection point, it IS a roof line (a step, a raised box, a parapet): trace the whole section with all its corners. Only a shadow whose casting edge connects to no other line is an obstruction (vent, whirlybird, air-conditioner, antenna). A shadow cast by something off the roof (a tree, a neighbour's wall) is "shading", not a line.
8. OBSTRUCTIONS. Mark every vent, whirlybird, flue, antenna, skylight, air-conditioner, rooftop plant and existing solar panel as an obstruction with its true shape.
9. WHAT IS AND ISN'T THE ROOF. Never include neighbouring buildings, or roofs across the land lot line when a lot is given. A terrace or attached house is only the strip between its party walls. Patios, carports and verandahs at a lower level are separate roofs, not part of the main roof. Bare ground, yards, building sites and car parks are NOT roofs: if there is no building roof where asked, say so with "no_roof": true.
10. WHICH BUILDINGS. When the request says "site", trace EVERY building on the land lot, each with its own border, lines, points, faces and obstructions. Otherwise trace the building under the centre of the image only.

WORKED EXAMPLES (traced by EasyLink's owner; follow the same reading):
A. Flat metal townhouse row (66 Frances St, Lidcombe): a long rectangle of white sheet roof, 5 units. Each unit has a RAISED BOX against the left eave: its top edge casts a dark wedge shadow onto the roof below (the wedge starts wide at the eave and tapers to a point about 6 m in); its other sides are thin light lines best seen in the contrast image. Correct trace: each box is its own section with all 4 corners (top-left on the eave, top-right where the wedge ends, bottom-right, bottom-left on the eave; where a box's bottom meets a line across the roof, that corner is shared). Only TWO lines cross the full width (eave to eave), each just below one of the first two wedges, along the thin light line where the roof steps down. The other wedges do NOT continue across the roof. Result: 3 main sections + 4 boxes = 7 faces, 18 intersection points. Wrong reading (do not do this): drawing every wedge as a full-width step line.
B. Pitched hip roof with a wing (12 Fursorb St, Marayong): main hip roof whose ridge F-G runs between two hip junctions; from G hips go to the north, east and south corners. The ridge's west end F is a junction of five lines: the ridge, a valley down-left to the wing's inner corner K, a line straight down to the eave beside a lower box, and two lines west into the wing. The north-west wing has a stepped north eave and two narrow strips between parallel lines (each strip its own face). The south-west wing ends in a HIP end (hips from both outer corners meet at K), not a gable. Correct trace: 13 marked intersection points, 14 interior lines, 11 faces including the narrow strips. Wrong readings: merging the narrow strips into the faces beside them; a gable at the wing's end.

C. Hip roof with a front wing, house under construction (53 Turffontein Ave, Box Hill): a main hip roof (ridge between two hip junctions; hips from the top junction to the north and east corners, from the lower junction to the west corner) and a smaller FRONT WING at the south-west with its own hip end. The wing's ridge is a short continuation of the main ridge after a JOG: the main ridge ends at a junction, a hip runs from there down to a second junction, and the wing's ridge continues from that second junction. A VALLEY runs from that second junction to the inner corner of the eave where the wing steps in, and a narrow strip face lies between the valley and the wing's hip. The wing's hip end has hips from its two outer corners meeting at the wing ridge's end. Correct trace: 10 intersection points, 6 eaves (the eave steps in twice at the wing), 6 faces — the main roof's north hip end, west face and long east face (which runs down past the wing), the face between the main ridge and the valley, the narrow strip, and the wing's hip end. Wrong reading (do not do this): one simple hip roof with four faces drawn across the wing.

The second image, when given, is the same view with local contrast boosted: faint lines on white or metal roofs (box edges, light step lines) show clearly there. Use it to find lines; give coordinates in the first image's pixels (the two images line up exactly).
Coordinates are image pixels: x from the left edge, y from the top edge. Be precise: about 3 cm per pixel, and lines must land within 3 pixels of the line in the image.

Answer with JSON only:
{"walls_deg": <compass bearing of the main wall direction>,
 "no_roof": false,
 "buildings": [{
   "name": "...", "main": true, "flat": false,
   "outline": [[x,y],...],
   "points": [{"id":"P1","x":0,"y":0}],
   "lines": [{"from":"P1","to":"P2","kind":"eave|hip|ridge|valley|step|box|parapet|fold","seen":"clear|faint"}],
   "faces": [{"name":"...","facing":"N|NNE|NE|ENE|E|ESE|SE|SSE|S|SSW|SW|WSW|W|WNW|NW|NNW|flat or a bearing in degrees","points":["P1","P2","P3"]}],
   "obstructions": [{"kind":"vent|whirlybird|flue|antenna|skylight|aircon|plant|panels|shading","ring":[[x,y],...]}]
 }],
 "notes": "..."}`;

/**
 * Astra over-splits faces (owner, 6 Dec 2026: 21 faces on a 9-face roof).
 * Appended only when the tracer is Astra. Opus keeps ROOF_FACES_SYSTEM unchanged.
 */
export const ASTRA_NO_SPLIT =
  "Do not split a single continuous roof plane. A change of colour or shade, a shadow, existing solar panels, or a faint mark is not a new face unless a hip, valley, ridge or a step runs between two intersection points.";

/** The system prompt for one tracer call. Opus gets the shared prompt; Astra also gets the no-split line. */
export function traceSystem(modelId: string, system = ROOF_FACES_SYSTEM): string {
  if (system !== ROOF_FACES_SYSTEM || !isAstraModel(modelId)) return system;
  return `${ROOF_FACES_SYSTEM}\n\n${ASTRA_NO_SPLIT}`;
}

export const RoofFacesRequest = z.object({
  /** The image, base64 (PNG, JPEG or WebP), at most about 3.75 MB once decoded. */
  imageBase64: z.string().min(100).max(5_000_000),
  format: z.enum(["png", "jpeg", "webp"]).default("png"),
  widthPx: z.number().int().min(64).max(4096),
  heightPx: z.number().int().min(64).max(4096),
  /** Ground size of one pixel, when known (shown to the model; used to drop slivers). */
  metresPerPixel: z.number().positive().max(1).optional(),
  /** Free text for the model, e.g. the address or "terrace: stay between the party walls". */
  hint: z.string().max(500).optional(),
  /** The same view with local contrast boosted (same size and format), for faint lines on white or metal roofs. */
  contrastBase64: z.string().min(100).max(5_000_000).optional(),
  /**
   * A second aerial photo of the same frame from another source (NSW Spatial
   * Services), moved onto the first so the same pixel is the same spot, and
   * a short note of what it is (source, capture date, pixel size).
   */
  secondImageBase64: z.string().min(100).max(5_000_000).optional(),
  secondImageNote: z.string().max(300).optional(),
  /** The land lot in image pixels: nothing outside it is traced. */
  lot: z.array(z.tuple([z.number(), z.number()])).min(3).max(400).optional(),
  /** "house": the building at the centre (default); "site": every building on the lot. */
  scope: z.enum(["house", "site"]).default("house"),
  /** Rounds of self-check: Opus sees its trace drawn on the photo and corrects it (0 = none). */
  review: z.number().int().min(0).max(3).default(2),
  /**
   * After the self-check: every point placed on a 4× close-up of itself, then
   * each line snapped onto the photo's edge within 30 cm (owner, 10 Nov 2026).
   */
  refine: z.boolean().optional(),
  /** Model test only (owner, 29 Nov 2026): read with this model instead of the usual smart model. */
  smartModel: z.enum(["opus-5-5", "fable-5-2", "opus-5-5-x3"]).optional(),
});
export type RoofFacesRequest = z.infer<typeof RoofFacesRequest>;

export type RoofFaceReading = {
  name: string;
  /** Compass bearing the face slopes down towards (0 = north), when the model gave one. */
  bearingDeg: number | null;
  /** Corners in image pixels. */
  ring: [number, number][];
};

export type RoofPoint = { id: string; x: number; y: number };
export type RoofLine = { from: string; to: string; kind: string; seen: "clear" | "faint" };
export type RoofObstructionReading = { kind: string; ring: [number, number][] };
export type RoofBuilding = {
  name: string;
  main: boolean;
  flat: boolean;
  outline: [number, number][];
  points: RoofPoint[];
  lines: RoofLine[];
  faces: RoofFaceReading[];
  obstructions: RoofObstructionReading[];
};

/** What the steps after the self-check did. */
export type RefineReport = { sections: number; calculated: number; marked: number; closeupFlags: number; notConfirmed: number };
/** Seconds each step of a reading took (owner, 2 Dec 2026: see where the time goes). */
export type ReadingTimings = { trace: number; selfCheck?: number; sections?: number; checks?: number; total: number };
/** Three tracers at once (test, owner 2 Dec 2026): how far they agreed. */
export type EnsembleReport = { tracers: number; usable: number; points: number; agreed: number; disputed: number; facesAgree: boolean };

export type RoofFacesResult = {
  /** Every face of every building (kept for readers that only use faces). */
  faces: RoofFaceReading[];
  buildings: RoofBuilding[];
  noRoof: boolean;
  wallsDeg: number | null;
  notes: string;
  usage: { inputTokens: number; outputTokens: number };
};

const COMPASS = ["N", "NNE", "NE", "ENE", "E", "ESE", "SE", "SSE", "S", "SSW", "SW", "WSW", "W", "WNW", "NW", "NNW"];

/** "NNE" → 22.5, "135" → 135, anything else → null. */
export function bearingOf(facing: unknown): number | null {
  if (typeof facing === "number" && Number.isFinite(facing)) return ((facing % 360) + 360) % 360;
  if (typeof facing !== "string") return null;
  const t = facing.trim().toUpperCase().replace(/[^A-Z0-9.]/g, "");
  const i = COMPASS.indexOf(t);
  if (i >= 0) return i * 22.5;
  const n = Number(t);
  return t !== "" && Number.isFinite(n) ? ((n % 360) + 360) % 360 : null;
}

/** The JSON object in a model reply (it may come wrapped in a code fence or a sentence). */
export function jsonIn(text: string): unknown {
  const start = text.indexOf("{");
  const end = text.lastIndexOf("}");
  if (start < 0 || end <= start) return null;
  const slice = text.slice(start, end + 1);
  try {
    return JSON.parse(slice);
  } catch {
    // Astra (and others) sometimes leave a trailing comma before the closing brace.
    try {
      return JSON.parse(slice.replace(/,\s*([}\]])/g, "$1"));
    } catch {
      return null;
    }
  }
}

/** A first-trace reply the platform can turn into a roof (or an explicit "no roof"). */
export function roofReplyOk(text: string): boolean {
  const raw = jsonIn(text);
  if (!raw || typeof raw !== "object") return false;
  const o = raw as Record<string, unknown>;
  if (o.no_roof === true) return true;
  if (Array.isArray(o.buildings) && o.buildings.length > 0) return true;
  if (Array.isArray(o.faces) && o.faces.length > 0) return true;
  return false;
}

/** A missed-section reply: nothing missing, or a full replacement trace. */
export function missedSectionReplyOk(text: string): boolean {
  const raw = jsonIn(text) as { missing?: boolean } | null;
  if (!raw || typeof raw !== "object") return false;
  if (raw.missing === false) return true;
  return raw.missing === true && roofReplyOk(text);
}

function areaPx(ring: [number, number][]): number {
  let a = 0;
  ring.forEach(([x1, y1], i) => {
    const [x2, y2] = ring[(i + 1) % ring.length] ?? ring[0]!;
    a += x1 * y2 - x2 * y1;
  });
  return Math.abs(a) / 2;
}

const MAX_BUILDINGS = 12;

/** A ring of [x, y] pixel points, clamped to the image, without repeats; null when unusable. */
function cleanRing(raw: unknown, W: number, H: number, max = 60): [number, number][] | null {
  if (!Array.isArray(raw)) return null;
  const ring: [number, number][] = [];
  for (const p of raw.slice(0, max)) {
    if (!Array.isArray(p) || p.length < 2) continue;
    const x = Number(p[0]);
    const y = Number(p[1]);
    if (!Number.isFinite(x) || !Number.isFinite(y)) continue;
    const q: [number, number] = [Math.min(W, Math.max(0, x)), Math.min(H, Math.max(0, y))];
    const last = ring[ring.length - 1];
    if (!last || last[0] !== q[0] || last[1] !== q[1]) ring.push(q);
  }
  const first = ring[0];
  const lastPt = ring[ring.length - 1];
  if (ring.length > 1 && first && lastPt && first[0] === lastPt[0] && first[1] === lastPt[1]) ring.pop();
  return ring.length >= 3 ? ring : null;
}

const str = (v: unknown, max: number, dflt: string) => (typeof v === "string" && v.trim() ? v.trim().slice(0, max) : dflt);

/**
 * The reading from a model reply, cleaned: buildings with their outline,
 * intersection points, lines, faces (built from the shared points) and
 * obstructions; corners inside the image; no slivers (under 0.5 m², or 500 px²
 * when the scale is unknown). A reply in the older shape (top-level faces with
 * rings) is read as one building.
 */
export function cleanFaces(raw: unknown, req: Pick<RoofFacesRequest, "widthPx" | "heightPx" | "metresPerPixel">): Omit<RoofFacesResult, "usage"> {
  const W = req.widthPx;
  const H = req.heightPx;
  const obj = (raw && typeof raw === "object" ? raw : {}) as Record<string, unknown>;
  const minArea = req.metresPerPixel ? 0.5 / (req.metresPerPixel * req.metresPerPixel) : 500;
  const facesOf = (list: unknown, pts: Map<string, [number, number]>): RoofFaceReading[] => {
    const out: RoofFaceReading[] = [];
    for (const f of Array.isArray(list) ? list.slice(0, 60) : []) {
      const o = (f && typeof f === "object" ? f : {}) as Record<string, unknown>;
      let ring: [number, number][] | null = null;
      if (Array.isArray(o.points)) {
        const r = (o.points as unknown[]).map((id) => pts.get(String(id))).filter((p): p is [number, number] => Boolean(p));
        ring = cleanRing(r, W, H);
      }
      if (!ring) ring = cleanRing(o.ring, W, H);
      if (!ring || areaPx(ring) < minArea) continue;
      out.push({ name: str(o.name, 80, `Face ${out.length + 1}`), bearingDeg: bearingOf(o.facing), ring });
    }
    return out;
  };
  const buildings: RoofBuilding[] = [];
  for (const bRaw of Array.isArray(obj.buildings) ? obj.buildings.slice(0, MAX_BUILDINGS) : []) {
    const b = (bRaw && typeof bRaw === "object" ? bRaw : {}) as Record<string, unknown>;
    const points: RoofPoint[] = [];
    const pts = new Map<string, [number, number]>();
    for (const pRaw of Array.isArray(b.points) ? b.points.slice(0, 300) : []) {
      const p = (pRaw && typeof pRaw === "object" ? pRaw : {}) as Record<string, unknown>;
      const id = String(p.id ?? "");
      const x = Number(p.x);
      const y = Number(p.y);
      if (!id || pts.has(id) || !Number.isFinite(x) || !Number.isFinite(y)) continue;
      const q: [number, number] = [Math.min(W, Math.max(0, x)), Math.min(H, Math.max(0, y))];
      pts.set(id, q);
      points.push({ id, x: q[0], y: q[1] });
    }
    const lines: RoofLine[] = [];
    for (const lRaw of Array.isArray(b.lines) ? b.lines.slice(0, 400) : []) {
      const l = (lRaw && typeof lRaw === "object" ? lRaw : {}) as Record<string, unknown>;
      const from = String(l.from ?? "");
      const to = String(l.to ?? "");
      if (!pts.has(from) || !pts.has(to) || from === to) continue;
      lines.push({ from, to, kind: str(l.kind, 20, "line"), seen: l.seen === "faint" ? "faint" : "clear" });
    }
    const faces = facesOf(b.faces, pts);
    const outline = cleanRing(b.outline, W, H, 120);
    const obstructions: RoofObstructionReading[] = [];
    for (const oRaw of Array.isArray(b.obstructions) ? b.obstructions.slice(0, 80) : []) {
      const o = (oRaw && typeof oRaw === "object" ? oRaw : {}) as Record<string, unknown>;
      const ring = cleanRing(o.ring, W, H, 40);
      if (ring) obstructions.push({ kind: str(o.kind, 20, "obstruction"), ring });
    }
    if (!outline && faces.length === 0) continue;
    buildings.push({
      name: str(b.name, 80, `Building ${buildings.length + 1}`),
      main: b.main === true,
      flat: b.flat === true,
      outline: outline ?? [],
      points,
      lines,
      faces,
      obstructions,
    });
  }
  // The older reply shape: faces with rings at the top level.
  if (buildings.length === 0 && Array.isArray(obj.faces)) {
    const faces = facesOf(obj.faces, new Map());
    if (faces.length) buildings.push({ name: "Main roof", main: true, flat: false, outline: [], points: [], lines: [], faces, obstructions: [] });
  }
  if (buildings.length && !buildings.some((b) => b.main)) buildings[0]!.main = true;
  return {
    faces: buildings.flatMap((b) => b.faces).slice(0, 120),
    buildings,
    noRoof: obj.no_roof === true && buildings.length === 0,
    wallsDeg: bearingOf(obj.walls_deg),
    notes: typeof obj.notes === "string" ? obj.notes.slice(0, 1000) : "",
  };
}

export const ROOF_REVIEW_TEXT = (list: string, unseen = "") => `The last image is YOUR trace drawn on the same photo: border magenta, clear lines yellow, faint lines orange dashed, intersection points cyan with their number. Check it against the photo, at full detail, one item at a time:
1. Every intersection point must sit exactly where its lines meet in the photo (a corner, the end of a hip, ridge or valley, a box corner, where a step line meets the border). Move any point that is off by more than 3 pixels. One shared point per junction: all its lines end there.
2. Every line must lie on a roof line you can see in the photo (either image). A line drawn across plain roof is wrong: move its points onto the real line, or remove it (a flat roof can have no split).
3. Add every visible roof line and intersection point you missed: box edges, step lines, hips, valleys, ridges, parapets, and the lines a shadow edge shows (rule 7).
4. The border must follow the roof edge on every side, inside the walls and gutters, with corners on the real corners.
5. Nothing that isn't roof may be inside the border or a face: courtyards, light wells, voids, balconies, terraces, pools, ground, gaps between buildings, a lower roof's dark gap, neighbours' roofs. Look along every side of the border: where it crosses or takes in something dark or open that isn't roof surface, move it back onto the roof's own edge (the parapet line), adding corners where the roof steps in. New panels will be laid on every face exactly as drawn, so a face over a courtyard puts panels over the courtyard.
6. Every part of the roof must be inside a face: look along the whole building for wings, lower roofs, porch and garage roofs, and each slope of a hip. A wing with its own hips or ridge gets its own faces, its own ridge and hips, and its corners on its own eaves; never one big face drawn across two roofs, and never a corner placed in the middle of another roof.
7. Faces must be rebuilt from the corrected points and lines.
${unseen ? `Lines NOT on any edge the photo shows (checked pixel by pixel along each line): ${unseen}. Each is wrong as drawn: move its points onto the edge the photo shows (the parapet line, the roof's own edge, the real hip, ridge or valley), or remove it if there is no such line. A border side must run along the roof's edge, never straight across roof or across a courtyard.
` : ""}Points by number: ${list}
Reply with the full corrected trace in the same JSON shape (all buildings, points, lines, faces, obstructions). JSON only.`;

const roundPts = (r: Omit<RoofFacesResult, "usage">) => r.buildings.flatMap((b) => b.points.map((p) => [p.x, p.y] as [number, number]));

/** How far the points moved between two readings: the mean distance from each new point to the nearest old one (px). */
export function traceShift(a: Omit<RoofFacesResult, "usage">, b: Omit<RoofFacesResult, "usage">): number {
  const A = roundPts(a);
  const B = roundPts(b);
  if (!A.length || !B.length) return Infinity;
  const d = B.map(([x, y]) => Math.min(...A.map(([u, v]) => Math.hypot(x - u, y - v))));
  return d.reduce((s, v) => s + v, 0) / d.length + Math.abs(A.length - B.length) * 5;
}

/** The first message of every trace: the photo(s) and what to trace. */
export function firstTraceMessages(req: RoofFacesRequest): { photo: Buffer; messages: ChatMessage[]; maxTokens: number } {
  const scale = req.metresPerPixel ? `, about ${(req.metresPerPixel * 100).toFixed(1)} cm per pixel` : "";
  const scope =
    req.scope === "site"
      ? "Trace EVERY building on the land lot (scope: site)."
      : "Trace the building under the centre of the image (scope: house).";
  const lot = req.lot?.length ? ` The land lot, in image pixels: ${JSON.stringify(req.lot.map(([x, y]) => [Math.round(x), Math.round(y)]))}. Trace nothing outside it.` : "";
  const contrast = req.contrastBase64 ? " The second image is the same view with local contrast boosted." : "";
  const second = req.secondImageBase64
    ? ` The ${req.contrastBase64 ? "third" : "second"} image is another aerial photo of the same frame${req.secondImageNote ? ` (${req.secondImageNote})` : ""}, lined up with the first. Use it to confirm lines, corners and edges that are faint, hidden by shade or blurred in the first; trace what the first photo shows, and if a building or roof part was added, removed or changed between the two, follow the first and say so in notes.`
    : "";
  const photo = Buffer.from(req.imageBase64, "base64");
  const messages: ChatMessage[] = [
    {
      role: "user",
      image: { format: req.format, bytes: photo },
      images: [
        ...(req.contrastBase64 ? [{ format: req.format, bytes: Buffer.from(req.contrastBase64, "base64") }] : []),
        ...(req.secondImageBase64 ? [{ format: req.format, bytes: Buffer.from(req.secondImageBase64, "base64") }] : []),
      ],
      text: `This image is ${req.widthPx} x ${req.heightPx} pixels${scale}.${contrast}${second} ${scope}${lot} First the visible lines and intersection points, then borders, then faces and obstructions.${req.hint ? ` ${req.hint}` : ""} JSON only.`,
    },
  ];
  const maxTokens = req.scope === "site" ? 24000 : 12000;
  return { photo, messages, maxTokens };
}

/** Ask the smart model for the faces of the roof in the image, then have it check its trace against the photo. */
/**
 * Self-check rounds, at most. One round (owner, 11 Nov 2026): further rounds had
 * Opus move lines by eye, and the intersection step recalculates every corner
 * from the measured edges anyway, so they cost 60-120 s for nothing.
 */
export const REVIEW_MAX = 1;

/** Which models read a roof. Close-ups and the self-check stay on `check` (the smart model). */
export type RoofTraceCall = {
  /** First traces and the missed-section call. Defaults to the model passed in. */
  tracer?: ModelClient;
  tracerId?: string;
  /** Used when that tracer throws or does not return roof JSON. */
  fallback?: { model: ModelClient; modelId: string };
  /** Self-check, close-ups and the points confirmation. Defaults to the model passed in. */
  check?: ModelClient;
  checkId?: string;
};

type TraceRun = {
  tracer: ModelClient;
  tracerId: string;
  fallback?: { model: ModelClient; modelId: string };
  check: ModelClient;
  checkId: string;
  usage: TokenUsage;
  costAud: number;
  fallbacks: number;
  keptModel: string;
};

function blankUsage(): TokenUsage {
  return { inputTokens: 0, outputTokens: 0, cacheReadInputTokens: 0, cacheWriteInputTokens: 0 };
}

function blankRun(model: ModelClient, trace?: RoofTraceCall): TraceRun {
  return {
    tracer: trace?.tracer ?? model,
    tracerId: trace?.tracerId ?? "",
    fallback: trace?.fallback,
    check: trace?.check ?? model,
    checkId: trace?.checkId ?? "",
    usage: blankUsage(),
    costAud: 0,
    fallbacks: 0,
    keptModel: "",
  };
}

function bill(run: TraceRun, modelId: string, usage: TokenUsage) {
  run.usage.inputTokens += usage.inputTokens;
  run.usage.outputTokens += usage.outputTokens;
  run.usage.cacheReadInputTokens = (run.usage.cacheReadInputTokens ?? 0) + (usage.cacheReadInputTokens ?? 0);
  run.usage.cacheWriteInputTokens = (run.usage.cacheWriteInputTokens ?? 0) + (usage.cacheWriteInputTokens ?? 0);
  run.costAud += modelCostAud(modelId, usage);
}

type TraceArgs = { maxTokens: number; system: string; messages: ChatMessage[] };

/**
 * One tracer call. Astra is asked with its own prompt line. A throw or a reply
 * that is not roof JSON is tried once on the fallback model (Opus), so a roof
 * is not left untraced because the tracer switched.
 */
async function tracerConverse(run: TraceRun, args: TraceArgs, ok: (text: string) => boolean): Promise<{ turn: ModelTurn; modelId: string }> {
  const ask = async (model: ModelClient, modelId: string) => {
    const t0 = Date.now();
    const turn = await model.converse({ tier: "smart", effort: "high", maxTokens: args.maxTokens, system: traceSystem(modelId, args.system), messages: args.messages });
    bill(run, modelId, turn.usage);
    const good = ok(turn.text);
    console.log(`roof-trace model=${modelId || "smart"} ok=${good} stop=${turn.stopReason} ms=${Date.now() - t0} in=${turn.usage.inputTokens} out=${turn.usage.outputTokens} cacheWrite=${turn.usage.cacheWriteInputTokens ?? 0}`);
    return { turn, good };
  };
  try {
    const first = await ask(run.tracer, run.tracerId);
    if (first.good || !run.fallback) return { turn: first.turn, modelId: run.tracerId };
    console.warn(`roof-trace model=${run.tracerId} returned no usable JSON (stop ${first.turn.stopReason}, ${first.turn.text.length} chars); falling back to ${run.fallback.modelId}`);
  } catch (err) {
    if (!run.fallback) throw err;
    console.warn(`roof-trace model=${run.tracerId} failed; falling back to ${run.fallback.modelId}`, err instanceof Error ? err.message : err);
  }
  run.fallbacks += 1;
  const fb = await ask(run.fallback!.model, run.fallback!.modelId);
  return { turn: fb.turn, modelId: run.fallback!.modelId };
}

function kept(run: TraceRun, modelId: string, faces: number) {
  run.keptModel = modelId;
  console.log(`roof-trace kept model=${modelId || "smart"} faces=${faces} fallbacks=${run.fallbacks} costAud=${run.costAud.toFixed(4)}`);
}

export async function readRoofFaces(model: ModelClient, req: RoofFacesRequest, budgetMs = 360_000, trace?: RoofTraceCall): Promise<RoofFacesResult & { reviews: number; refined?: RefineReport; timings?: ReadingTimings; traceModel?: string; fallbacks?: number; costAud?: number }> {
  const t0 = Date.now();
  const run = blankRun(model, trace);
  const { photo, messages, maxTokens } = firstTraceMessages(req);
  const roofOk = (text: string) => {
    const r = cleanFaces(jsonIn(text), req);
    return r.buildings.length > 0 || r.noRoof;
  };
  let { turn, modelId } = await tracerConverse(run, { maxTokens, system: ROOF_FACES_SYSTEM, messages }, roofOk);
  let result = cleanFaces(jsonIn(turn.text), req);
  // A reply cut off by the token limit (a model that thinks longer, e.g. Fable
  // 5.2 in the 29 Nov 2026 model test) is asked once more with twice the room.
  // Astra that comes back cut off has already fallen back to Opus above.
  if (!result.buildings.length && !result.noRoof && turn.stopReason === "max_tokens" && !run.fallback) {
    turn = await run.tracer.converse({ tier: "smart", effort: "high", maxTokens: maxTokens * 2, system: traceSystem(run.tracerId), messages });
    bill(run, run.tracerId, turn.usage);
    modelId = run.tracerId;
    result = cleanFaces(jsonIn(turn.text), req);
  }
  // Nothing readable: say why, so an empty reading is never silent.
  if (!result.buildings.length && !result.noRoof) {
    const why = `Unreadable reply (stop: ${turn.stopReason}, ${turn.text.length} characters, ${turn.usage.outputTokens} output tokens).`;
    kept(run, modelId, 0);
    return { ...result, notes: [why, turn.text.slice(0, 300)].filter(Boolean).join(" "), usage: run.usage, reviews: 0, traceModel: modelId || undefined, fallbacks: run.fallbacks, costAud: run.costAud };
  }
  const secs = (from: number) => Math.round((Date.now() - from) / 100) / 10;
  const timings: ReadingTimings = { trace: secs(t0), total: 0 };
  let reviews = 0;
  // STEP 1, HARD-CODED (owner, 10 Nov 2026: "identifying precise intersection
  // points" is the first step of every roof). Before anything else looks at
  // the trace, its corners are calculated, never kept where Opus put them by
  // eye: every line through a point is measured every 5-10 px, fitted (±100 mm)
  // and the point is where the fitted lines cross. It runs on the first trace,
  // again on every self-checked trace and after any added section, so no
  // corner placed by eye survives to the faces or the panels.
  const refined = { sections: 0, calculated: 0, marked: 0, closeupFlags: 0, notConfirmed: 0 };
  let unsure: { b: number; id: string }[] | null = null; // null: corners not calculated (no scale)
  const placeCorners = (r: typeof result): typeof result => {
    const mpp = req.metresPerPixel ?? 0;
    if (req.format !== "png" || !(mpp > 0) || !r.buildings.length) return r;
    const rep = placeIntersections(photo, r.buildings, mpp);
    refined.calculated = rep.placed;
    refined.marked = rep.marked;
    unsure = rep.unsure;
    return { ...r, faces: r.buildings.flatMap((b) => b.faces) };
  };
  result = placeCorners(result);
  // The self-check: the trace drawn on the photo, back to Opus, until it stops moving
  // (under 2 px) and every line lies on an edge the photo shows (owner, 10 Nov 2026),
  // or the time budget for a reading runs out. Lines the photo doesn't show keep
  // the check going, but never past REVIEW_MAX rounds (one).
  const unseenOf = (r: typeof result) => (lineEvidence(photo, r.buildings) ?? []).filter((l) => !l.seen);
  let unseen = unseenOf(result);
  const maxRounds = Math.min(req.review, REVIEW_MAX);
  const tCheck = Date.now();
  while (reviews < maxRounds && req.format === "png" && result.buildings.length && Date.now() - t0 < budgetMs * 0.75) {
    const drawn = traceOverlay(photo, result.buildings);
    if (!drawn) break;
    const list = result.buildings
      .map((b, i) => `${b.name}: ` + b.points.map((p) => `${drawn.numbers[i]!.get(p.id)}=${p.id} (${Math.round(p.x)},${Math.round(p.y)})`).join(", "))
      .join("; ");
    const unseenText = unseen.map((l) => `${drawn.numbers[l.building]!.get(l.from)}-${drawn.numbers[l.building]!.get(l.to)}`).join(", ");
    messages.push({ role: "assistant", text: turn.text, toolUses: [] });
    messages.push({ role: "user", image: { format: "png", bytes: drawn.png }, text: ROOF_REVIEW_TEXT(list, unseenText) });
    // The self-check stays on the smart model (Opus), not the Astra tracer.
    turn = await run.check.converse({ tier: "smart", effort: "high", maxTokens, system: ROOF_FACES_SYSTEM, messages });
    bill(run, run.checkId, turn.usage);
    const next = placeCorners(cleanFaces(jsonIn(turn.text), req));
    reviews += 1;
    if (!next.buildings.length && !next.noRoof) break; // a bad reply: keep the last good trace
    const moved = traceShift(result, next);
    modelId = run.checkId || modelId;
    result = next;
    unseen = unseenOf(result);
    // Settled: nothing moved since the last check (told which lines the photo doesn't show).
    if (moved < 2) break;
    // Past the usual rounds, carry on only while some line is still off the photo's edges.
    if (reviews >= req.review && !unseen.length) break;
  }
  if (reviews) timings.selfCheck = secs(tCheck);
  // A missed section (its corners calculated too), then close-ups, then the points on their own.
  const tSections = Date.now();
  if (req.refine && req.format === "png" && result.buildings.length && Date.now() - t0 < budgetMs * 0.85) {
    try {
      const r = await findMissingSections(run, photo, result, req, maxTokens);
      if (r.result) {
        refined.sections = r.added;
        modelId = r.modelId || modelId;
        result = placeCorners(r.result);
      }
    } catch {
      /* keep the self-checked trace */
    }
  }
  if (req.refine) timings.sections = secs(tSections);
  const tChecks = Date.now();
  // The intersection rule, continued: the calculated points checked on close-ups (3) and confirmed on their own (5).
  if (req.refine && req.format === "png" && result.buildings.length) {
    // The close-up check is optional (owner, 11 Nov 2026): only when it's needed —
    // for the points that two crossing measured lines didn't fix, and only those.
    // It runs alongside the points-on-their-own confirmation: both look at the
    // same final, calculated corners and only mark points, never move them, so
    // running them together loses nothing and saves a round trip.
    const closeups = unsure as { b: number; id: string }[] | null;
    const closeupBy = t0 + budgetMs * 0.9;
    const runCloseups = (closeups === null || closeups.length > 0) && Date.now() < closeupBy;
    const runConfirm = Date.now() - t0 < budgetMs * 0.95;
    const [cu, cp] = await Promise.all([
      runCloseups ? checkByCloseups(run.check, photo, result.buildings, { jsonIn, maxSheets: 3, deadline: closeupBy, ...(closeups ? { only: closeups } : {}) }).catch(() => null) : null,
      runConfirm ? confirmPoints(run.check, photo, result.buildings, { jsonIn }).catch(() => null) : null,
    ]);
    if (cu) {
      bill(run, run.checkId, cu.usage);
      refined.closeupFlags = cu.flagged;
    }
    if (cp) {
      bill(run, run.checkId, cp.usage);
      refined.notConfirmed = cp.rejected;
      if (cp.missing) result = { ...result, notes: [result.notes, `Points check: a corner may be missing (${cp.missing}).`].filter(Boolean).join(" ") };
    }
    result = { ...result, faces: result.buildings.flatMap((b) => b.faces) };
    timings.checks = secs(tChecks);
  }
  timings.total = secs(t0);
  kept(run, modelId, result.faces.length);
  return { ...result, usage: run.usage, reviews, refined, timings, traceModel: modelId || undefined, fallbacks: run.fallbacks, costAud: run.costAud };
}

/**
 * Three tracers at once (test only, owner 2 Dec 2026: "can three bots do the
 * tracing simultaneously and quicken the process"). Three independent first
 * traces run side by side, each with its corners calculated (the intersection
 * rule). The trace closest to the other two is kept; each of its points that
 * the other tracers also placed within 100 mm counts as confirmed, and only
 * the disputed points go to the close-up check. A section one tracer found and
 * the kept trace missed is looked for, as usual. No self-check round.
 */
export async function readRoofFacesEnsemble(model: ModelClient, req: RoofFacesRequest, tracers = 3, budgetMs = 360_000, trace?: RoofTraceCall): Promise<RoofFacesResult & { reviews: number; refined?: RefineReport; timings?: ReadingTimings; ensemble?: EnsembleReport; traceModel?: string; fallbacks?: number; costAud?: number }> {
  const t0 = Date.now();
  const secs = (from: number) => Math.round((Date.now() - from) / 100) / 10;
  const run = blankRun(model, trace);
  const { photo, messages, maxTokens } = firstTraceMessages(req);
  const roofOk = (text: string) => {
    const r = cleanFaces(jsonIn(text), req);
    return r.buildings.length > 0 || r.noRoof;
  };
  const turns = await Promise.all(
    Array.from({ length: tracers }, () =>
      tracerConverse(run, { maxTokens, system: ROOF_FACES_SYSTEM, messages }, roofOk).catch(() => null),
    ),
  );
  const timings: ReadingTimings = { trace: secs(t0), total: 0 };
  const mpp = req.metresPerPixel ?? 0;
  const refined: RefineReport = { sections: 0, calculated: 0, marked: 0, closeupFlags: 0, notConfirmed: 0 };
  const corners = (r: Omit<RoofFacesResult, "usage">) => {
    if (req.format !== "png" || !(mpp > 0) || !r.buildings.length) return { r, calculated: 0, marked: 0 };
    const rep = placeIntersections(photo, r.buildings, mpp);
    return { r: { ...r, faces: r.buildings.flatMap((b) => b.faces) }, calculated: rep.placed, marked: rep.marked };
  };
  const read = turns
    .map((t) => {
      if (!t) return null;
      const cleaned = cleanFaces(jsonIn(t.turn.text), req);
      if (!cleaned.buildings.length && !cleaned.noRoof) return null;
      return { cleaned, modelId: t.modelId };
    })
    .filter((r): r is { cleaned: Omit<RoofFacesResult, "usage">; modelId: string } => !!r);
  const ensemble: EnsembleReport = { tracers, usable: read.length, points: 0, agreed: 0, disputed: 0, facesAgree: false };
  if (!read.length) {
    timings.total = secs(t0);
    kept(run, "", 0);
    return { buildings: [], faces: [], noRoof: false, wallsDeg: null, notes: `None of the ${tracers} tracers gave a readable reply.`, usage: run.usage, reviews: 0, timings, ensemble, traceModel: undefined, fallbacks: run.fallbacks, costAud: run.costAud };
  }
  // Most say no roof: no roof.
  const noRoofVotes = read.filter((r) => r.cleaned.noRoof && !r.cleaned.buildings.length).length;
  if (noRoofVotes * 2 > read.length) {
    const r = read.find((x) => x.cleaned.noRoof)!;
    run.keptModel = r.modelId;
    timings.total = secs(t0);
    kept(run, r.modelId, 0);
    return { ...r.cleaned, usage: run.usage, reviews: 0, timings, ensemble: { ...ensemble, facesAgree: true }, traceModel: r.modelId || undefined, fallbacks: run.fallbacks, costAud: run.costAud };
  }
  const traced = read.filter((r) => r.cleaned.buildings.length).map((r) => ({ ...corners(r.cleaned), modelId: r.modelId }));
  // Keep the trace closest to the others.
  const score = (i: number) => traced.reduce((s, o, j) => (j === i ? s : s + traceShift(o.r, traced[i]!.r)), 0);
  let bi = 0;
  for (let i = 1; i < traced.length; i++) if (score(i) < score(bi)) bi = i;
  let result = traced[bi]!.r;
  let keptModel = traced[bi]!.modelId;
  refined.calculated = traced[bi]!.calculated;
  refined.marked = traced[bi]!.marked;
  const others = traced.filter((_, i) => i !== bi).map((o) => o.r.buildings.flatMap((b) => b.points));
  const tol = mpp > 0 ? Math.max(2, 0.1 / mpp) : 3;
  const disputed: { b: number; id: string }[] = [];
  result.buildings.forEach((b, bIdx) =>
    b.points.forEach((p) => {
      ensemble.points += 1;
      const ok = others.length > 0 && others.every((pts) => pts.some((q) => Math.hypot(q.x - p.x, q.y - p.y) <= tol));
      if (ok) ensemble.agreed += 1;
      else disputed.push({ b: bIdx, id: p.id });
    }),
  );
  ensemble.disputed = disputed.length;
  const faceCounts = traced.map((t) => t.r.faces.length);
  ensemble.facesAgree = faceCounts.every((n) => n === faceCounts[0]);
  // Another tracer found more faces than the kept one: look for a missed section.
  const tSections = Date.now();
  if (req.refine && req.format === "png" && Math.max(...faceCounts) > result.faces.length && Date.now() - t0 < budgetMs * 0.8) {
    try {
      const r = await findMissingSections(run, photo, result, req, maxTokens);
      if (r.result) {
        refined.sections = r.added;
        if (r.modelId) keptModel = r.modelId;
        result = corners(r.result).r;
      }
    } catch {
      /* keep the kept trace */
    }
    timings.sections = secs(tSections);
  }
  // Only the disputed points go to the close-ups.
  const tChecks = Date.now();
  const closeupBy = t0 + budgetMs * 0.9;
  if (req.refine && req.format === "png" && disputed.length && Date.now() < closeupBy) {
    const known = new Set(result.buildings.flatMap((b, i) => b.points.map((p) => `${i}|${p.id}`)));
    const only = disputed.filter((d) => known.has(`${d.b}|${d.id}`));
    const cu = only.length ? await checkByCloseups(run.check, photo, result.buildings, { jsonIn, maxSheets: 3, only, deadline: closeupBy }).catch(() => null) : null;
    if (cu) {
      bill(run, run.checkId, cu.usage);
      refined.closeupFlags = cu.flagged;
    }
    timings.checks = secs(tChecks);
  }
  refined.notConfirmed = disputed.length;
  const summary = `${traced.length} tracers: ${ensemble.agreed} of ${ensemble.points} points placed within 100 mm by all; ${ensemble.disputed} checked on close-ups.`;
  result = { ...result, faces: result.buildings.flatMap((b) => b.faces), notes: [result.notes, summary].filter(Boolean).join(" ") };
  timings.total = secs(t0);
  kept(run, keptModel, result.faces.length);
  return { ...result, usage: run.usage, reviews: 0, refined, timings, ensemble, traceModel: keptModel || undefined, fallbacks: run.fallbacks, costAud: run.costAud };
}

export const MISSING_SECTION_TEXT = (list: string) => `This is an enlarged view of the roof with your trace drawn on it (border magenta, lines yellow/orange, points numbered). Check ONE thing: is any part of this roof NOT traced? Look along the whole building for a wing, a lower roof, a porch, garage or entry roof, a step in the ridge, or a hip or valley you haven't drawn (a section with its own hips or ridge needs its own faces, ridge, hips and corners on its own eaves).
If nothing is missing, reply with JSON only: {"missing": false}.
If something is missing, reply with the WHOLE corrected trace in the same JSON format as before, in THIS enlarged image's pixels, plus "missing": true and a short "notes" naming what you added. Keep every line that is right exactly where it is.
Points by number: ${list}`;

/**
 * Whether the trace misses a roof section (owner, 10 Nov 2026: 53 Turffontein
 * Ave's front wing was traced as part of the main roof three times). Opus sees
 * the roof alone, enlarged (the trace's extent plus a third), with its trace
 * drawn, and is asked only that. A new trace is kept when it adds faces and
 * keeps the old border's area; otherwise the old one stays.
 */
export async function findMissingSections(
  run: TraceRun,
  photoPng: Buffer,
  result: Omit<RoofFacesResult, "usage">,
  req: RoofFacesRequest,
  maxTokens: number,
): Promise<{ result: Omit<RoofFacesResult, "usage"> | null; added: number; modelId: string }> {
  const photo = decodePng(photoPng);
  const main = result.buildings.find((b) => b.main) ?? result.buildings[0];
  if (!photo || !main) return { result: null, added: 0, modelId: "" };
  const xs = [...main.outline.map((p) => p[0]), ...main.points.map((p) => p.x)];
  const ys = [...main.outline.map((p) => p[1]), ...main.points.map((p) => p.y)];
  const w = Math.max(...xs) - Math.min(...xs), h = Math.max(...ys) - Math.min(...ys);
  const side = Math.min(Math.min(photo.width, photo.height), Math.round(Math.max(w, h) * 1.35 + 40));
  const cx = (Math.max(...xs) + Math.min(...xs)) / 2, cy = (Math.max(...ys) + Math.min(...ys)) / 2;
  const left = Math.round(Math.min(Math.max(0, cx - side / 2), photo.width - side));
  const top = Math.round(Math.min(Math.max(0, cy - side / 2), photo.height - side));
  const out = Math.min(1100, Math.max(side, Math.round(side * 2.5)));
  const k = side / out;
  const big = encodePng(enlargeRegion(photo, left, top, side, out));
  const bigTrace = mapBuildings([main], (x, y) => [(x - left) / k, (y - top) / k]);
  const drawn = traceOverlay(big, bigTrace);
  if (!drawn) return { result: null, added: 0, modelId: "" };
  const list = bigTrace[0]!.points.map((p) => `${drawn.numbers[0]!.get(p.id)}=${p.id} (${Math.round(p.x)},${Math.round(p.y)})`).join(", ");
  const { turn, modelId } = await tracerConverse(
    run,
    { maxTokens, system: ROOF_FACES_SYSTEM, messages: [{ role: "user", image: { format: "png", bytes: drawn.png }, text: MISSING_SECTION_TEXT(list) }] },
    missedSectionReplyOk,
  );
  const raw = jsonIn(turn.text) as { missing?: boolean } | null;
  if (!raw || raw.missing !== true) return { result: null, added: 0, modelId };
  const next = cleanFaces(raw, { widthPx: out, heightPx: out, metresPerPixel: req.metresPerPixel ? req.metresPerPixel * k : undefined });
  const nb = next.buildings.find((b) => b.main) ?? next.buildings[0];
  if (!nb) return { result: null, added: 0, modelId };
  const [back] = mapBuildings([nb], (x, y) => [left + x * k, top + y * k]);
  const area = (r: [number, number][]) => Math.abs(r.reduce((s2, p, i) => { const q = r[(i + 1) % r.length]!; return s2 + p[0] * q[1] - q[0] * p[1]; }, 0)) / 2;
  const added = back!.faces.length - main.faces.length;
  // Kept only when it adds faces and keeps (about) the old border's area.
  if (added < 1 || (main.outline.length >= 3 && area(back!.outline) < area(main.outline) * 0.9)) return { result: null, added: 0, modelId };
  const buildings = result.buildings.map((b) => (b === main ? { ...back!, main: true } : b));
  return { result: { ...result, buildings, faces: buildings.flatMap((b) => b.faces), notes: [result.notes, (raw as { notes?: string }).notes].filter(Boolean).join(" ") }, added, modelId };
}
