import { describe, expect, it } from "vitest";
import { encodePng } from "../src/roof/overlay.js";
import { checkByCloseups, movePoints } from "../src/roof/refine.js";
import { jsonIn, readRoofFaces, type RoofBuilding } from "../src/roof/faces.js";
import { FakeModel, type ModelClient } from "../src/ai/model.js";

// Light roof left of x=60, dark right of it; a level edge at y=50 too.
function photo() {
  const W = 120, H = 100;
  const data = new Uint8Array(W * H * 4);
  for (let y = 0; y < H; y++)
    for (let x = 0; x < W; x++) {
      const v = x < 60 ? (y < 50 ? 210 : 170) : 60;
      data.set([v, v, v, 255], (y * W + x) * 4);
    }
  return encodePng({ width: W, height: H, data });
}

const building = (): RoofBuilding => ({
  name: "Main roof",
  main: true,
  flat: false,
  outline: [[10, 10], [56, 10], [56, 90], [10, 90]],
  points: [{ id: "A", x: 56, y: 10 }, { id: "B", x: 56, y: 90 }, { id: "C", x: 10, y: 50 }],
  lines: [{ from: "A", to: "B", kind: "edge", seen: "clear" }],
  faces: [{ name: "f", bearingDeg: null, ring: [[10, 10], [56, 10], [56, 90], [10, 90]] }],
  obstructions: [],
});

describe("close-up sheets", () => {
  const png = () => {
    const w = 80, h = 40;
    return encodePng({ width: w, height: h, data: new Uint8Array(w * h * 4).fill(255) });
  };
  const building = (n: number): RoofBuilding => ({
    name: "House",
    main: true,
    flat: false,
    outline: [[0, 0], [70, 0], [70, 30], [0, 30]],
    points: Array.from({ length: n }, (_, i) => ({ id: `p${i}`, x: 8 + (i % 10) * 5, y: 8 + Math.floor(i / 10) * 8 })),
    lines: Array.from({ length: n }, (_, i) => ({ from: `p${i}`, to: `p${i}`, kind: "edge", seen: "clear" as const })),
    faces: [],
    obstructions: [],
  });
  /** Replies in call order. Sheets overlap: `maxActive` is how many ran at once. */
  function scripted(replies: (string | Error)[]) {
    let next = 0;
    let active = 0;
    const state = { calls: 0, maxActive: 0 };
    const model: ModelClient & typeof state = {
      ...state,
      async converse() {
        const mine = next++;
        model.calls += 1;
        active += 1;
        model.maxActive = Math.max(model.maxActive, active);
        await new Promise((r) => setTimeout(r, 20));
        active -= 1;
        const reply = replies[mine];
        if (reply instanceof Error) throw reply;
        return { text: reply ?? "", toolUses: [], stopReason: "end_turn", usage: { inputTokens: 10, outputTokens: 5 } };
      },
    };
    return model;
  }

  it("asks every sheet at once and applies the flags in sheet order", async () => {
    const b = [building(20)];
    const model = scripted([
      JSON.stringify({ points: [{ tile: 2, on: false }] }),
      JSON.stringify({ points: [{ tile: 1, on: false }] }),
    ]);
    const r = await checkByCloseups(model, png(), b, { jsonIn });
    expect(model.maxActive).toBe(2);
    expect(model.calls).toBe(2);
    expect(r.flagged).toBe(2);
    expect(r.usage).toEqual({ inputTokens: 20, outputTokens: 10 });
    // Sheet 1 tile 2 is point 1; sheet 2 tile 1 is point 16. The rest stay clear.
    expect(b[0]!.lines.map((l) => l.seen).filter((s) => s === "faint")).toHaveLength(2);
    expect(b[0]!.lines[1]!.seen).toBe("faint");
    expect(b[0]!.lines[16]!.seen).toBe("faint");
    expect(b[0]!.lines[0]!.seen).toBe("clear");
  });

  it("keeps the sheets that answered when one fails", async () => {
    const b = [building(20)];
    const model = scripted([new Error("ThrottlingException"), JSON.stringify({ points: [{ tile: 1, on: false }] })]);
    const r = await checkByCloseups(model, png(), b, { jsonIn });
    expect(r.flagged).toBe(1);
    expect(r.usage).toEqual({ inputTokens: 10, outputTokens: 5 });
    expect(b[0]!.lines[16]!.seen).toBe("faint");
    expect(b[0]!.lines[0]!.seen).toBe("clear");
  });

  it("starts nothing once the reading's close-up time has passed", async () => {
    const model = scripted([]);
    const r = await checkByCloseups(model, png(), [building(4)], { jsonIn, deadline: Date.now() - 1 });
    expect(model.calls).toBe(0);
    expect(r).toEqual({ flagged: 0, usage: { inputTokens: 0, outputTokens: 0 } });
  });
});

describe("moving points", () => {
  it("moves each point with its face corners and outline", () => {
    const b = [building()];
    movePoints(b, new Map([["0|A", [60, 10] as [number, number]], ["0|C", [8, 51] as [number, number]]]));
    expect(b[0]!.points[0]).toMatchObject({ x: 60, y: 10 });
    expect(b[0]!.points[2]).toMatchObject({ x: 8, y: 51 });
    expect(b[0]!.faces[0]!.ring[1]).toEqual([60, 10]);
  });
});



describe("missing sections", () => {
  const plain = () => {
    const w = 200, h = 200, data = new Uint8Array(w * h * 4);
    for (let i = 0; i < w * h; i++) data.set([200, 200, 200, 255], i * 4);
    return encodePng({ width: w, height: h, data });
  };
  const one = JSON.stringify({ buildings: [{ name: "House", main: true, outline: [[40, 40], [160, 40], [160, 160], [40, 160]], points: [{ id: "A", x: 40, y: 40 }, { id: "B", x: 160, y: 40 }, { id: "C", x: 160, y: 160 }, { id: "D", x: 40, y: 160 }], lines: [], faces: [{ name: "All", facing: "N", points: ["A", "B", "C", "D"] }] }] });

  it("adds a section Opus finds on the enlarged view, in the photo's pixels", async () => {
    // The enlarged view: the house's extent ×1.35 + 40 px → 202 → whole 200 px photo, enlarged to 500 (k = 0.4).
    const two = JSON.stringify({
      missing: true,
      notes: "front wing",
      buildings: [{ name: "House", main: true, outline: [[0, 0], [500, 0], [500, 500], [0, 500]],
        points: [{ id: "A", x: 0, y: 0 }, { id: "B", x: 500, y: 0 }, { id: "C", x: 500, y: 500 }, { id: "D", x: 0, y: 500 }, { id: "M", x: 250, y: 0 }, { id: "N", x: 250, y: 500 }],
        lines: [{ from: "M", to: "N", kind: "ridge", seen: "clear" }],
        faces: [{ name: "W", facing: "W", points: ["A", "M", "N", "D"] }, { name: "E", facing: "E", points: ["M", "B", "C", "N"] }] }],
    });
    const model = new FakeModel([{ text: one }, { text: two }, { text: JSON.stringify({ points: [] }) }]);
    const r = await readRoofFaces(model, { imageBase64: plain().toString("base64"), format: "png", widthPx: 200, heightPx: 200, scope: "house", review: 0, refine: true });
    expect(r.refined?.sections).toBe(1);
    expect(r.buildings[0]!.faces).toHaveLength(2);
    const m = r.buildings[0]!.points.find((p) => p.id === "M")!;
    expect(m.x).toBeCloseTo(100, 0);
  });

  it("keeps the trace when nothing is missing", async () => {
    const model = new FakeModel([{ text: one }, { text: JSON.stringify({ missing: false }) }, { text: JSON.stringify({ points: [] }) }]);
    const r = await readRoofFaces(model, { imageBase64: plain().toString("base64"), format: "png", widthPx: 200, heightPx: 200, scope: "house", review: 0, refine: true });
    expect(r.refined?.sections).toBe(0);
    expect(r.buildings[0]!.faces).toHaveLength(1);
  });
});
