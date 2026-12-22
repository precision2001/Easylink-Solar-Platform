"use client";

import { useCallback, useEffect, useMemo, useRef, useState, type CSSProperties, type PointerEvent as ReactPointerEvent } from "react";
import { createPortal } from "react-dom";
import { ProjectCard, type ProjectCardView } from "./ProjectCard";
import { PIPELINE_PROJECT_LABEL, PIPELINE_PROJECT_TYPES } from "@/lib/admin/pipeline-card";
import s from "./stage-rail.module.css";

/**
 * Stage rail (design: "Pipeline stage rail, vertical", 23 Dec 2026).
 * - One band per stage, top to bottom. On load every stage is folded into a
 *   fanned stack of cards, all the same size.
 * - Clicking a stage opens it: its cards slide out, grouped by year, month,
 *   week or date added, with sort and filters kept per stage.
 * - A search box narrows every stage at once.
 * - Where the board allows moves: tick cards (or just drag one) and drag. The
 *   stages line up as buckets along the bottom of the screen; dropping on one
 *   moves the cards to that stage.
 * - Phone: the stage name sits above its cards, controls in two columns,
 *   buckets in two rows of four. Touch drags start from a ticked card.
 */

export type RailItem = {
  id: string;
  view: ProjectCardView;
  /** The date the card is grouped by (when the lead came in). */
  date: Date | null;
  ownerKey: string | null;
  ownerName: string | null;
  /** Value used by "Value, high to low". */
  value: number;
  /** Lower-case text the search box matches. */
  search: string;
};

export type RailLane = {
  key: string;
  n: number;
  label: string;
  /** Every open deal in the stage, including any not loaded. */
  count: number;
  valueText: string | null;
  accent: string;
  items: RailItem[];
  onMore?: () => void;
};

type Group = "year" | "month" | "week" | "date";
type Sort = "new" | "old" | "value" | "name" | "late";
type Cfg = { group: Group; sort: Sort; type: string; status: string; owner: string };
const DEFAULT_CFG: Cfg = { group: "month", sort: "new", type: "", status: "", owner: "" };

const CW = 208;
const CH = 300;
const G = 16;
const GH = 40;
const TONE_RANK = { late: 0, soon: 1, ok: 2 } as const;
const toneOf = (it: RailItem) => it.view.status?.tone ?? "ok";
const pad = (n: number) => String(n).padStart(2, "0");
const TZ = "Australia/Sydney";

function groupOf(it: RailItem, g: Group): [string, string] {
  const d = it.date;
  if (!d || Number.isNaN(d.getTime())) return ["0000", "No date"];
  const day = new Date(d.toLocaleString("en-US", { timeZone: TZ }));
  if (g === "year") return [String(day.getFullYear()), String(day.getFullYear())];
  if (g === "month") return [`${day.getFullYear()}-${pad(day.getMonth() + 1)}`, day.toLocaleDateString("en-AU", { month: "long", year: "numeric" })];
  if (g === "week") {
    const m = new Date(day);
    m.setDate(day.getDate() - ((day.getDay() + 6) % 7));
    return [`${m.getFullYear()}-${pad(m.getMonth() + 1)}-${pad(m.getDate())}`, `Week of ${m.toLocaleDateString("en-AU", { weekday: "short", day: "numeric", month: "short", year: "numeric" })}`];
  }
  return [`${day.getFullYear()}-${pad(day.getMonth() + 1)}-${pad(day.getDate())}`, day.toLocaleDateString("en-AU", { weekday: "short", day: "numeric", month: "short", year: "numeric" })];
}

const time = (it: RailItem) => (it.date ? it.date.getTime() : 0);
const SORTS: Record<Sort, (a: RailItem, b: RailItem) => number> = {
  new: (a, b) => time(b) - time(a),
  old: (a, b) => time(a) - time(b),
  value: (a, b) => b.value - a.value || time(b) - time(a),
  name: (a, b) => a.view.customerName.localeCompare(b.view.customerName),
  late: (a, b) => TONE_RANK[toneOf(a)] - TONE_RANK[toneOf(b)] || time(b) - time(a),
};

const money = (v: number) => (v >= 1e6 ? `$${(v / 1e6).toFixed(1)}m` : v >= 1000 ? `$${Math.round(v / 1000)}k` : `$${Math.round(v)}`);

type Placed = { it: RailItem; lane: RailLane; x: number; y: number; sc: number; op: number; z: number; delay: number; live: boolean };
type Head = { key: string; x: number; y: number; w: number; label: string; info: string; slideKey: string; per: number; off: number; total: number };
type Empty = { x: number; y: number; w: number; text: string };
type Band = { lane: RailLane; y: number; h: number; open: boolean; hits: RailItem[]; shown: number; late: number; value: number };

export function StageRail({
  lanes,
  onMove,
}: {
  lanes: RailLane[];
  /** When given, cards can be ticked and dragged into another stage. */
  onMove?: (ids: string[], toKey: string) => void;
}) {
  const wrapRef = useRef<HTMLDivElement>(null);
  const [vw, setVw] = useState(1200);
  const [open, setOpen] = useState<string | null>(null);
  const [q, setQ] = useState("");
  const [cfgs, setCfgs] = useState<Record<string, Cfg>>({});
  const [page, setPage] = useState(0);
  const [slide, setSlide] = useState<Record<string, number>>({});
  const [hover, setHover] = useState<string | null>(null);
  const [sel, setSel] = useState<ReadonlySet<string>>(new Set());
  const [lifted, setLifted] = useState<ReadonlySet<string>>(new Set());
  const [stagger, setStagger] = useState(false);
  const [toast, setToast] = useState<string | null>(null);

  useEffect(() => {
    const el = wrapRef.current;
    if (!el) return;
    const ro = new ResizeObserver(([e]) => setVw(Math.round(e.contentRect.width)));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const cfgOf = useCallback((key: string) => cfgs[key] ?? DEFAULT_CFG, [cfgs]);
  const setCfg = (key: string, patch: Partial<Cfg>) => {
    setCfgs((c) => ({ ...c, [key]: { ...(c[key] ?? DEFAULT_CFG), ...patch } }));
    setPage(0);
    setStagger(true);
  };
  const openLane = (key: string | null) => {
    setOpen(key);
    setPage(0);
    setSel(new Set());
    setStagger(true);
  };
  useEffect(() => {
    if (!stagger) return;
    const t = window.setTimeout(() => setStagger(false), 700);
    return () => window.clearTimeout(t);
  }, [stagger]);
  useEffect(() => {
    if (!toast) return;
    const t = window.setTimeout(() => setToast(null), 2600);
    return () => window.clearTimeout(t);
  }, [toast]);

  const query = q.trim().toLowerCase();
  const narrow = vw < 640;
  const owners = useMemo(() => {
    const m = new Map<string, string>();
    lanes.forEach((l) => l.items.forEach((it) => it.ownerKey && m.set(it.ownerKey, it.ownerName ?? it.ownerKey)));
    return [...m].sort((a, b) => a[1].localeCompare(b[1]));
  }, [lanes]);

  /* ---------- layout ---------- */
  const L = useMemo(() => {
    const HW = narrow ? vw : 220;
    const X0 = narrow ? 12 : HW + 20;
    const HT = narrow ? 76 : 0;
    const PAD = 14;
    const ds = (narrow ? 144 : 200) / CH;
    const step = narrow ? 44 : 92;
    const BH = HT + 2 * PAD + Math.round(CH * ds);
    const W = Math.max(CW, vw - X0 - 12);
    const per = Math.max(1, Math.floor((W + G) / (CW + G)));
    const GPP = narrow ? 2 : 3;
    const matchQ = (it: RailItem) => !query || it.search.includes(query);
    const placed: Placed[] = [];
    const heads: Head[] = [];
    const bands: Band[] = [];
    let pages = 1;
    let groupCount = 0;
    let emptyAt = null as Empty | null;
    let y = 0;
    let toolsY = 0;
    lanes.forEach((lane) => {
      const isOpen = lane.key === open;
      const c = cfgOf(lane.key);
      const hits = lane.items.filter(matchQ);
      let h = BH;
      let shownCount = hits.length;
      if (isOpen) {
        const ok = (it: RailItem) => (!c.type || it.view.type === c.type) && (!c.status || toneOf(it) === c.status) && (!c.owner || it.ownerKey === c.owner);
        const shown = hits.filter(ok).sort(SORTS[c.sort]);
        shownCount = shown.length;
        const byKey = new Map<string, { k: string; label: string; items: RailItem[] }>();
        shown.forEach((it) => {
          const [k, label] = groupOf(it, c.group);
          if (!byKey.has(k)) byKey.set(k, { k, label, items: [] });
          byKey.get(k)!.items.push(it);
        });
        const groups = [...byKey.values()].sort((a, b) => (c.sort === "old" ? a.k.localeCompare(b.k) : b.k.localeCompare(a.k)));
        groupCount = groups.length;
        pages = Math.max(1, Math.ceil(groups.length / GPP));
        const pg = Math.min(page, pages - 1);
        const TT = narrow ? (c.type || c.status || c.owner ? 336 : 296) : 0;
        toolsY = y;
        let gy = y + HT + TT + PAD;
        groups.slice(pg * GPP, pg * GPP + GPP).forEach((g, gi) => {
          const slideKey = `${lane.key}|${c.group}|${c.sort}|${g.k}`;
          const maxOff = Math.max(0, Math.floor((g.items.length - 1) / per) * per);
          const off = Math.min(slide[slideKey] ?? 0, maxOff);
          const val = g.items.reduce((t, it) => t + it.value, 0);
          heads.push({
            key: slideKey,
            x: X0,
            y: gy,
            w: W,
            label: g.label,
            info: `${g.items.length} card${g.items.length === 1 ? "" : "s"}${val ? ` · ${money(val)}` : ""}${g.items.length > per ? ` · showing ${off + 1}–${Math.min(off + per, g.items.length)}` : ""}`,
            slideKey,
            per,
            off,
            total: g.items.length,
          });
          g.items.forEach((it, i) => {
            const k = i - off;
            const on = k >= 0 && k < per;
            const x = X0 + (on ? k : k < 0 ? 0 : per - 1) * (CW + G) + (on ? 0 : k < 0 ? -50 : 50);
            placed.push({ it, lane, x, y: gy + GH, sc: 1, op: on ? 1 : 0, z: 200 - k, delay: Math.min(Math.max(k, 0), 10) * 30 + gi * 60, live: on });
          });
          gy += GH + CH + G + 8;
        });
        if (!groups.length) {
          emptyAt = { x: X0, y: gy, w: W, text: hits.length ? "No cards match these filters." : query ? "No cards match your search in this stage." : "No open deals in this stage." };
          gy += GH + 20;
        }
        h = Math.max(gy - y + PAD, narrow ? 0 : 560);
      } else {
        const room = Math.min(7, Math.max(1, Math.floor((W - CW * ds) / step)));
        const fit = (W - CW * ds) / Math.max(1, Math.min(hits.length - 1, room));
        const use = Math.min(step * (hover === lane.key ? 2.2 : 1), fit);
        hits
          .slice()
          .sort(SORTS.new)
          .forEach((it, i) => {
            const k = Math.min(i, room);
            placed.push({ it, lane, x: X0 + k * use, y: y + HT + PAD + (k % 2) * 2, sc: ds, op: i > room ? 0 : 1, z: 100 - i, delay: Math.min(i, 8) * 18, live: false });
          });
      }
      bands.push({
        lane,
        y,
        h,
        open: isOpen,
        hits,
        shown: shownCount,
        late: hits.filter((it) => toneOf(it) === "late").length,
        value: hits.reduce((t, it) => t + it.value, 0),
      });
      y += h + 8;
    });
    return { bands, placed, heads, height: Math.max(0, y - 8), HW, X0, HT, pages, groupCount, emptyAt, toolsY, per, ds };
  }, [lanes, open, cfgOf, query, page, slide, hover, vw, narrow]);

  const pageNow = Math.min(page, L.pages - 1);
  const found = useMemo(() => (query ? lanes.reduce((t, l) => t + l.items.filter((it) => it.search.includes(query)).length, 0) : 0), [lanes, query]);
  const total = lanes.reduce((t, l) => t + l.items.length, 0);

  // Bring an opened stage into view.
  const openY = L.bands.find((b) => b.open)?.y ?? null;
  useEffect(() => {
    if (openY == null || !stagger) return;
    const t = window.setTimeout(() => {
      const top = (wrapRef.current?.getBoundingClientRect().top ?? 0) + window.scrollY + openY - 80;
      if (Math.abs(window.scrollY - top) > 40) window.scrollTo({ top: Math.max(0, top), behavior: "smooth" });
    }, 120);
    return () => window.clearTimeout(t);
  }, [openY, stagger]);

  const toggleSel = (id: string) =>
    setSel((cur) => {
      const next = new Set(cur);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });

  /* ---------- drag into buckets (imperative, for smooth motion) ---------- */
  const dragRef = useRef<{ startBuckets: (ids: string[], fromKey: string | null, x: number | null, y: number | null, auto?: string) => void } | null>(null);
  const bandEls = useRef(new Map<string, HTMLElement>());
  const cardEls = useRef(new Map<string, HTMLElement>());
  const press = useRef<{ id: string; laneKey: string; x: number; y: number; moved: boolean } | null>(null);
  const justDragged = useRef(false);
  const latest = useRef({ lanes, sel, onMove });
  useEffect(() => {
    latest.current = { lanes, sel, onMove };
  });

  useEffect(() => {
    if (!onMove) return;
    const RM = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const dur = (ms: number) => (RM ? 1 : ms);
    let ov: HTMLDivElement | null = null;
    let buckets: { el: HTMLElement; x: number; y: number; w: number; h: number; key: string; n: number }[] = [];
    let ghosts: { el: HTMLElement; x: number; y: number; i: number }[] = [];
    let gx = 0;
    let gy = 0;
    let tx = 0;
    let ty = 0;
    let vx = 0;
    let hot = -1;
    let raf = 0;
    let ids: string[] = [];
    let from: string | null = null;
    let active = false;

    const slots = () => {
      const W = window.innerWidth;
      const small = W < 760;
      const n = small ? 4 : 8;
      const gap = small ? 8 : 12;
      const bw = Math.min(160, (W - 32 - (n - 1) * gap) / n);
      const bh = small ? 112 : 150;
      const rows = small ? 2 : 1;
      const top0 = window.innerHeight - rows * (bh + gap) - 18;
      const left0 = (W - (n * bw + (n - 1) * gap)) / 2;
      return latest.current.lanes.map((_, i) => ({ x: left0 + (i % n) * (bw + gap), y: top0 + Math.floor(i / n) * (bh + gap), w: bw, h: bh }));
    };
    const fromRect = (key: string) => {
      const r = bandEls.current.get(key)?.getBoundingClientRect();
      if (!r) return null;
      return { left: r.left, top: Math.min(Math.max(r.top, -80), window.innerHeight - 40), width: r.width, height: Math.min(r.height, 260) };
    };

    const startBuckets = (pick: string[], fromKey: string | null, x: number | null, y: number | null, auto?: string) => {
      if (active) return;
      active = true;
      ids = pick;
      from = fromKey;
      ov = document.createElement("div");
      ov.className = s.dnd;
      document.body.appendChild(ov);
      document.body.classList.add(s.grabbing);
      requestAnimationFrame(() => ov?.classList.add(s.dndOn));
      const sl = slots();
      buckets = latest.current.lanes.map((lane, i) => {
        const b = document.createElement("div");
        b.className = s.bucket;
        b.style.setProperty("--a", lane.accent);
        const n = lane.count;
        b.innerHTML = `<span class="${s.liq}"></span><span class="${s.mouth}"></span><span class="${s.bn}">${lane.n}</span><span class="${s.bl}"></span><span class="${s.bc}">${n}</span>`;
        (b.querySelector(`.${s.bl}`) as HTMLElement).textContent = lane.label;
        Object.assign(b.style, { left: `${sl[i].x}px`, top: `${sl[i].y}px`, width: `${sl[i].w}px`, height: `${sl[i].h}px` });
        ov!.appendChild(b);
        const r = fromRect(lane.key);
        if (r)
          b.animate(
            [
              { transform: `translate(${r.left - sl[i].x}px,${r.top - sl[i].y}px) scale(${r.width / sl[i].w},${r.height / sl[i].h})`, opacity: 0.2 },
              { transform: "none", opacity: 1 },
            ],
            { duration: dur(620), delay: RM ? 0 : i * 45, easing: "cubic-bezier(.2,1.35,.35,1)", fill: "backwards" },
          );
        return { el: b, ...sl[i], key: lane.key, n };
      });
      if (x != null && y != null) {
        ghosts = ids.slice(0, 4).map((id, i) => {
          const src = cardEls.current.get(id);
          const g = (src?.cloneNode(true) as HTMLElement) ?? document.createElement("div");
          g.className = `${s.ghost}`;
          g.removeAttribute("style");
          g.style.zIndex = String(5000 - i);
          ov!.appendChild(g);
          const r = src?.getBoundingClientRect();
          return { el: g, x: r ? r.left : x, y: r ? r.top : y, i };
        });
        if (ghosts[0]) {
          const badge = document.createElement("span");
          badge.className = s.gbadge;
          badge.textContent = String(ids.length);
          ghosts[0].el.appendChild(badge);
        }
        gx = tx = x;
        gy = ty = y;
        raf = requestAnimationFrame(tick);
      }
      setLifted(new Set(ids));
      if (auto) window.setTimeout(() => drop(auto), dur(700));
    };

    const tick = () => {
      let ax = tx;
      let ay = ty;
      if (hot >= 0) {
        const b = buckets[hot];
        ax = tx + (b.x + b.w / 2 - tx) * 0.35;
        ay = ty + (b.y + 10 - ty) * 0.35;
      }
      const nx = gx + (ax - gx) * 0.22;
      const ny = gy + (ay - gy) * 0.22;
      vx = vx * 0.8 + (nx - gx) * 0.2;
      gx = nx;
      gy = ny;
      const tilt = Math.max(-22, Math.min(22, vx * 1.6));
      const sc = hot >= 0 ? 0.52 : 0.7;
      ghosts.forEach((g) => {
        g.x += (gx - 70 + g.i * 9 - g.x) * (0.5 - g.i * 0.06);
        g.y += (gy - 60 + g.i * 7 - g.y) * (0.5 - g.i * 0.06);
        g.el.style.transform = `translate(${g.x}px,${g.y}px) rotate(${tilt * (1 - g.i * 0.25) + g.i * 3}deg) scale(${sc})`;
      });
      raf = requestAnimationFrame(tick);
    };

    const hit = (x: number, y: number) => buckets.findIndex((b) => x >= b.x - 14 && x <= b.x + b.w + 14 && y >= b.y - 60 && y <= b.y + b.h + 14);
    const setHot = (i: number) => {
      if (i === hot) return;
      hot = i;
      buckets.forEach((b, j) => {
        b.el.classList.toggle(s.hot, j === i);
        const lean = i < 0 || j === i ? 0 : (j < i ? -1 : 1) * Math.max(0, 3 - Math.abs(j - i)) * 3;
        b.el.style.setProperty("--lean", `${lean}deg`);
      });
    };

    const burst = (b: (typeof buckets)[number], color: string) => {
      if (!ov) return;
      const cx = b.x + b.w / 2;
      const cy = b.y + 14;
      const ring = document.createElement("span");
      ring.className = s.ring;
      Object.assign(ring.style, { left: `${cx}px`, top: `${cy}px`, borderColor: color });
      ov.appendChild(ring);
      ring.animate([{ transform: "translate(-50%,-50%) scale(.2)", opacity: 1 }, { transform: "translate(-50%,-50%) scale(3.2)", opacity: 0 }], { duration: dur(700), easing: "cubic-bezier(.1,.8,.3,1)" }).onfinish = () => ring.remove();
      for (let i = 0; i < 26; i++) {
        const p = document.createElement("span");
        p.className = s.spark;
        Object.assign(p.style, { left: `${cx}px`, top: `${cy}px`, background: i % 3 ? color : "#ffd23f" });
        ov.appendChild(p);
        const a = -Math.PI * (0.1 + 0.8 * Math.random());
        const v = 60 + Math.random() * 120;
        const dx = Math.cos(a) * v;
        const dy = Math.sin(a) * v;
        p.animate(
          [
            { transform: "translate(-50%,-50%)", opacity: 1 },
            { transform: `translate(calc(-50% + ${dx}px),calc(-50% + ${dy}px))`, opacity: 1, offset: 0.55 },
            { transform: `translate(calc(-50% + ${dx * 1.3}px),calc(-50% + ${dy + 90}px)) scale(.3)`, opacity: 0 },
          ],
          { duration: dur(900 + Math.random() * 300), easing: "cubic-bezier(.2,.7,.4,1)" },
        ).onfinish = () => p.remove();
      }
    };

    const drop = (key: string) => {
      cancelAnimationFrame(raf);
      const t = buckets.findIndex((b) => b.key === key);
      if (t < 0) return finish();
      const b = buckets[t];
      const lane = latest.current.lanes[t];
      const moving = ids.filter((id) => !lane.items.some((it) => it.id === id));
      setHot(t);
      const mx = b.x + b.w / 2 - 104;
      const my = b.y - 150;
      ghosts.forEach((g, i) => {
        const spin = (i % 2 ? -1 : 1) * (380 + i * 60);
        g.el.animate(
          [
            { transform: g.el.style.transform },
            { transform: `translate(${(g.x + mx) / 2 + (i - 1) * 40}px,${Math.min(g.y, my) - 120}px) rotate(${spin / 3}deg) scale(.6)`, offset: 0.45 },
            { transform: `translate(${mx}px,${my + 20}px) rotate(${spin * 0.8}deg) scale(.35)`, offset: 0.8 },
            { transform: `translate(${mx}px,${my + 150}px) rotate(${spin}deg) scale(.05)`, opacity: 0 },
          ],
          { duration: dur(720 + i * 110), easing: "cubic-bezier(.45,0,.2,1)", fill: "forwards" },
        );
      });
      const land = dur(ghosts.length ? 640 + (ghosts.length - 1) * 110 : 200);
      window.setTimeout(() => {
        b.el.animate([{ transform: "scale(1,1)" }, { transform: "scale(1.18,.78)" }, { transform: "scale(.92,1.12)" }, { transform: "scale(1.04,.97)" }, { transform: "scale(1,1)" }], { duration: dur(620), easing: "ease-out" });
        burst(b, lane.accent);
        const bc = b.el.querySelector(`.${s.bc}`) as HTMLElement;
        const n0 = b.n;
        const n1 = b.n + moving.length;
        const t0 = performance.now();
        const roll = (now: number) => {
          const k = Math.min(1, (now - t0) / dur(600));
          bc.textContent = String(Math.round(n0 + (n1 - n0) * k));
          if (k < 1) requestAnimationFrame(roll);
        };
        requestAnimationFrame(roll);
        (b.el.querySelector(`.${s.liq}`) as HTMLElement).animate([{ transform: "translateY(0)" }, { transform: "translateY(-28%)" }, { transform: "translateY(-12%)" }], { duration: dur(900), easing: "ease-out", fill: "forwards" });
        const fb = buckets.find((x) => x.key === from);
        if (fb) (fb.el.querySelector(`.${s.bc}`) as HTMLElement).textContent = String(Math.max(0, fb.n - moving.length));
      }, land);
      window.setTimeout(() => {
        if (moving.length) {
          latest.current.onMove?.(moving, key);
          setToast(`${moving.length} card${moving.length === 1 ? "" : "s"} moved to ${lane.label}`);
        }
        setSel(new Set());
        finish();
      }, land + dur(700));
    };

    const cancel = () => {
      cancelAnimationFrame(raf);
      ghosts.forEach((g) => {
        const r = cardEls.current.get(ids[g.i])?.getBoundingClientRect();
        g.el.animate([{ transform: g.el.style.transform }, { transform: `translate(${r?.left ?? g.x}px,${r?.top ?? g.y}px) rotate(0) scale(1)`, opacity: 0 }], { duration: dur(420), easing: "cubic-bezier(.2,.8,.2,1)", fill: "forwards" });
      });
      window.setTimeout(finish, dur(380));
    };

    const finish = () => {
      setLifted(new Set());
      const sl = buckets;
      requestAnimationFrame(() => {
        sl.forEach((b, i) => {
          const r = fromRect(b.key);
          if (r)
            b.el.animate(
              [{ transform: "none", opacity: 1 }, { transform: `translate(${r.left - b.x}px,${r.top - b.y}px) scale(${r.width / b.w},${r.height / b.h})`, opacity: 0 }],
              { duration: dur(520), delay: RM ? 0 : (sl.length - 1 - i) * 35, easing: "cubic-bezier(.6,0,.3,1)", fill: "forwards" },
            );
        });
        ov?.classList.remove(s.dndOn);
      });
      const gone = ov;
      window.setTimeout(() => {
        gone?.remove();
        document.body.classList.remove(s.grabbing);
      }, dur(820));
      ov = null;
      buckets = [];
      ghosts = [];
      hot = -1;
      active = false;
    };

    const move = (e: PointerEvent) => {
      const p = press.current;
      if (!p) return;
      if (!p.moved && Math.hypot(e.clientX - p.x, e.clientY - p.y) > 7) {
        p.moved = true;
        justDragged.current = true;
        const cur = latest.current.sel;
        const pick = [p.id, ...[...cur].filter((i) => i !== p.id)];
        setSel(new Set(pick));
        startBuckets(pick, p.laneKey, e.clientX, e.clientY);
      }
      if (p.moved) {
        e.preventDefault();
        tx = e.clientX;
        ty = e.clientY;
        setHot(hit(tx, ty));
      }
    };
    const up = (e: PointerEvent) => {
      const p = press.current;
      press.current = null;
      if (!p || !p.moved) return;
      const i = hit(e.clientX, e.clientY);
      if (i >= 0 && buckets[i].key !== from) drop(buckets[i].key);
      else cancel();
      window.setTimeout(() => {
        justDragged.current = false;
      }, 50);
    };
    const pcancel = () => {
      if (press.current?.moved) cancel();
      press.current = null;
    };
    const key = (e: KeyboardEvent) => {
      if (e.key === "Escape" && active && ghosts.length) cancel();
    };
    window.addEventListener("pointermove", move, { passive: false });
    window.addEventListener("pointerup", up);
    window.addEventListener("pointercancel", pcancel);
    window.addEventListener("keydown", key);
    dragRef.current = { startBuckets };
    return () => {
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerup", up);
      window.removeEventListener("pointercancel", pcancel);
      window.removeEventListener("keydown", key);
      cancelAnimationFrame(raf);
      ov?.remove();
      document.body.classList.remove(s.grabbing);
      dragRef.current = null;
    };
  }, [onMove]);

  const onCardDown = (e: ReactPointerEvent, p: Placed) => {
    if (!onMove || !p.live || e.button > 0) return;
    if ((e.target as HTMLElement).closest(`.${s.tick}`)) return;
    // Touch scrolls the page unless the card is ticked first.
    if (e.pointerType === "touch" && !sel.has(p.it.id)) return;
    press.current = { id: p.it.id, laneKey: p.lane.key, x: e.clientX, y: e.clientY, moved: false };
  };

  useEffect(() => {
    const esc = (e: KeyboardEvent) => {
      if (e.key !== "Escape" || (e.target as HTMLElement)?.closest?.("input,select,textarea")) return;
      if (sel.size) setSel(new Set());
      else if (open) openLane(null);
    };
    window.addEventListener("keydown", esc);
    return () => window.removeEventListener("keydown", esc);
  });

  const openBand = L.bands.find((b) => b.open);
  const c = open ? cfgOf(open) : DEFAULT_CFG;
  const filtered = Boolean(c.type || c.status || c.owner);

  return (
    <div className={s.rail} ref={wrapRef}>
      <div className={s.search}>
        <input
          type="search"
          value={q}
          onChange={(e) => {
            setQ(e.target.value);
            setPage(0);
          }}
          onKeyDown={(e) => {
            if (e.key === "Enter") {
              const first = lanes.find((l) => l.items.some((it) => it.search.includes(q.trim().toLowerCase())));
              if (first) openLane(first.key);
            }
            if (e.key === "Escape") setQ("");
          }}
          placeholder="Search customer, suburb, type or owner"
          aria-label="Search cards in every stage"
          autoComplete="off"
        />
        <span aria-live="polite">{query ? `${found} card${found === 1 ? "" : "s"} found` : `${total} cards`}</span>
      </div>

      <div className={s.board} style={{ height: L.height, "--hw": `${L.HW - 24}px` } as CSSProperties}>
        <span className={s.line} aria-hidden="true" />
        {L.bands.map((b) => {
          const more = b.lane.count - b.lane.items.length;
          return (
            <section
              key={b.lane.key}
              ref={(el) => {
                if (el) bandEls.current.set(b.lane.key, el);
              }}
              className={`${s.band} ${b.open ? s.bandOpen : ""} ${query && !b.hits.length ? s.bandNoHit : ""}`}
              style={{ transform: `translateY(${b.y}px)`, height: b.h }}
              onClick={(e) => {
                if ((e.target as HTMLElement).closest(`.${s.tools}, .${s.ghead}, a, button, select, input`)) return;
                openLane(b.open ? null : b.lane.key);
              }}
              onMouseEnter={() => !b.open && setHover(b.lane.key)}
              onMouseLeave={() => setHover(null)}
              aria-label={`${b.lane.label}, ${b.lane.count} deals`}
            >
              <button type="button" className={s.head} aria-expanded={b.open} onClick={() => openLane(b.open ? null : b.lane.key)}>
                <span className={s.hrow}>
                  <span className={s.num} style={{ background: b.lane.accent }}>
                    {b.lane.n}
                  </span>
                  <span className={s.name}>{b.lane.label}</span>
                </span>
                <span className={s.meta}>
                  <b>
                    {query || (b.open && b.shown !== b.lane.items.length) ? (
                      <>
                        {b.open ? b.shown : b.hits.length}
                        <small> of {b.lane.count}</small>
                      </>
                    ) : (
                      b.lane.count
                    )}
                  </b>
                  {b.value ? <span>{money(b.value)}</span> : b.lane.valueText ? <span>{b.lane.valueText}</span> : null}
                  {b.late ? <span className={s.late}>{b.late} late</span> : null}
                </span>
              </button>
              {b.open && more > 0 && b.lane.onMore ? (
                <button type="button" className={s.moreLink} style={{ top: narrow ? 50 : 70 }} onClick={b.lane.onMore}>
                  {more} more in the leads table
                </button>
              ) : null}
              {b.open ? (
                <div className={s.tools} style={{ top: narrow ? L.HT + 10 : 100, width: narrow ? vw - 24 : L.HW - 24 }}>
                  <label className={s.wide}>
                    Group by date added
                    <span className={s.seg}>
                      {(["year", "month", "week", "date"] as const).map((g) => (
                        <button key={g} type="button" aria-pressed={c.group === g} onClick={() => setCfg(b.lane.key, { group: g })}>
                          {g[0].toUpperCase() + g.slice(1)}
                        </button>
                      ))}
                    </span>
                  </label>
                  <label>
                    Sort
                    <select value={c.sort} onChange={(e) => setCfg(b.lane.key, { sort: e.target.value as Sort })}>
                      <option value="new">Newest first</option>
                      <option value="old">Oldest first</option>
                      <option value="value">Value, high to low</option>
                      <option value="name">Name, A to Z</option>
                      <option value="late">Overdue first</option>
                    </select>
                  </label>
                  <label>
                    Type
                    <select value={c.type} onChange={(e) => setCfg(b.lane.key, { type: e.target.value })}>
                      <option value="">All types</option>
                      {PIPELINE_PROJECT_TYPES.map((t) => (
                        <option key={t} value={t}>
                          {PIPELINE_PROJECT_LABEL[t]}
                        </option>
                      ))}
                    </select>
                  </label>
                  <label>
                    Status
                    <select value={c.status} onChange={(e) => setCfg(b.lane.key, { status: e.target.value })}>
                      <option value="">Any status</option>
                      <option value="late">Overdue</option>
                      <option value="soon">Due soon</option>
                      <option value="ok">On track</option>
                    </select>
                  </label>
                  <label>
                    Owner
                    <select value={c.owner} onChange={(e) => setCfg(b.lane.key, { owner: e.target.value })}>
                      <option value="">Anyone</option>
                      {owners.map(([k, n]) => (
                        <option key={k} value={k}>
                          {n}
                        </option>
                      ))}
                    </select>
                  </label>
                  {filtered ? (
                    <button type="button" className={`${s.clear} ${s.wide}`} onClick={() => setCfg(b.lane.key, { type: "", status: "", owner: "" })}>
                      Clear filters
                    </button>
                  ) : null}
                  {L.pages > 1 ? (
                    <span className={`${s.pager} ${s.wide}`} title={`${L.groupCount} groups`}>
                      <button type="button" aria-label="Earlier groups" disabled={pageNow === 0} onClick={() => { setPage(pageNow - 1); setStagger(true); }}>
                        ‹
                      </button>
                      <span>
                        {pageNow + 1} of {L.pages}
                      </span>
                      <button type="button" aria-label="More groups" disabled={pageNow >= L.pages - 1} onClick={() => { setPage(pageNow + 1); setStagger(true); }}>
                        ›
                      </button>
                    </span>
                  ) : null}
                </div>
              ) : null}
            </section>
          );
        })}

        {L.heads.map((h) => (
          <div key={h.key} className={s.ghead} style={{ transform: `translate(${h.x}px,${h.y}px)`, width: h.w }}>
            <b>{h.label}</b>
            <span className={s.gc}>{h.info}</span>
            {h.total > h.per ? (
              <span className={s.ga}>
                <button type="button" aria-label="Slide back" disabled={h.off === 0} onClick={() => setSlide((v) => ({ ...v, [h.slideKey]: Math.max(0, h.off - h.per) }))}>
                  ‹
                </button>
                <button type="button" aria-label="Slide on" disabled={h.off + h.per >= h.total} onClick={() => setSlide((v) => ({ ...v, [h.slideKey]: h.off + h.per }))}>
                  ›
                </button>
              </span>
            ) : null}
          </div>
        ))}
        {L.emptyAt ? (
          <div className={`${s.ghead} ${s.empty}`} style={{ transform: `translate(${L.emptyAt.x}px,${L.emptyAt.y}px)`, width: L.emptyAt.w }}>
            {L.emptyAt.text}
          </div>
        ) : null}

        {L.placed.map((p) => {
          const picked = sel.has(p.it.id);
          return (
            <div
              key={p.it.id}
              ref={(el) => {
                if (el) cardEls.current.set(p.it.id, el);
              }}
              className={`${s.card} ${p.live ? s.live : ""} ${picked ? s.picked : ""} ${lifted.has(p.it.id) ? s.lifted : ""} ${onMove && p.live ? s.movable : ""}`}
              style={{
                transform: `translate(${p.x}px,${p.y}px) scale(${p.sc})`,
                opacity: p.op,
                visibility: p.op ? "visible" : "hidden",
                zIndex: p.z,
                transitionDelay: stagger ? `${p.delay}ms` : "0ms",
                pointerEvents: p.live ? "auto" : "none",
              }}
              aria-hidden={!p.live}
              onPointerDown={(e) => onCardDown(e, p)}
              onClickCapture={(e) => {
                if (justDragged.current) {
                  e.preventDefault();
                  e.stopPropagation();
                }
              }}
              onDragStart={(e) => e.preventDefault()}
            >
              <ProjectCard view={p.it.view} zoom={false} />
              {onMove && p.live ? (
                <button
                  type="button"
                  className={s.tick}
                  aria-pressed={picked}
                  aria-label={`${picked ? "Unselect" : "Select"} ${p.it.view.customerName || "card"}`}
                  onClick={() => toggleSel(p.it.id)}
                />
              ) : null}
            </div>
          );
        })}
      </div>

      {onMove && openBand
        ? createPortal(
            <div className={`${s.selbar} ${sel.size && !lifted.size ? s.selbarOn : ""}`} role="region" aria-label="Selected cards">
              <b>{sel.size} selected</b>
              <span className={s.hint}>Drag them onto a stage, or</span>
              <select
                aria-label="Move selected cards to"
                value=""
                onChange={(e) => {
                  const to = e.target.value;
                  if (!to) return;
                  dragRef.current?.startBuckets([...sel], open, null, null, to);
                }}
              >
                <option value="">Move to…</option>
                {lanes.map((l) => (
                  <option key={l.key} value={l.key} disabled={l.key === open}>
                    {l.n} · {l.label}
                  </option>
                ))}
              </select>
              <button type="button" onClick={() => setSel(new Set())}>
                Clear
              </button>
            </div>,
            document.body,
          )
        : null}
      {toast
        ? createPortal(
            <div className={s.toast} role="status">
              {toast}
            </div>,
            document.body,
          )
        : null}
    </div>
  );
}
