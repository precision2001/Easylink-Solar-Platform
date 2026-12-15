"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";

import { CAT_ICON, FLOW_SVG, ICONS, STAMP_DEFS } from "./faqArt";
import faqData from "./faqData.json";
import "./faq-dec-2026.css";
import { WhatsAppContact } from "@/components/whatsapp/WhatsAppContact";

type Status = "LIVE" | "ROLLOUT" | "DEV" | "PLANNED";
type FaqCat = { id: string; t: string; n: number };
type FaqEntry = { id: string; c: string; q: string; a: string; x: string; s: Status[] };
type StatusFilter = "all" | "live" | "soon" | "road";

const CATS = faqData.cats as FaqCat[];
const ITEMS = faqData.items as FaqEntry[];
const CAT_NAME: Record<string, string> = Object.fromEntries(CATS.map((c) => [c.id, c.t]));
const TAG: Record<Status, [string, string]> = {
  LIVE: ["live", "Available now"],
  ROLLOUT: ["soon", "Coming soon"],
  DEV: ["dev", "In development"],
  PLANNED: ["plan", "Planned"],
};
const POPULAR = ["Battery rebate", "Cooling-off period", "Drone cleaning", "Afterpay", "Installer membership", "Express Install"];
const SYN: Record<string, string[]> = {
  phone: ["contact"], call: ["contact"], number: ["contact"], email: ["contact"],
  afterpay: ["pay"], zip: ["pay"], price: ["pricing", "cost"], cost: ["price", "pricing"],
  clean: ["maintenance"], drone: ["maintenance"], cancel: ["cooling"], where: ["based", "location"],
  loan: ["finance"], subsidy: ["rebate"],
};
const STOP = new Set(["the", "and", "for", "are", "you", "your", "can", "what", "how", "does", "with", "is", "do", "of", "to", "an", "in", "on", "my", "it", "i", "a", "me"]);
const VOTES_KEY = "el-faq-votes";

const shortName = (t: string) => t.replace(/\s*\(.*?\)/, "");
const stem = (w: string) =>
  w.length > 4 && w.endsWith("ies") ? `${w.slice(0, -3)}y`
  : w.length > 5 && w.endsWith("ing") ? w.slice(0, -3)
  : w.length > 3 && w.endsWith("s") && !w.endsWith("ss") ? w.slice(0, -1)
  : w;
const terms = (q: string) =>
  q.toLowerCase().replace(/[^a-z0-9\s-]/g, " ").split(/\s+/).filter((w) => w.length > 1 && !STOP.has(w)).map(stem);
const core = (t: string) => (t.length > 5 ? t.slice(0, -1) : t);

function statusOk(it: FaqEntry, s: StatusFilter) {
  if (s === "all") return true;
  if (s === "live") return it.s.includes("LIVE");
  if (s === "soon") return it.s.includes("ROLLOUT");
  return it.s.includes("DEV") || it.s.includes("PLANNED");
}

function search(cat: string, q: string, s: StatusFilter) {
  const ts = terms(q);
  let list = ITEMS.filter((it) => (cat === "all" || it.c === cat) && statusOk(it, s));
  if (ts.length) {
    const groups = ts.map((t) => [core(t), ...(SYN[t] ?? [])]);
    list = list
      .map((it) => {
        const qq = it.q.toLowerCase();
        const xx = `${CAT_NAME[it.c]} ${it.x}`.toLowerCase();
        let sc = 0;
        let hit = 0;
        for (const g of groups) {
          let got = false;
          g.forEach((t, i) => {
            const a = qq.includes(t);
            const b = xx.includes(t);
            if (a || b) got = true;
            sc += ((a ? 3 : 0) + (b ? 1 : 0)) * (i ? 0.8 : 1);
          });
          if (got) { hit += 1; sc += 2; }
        }
        return { it, sc, hit };
      })
      .filter((r) => r.hit === ts.length || (ts.length > 2 && r.hit >= ts.length - 1))
      .sort((a, b) => b.sc - a.sc)
      .map((r) => r.it);
  }
  return { list, ts };
}

function Highlight({ text, ts }: { text: string; ts: string[] }) {
  if (!ts.length) return <>{text}</>;
  const re = new RegExp(`(${ts.map((t) => core(t).replace(/[.*+?^${}()|[\]\\]/g, "\\$&")).join("|")})`, "gi");
  return <>{text.split(re).map((part, i) => (i % 2 ? <mark key={i}>{part}</mark> : part))}</>;
}

function Icon({ k }: { k: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" dangerouslySetInnerHTML={{ __html: ICONS[k] ?? ICONS.q }} />
  );
}

function Stamp() {
  return (
    <svg className="stamp" viewBox="0 0 100 100" aria-hidden="true">
      <use href="#stampArt" />
    </svg>
  );
}

function useSparks(fieldRef: React.RefObject<HTMLElement | null>, canvasRef: React.RefObject<HTMLCanvasElement | null>) {
  useEffect(() => {
    const cv = canvasRef.current;
    const field = fieldRef.current;
    const cx = cv?.getContext("2d");
    if (!cv || !field || !cx) return;
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const COLS = ["255,214,77", "0,225,255", "92,242,164", "255,236,160"];
    let W = 0;
    let H = 0;
    let seed = 7;
    let run = true;
    let raf = 0;
    const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    type P = { x: number; y: number; r: number; v: number; w: number; c: string };
    let parts: P[] = [];
    const size = () => {
      const d = Math.min(window.devicePixelRatio || 1, 2);
      W = cv.clientWidth;
      H = cv.clientHeight;
      cv.width = W * d;
      cv.height = H * d;
      cx.setTransform(d, 0, 0, d, 0, 0);
      const n = Math.round(Math.min(80, (W * H) / 18000));
      parts = Array.from({ length: n }, () => ({ x: rnd() * W, y: rnd() * H, r: 0.6 + rnd() * 2.2, v: 0.15 + rnd() * 0.55, w: rnd() * 6.28, c: COLS[Math.floor(rnd() * 4)] }));
    };
    const frame = (t: number) => {
      if (!W) { raf = requestAnimationFrame(frame); return; }
      cx.clearRect(0, 0, W, H);
      cx.globalCompositeOperation = "lighter";
      for (const p of parts) {
        if (!reduce) {
          p.y -= p.v;
          p.x += Math.sin(t / 1800 + p.w) * 0.25;
          if (p.y < -10) { p.y = H + 10; p.x = rnd() * W; }
        }
        const tw = 0.45 + 0.55 * Math.abs(Math.sin(t / 900 + p.w));
        const g = cx.createRadialGradient(p.x, p.y, 0, p.x, p.y, p.r * 5);
        g.addColorStop(0, `rgba(${p.c},${0.9 * tw})`);
        g.addColorStop(1, `rgba(${p.c},0)`);
        cx.fillStyle = g;
        cx.beginPath();
        cx.arc(p.x, p.y, p.r * 5, 0, 6.283);
        cx.fill();
      }
      cx.globalCompositeOperation = "source-over";
      if (run && !reduce) raf = requestAnimationFrame(frame);
    };
    const ro = new ResizeObserver(size);
    ro.observe(cv);
    const io = new IntersectionObserver((es) => {
      const visible = es[0]?.isIntersecting ?? false;
      if (visible && !run) { run = true; raf = requestAnimationFrame(frame); }
      run = visible;
    });
    io.observe(field);
    raf = requestAnimationFrame(frame);
    return () => { ro.disconnect(); io.disconnect(); cancelAnimationFrame(raf); };
  }, [fieldRef, canvasRef]);
}

export function FaqDec2026() {
  const [cat, setCat] = useState("all");
  const [query, setQuery] = useState("");
  const [status, setStatus] = useState<StatusFilter>("all");
  const [open, setOpen] = useState<Set<string>>(() => new Set([ITEMS[0]?.id ?? ""]));
  const [votes, setVotes] = useState<Record<string, "y" | "n">>({});
  const [toast, setToast] = useState("");
  const fieldRef = useRef<HTMLElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const bannerRef = useRef<HTMLDivElement>(null);
  const toastTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useSparks(fieldRef, canvasRef);

  const { list, ts } = useMemo(() => search(cat, query.trim(), status), [cat, query, status]);

  const showToast = useCallback((m: string) => {
    setToast(m);
    if (toastTimer.current) clearTimeout(toastTimer.current);
    toastTimer.current = setTimeout(() => setToast(""), 1800);
  }, []);

  useEffect(() => {
    queueMicrotask(() => { try { setVotes(JSON.parse(localStorage.getItem(VOTES_KEY) || "{}")); } catch { /* storage unavailable */ } });
    const fromHash = () => {
      const id = decodeURIComponent(window.location.hash.slice(1));
      if (!id || !ITEMS.some((i) => i.id === id)) return;
      setCat("all"); setStatus("all"); setQuery("");
      setOpen((o) => new Set(o).add(id));
      setTimeout(() => document.getElementById(id)?.scrollIntoView({ block: "start" }), 50);
    };
    fromHash();
    window.addEventListener("hashchange", fromHash);
    const onKey = (e: KeyboardEvent) => {
      const tag = (document.activeElement?.tagName || "").toLowerCase();
      if (e.key === "/" && tag !== "input" && tag !== "textarea") { e.preventDefault(); inputRef.current?.focus(); }
    };
    document.addEventListener("keydown", onKey);
    return () => { window.removeEventListener("hashchange", fromHash); document.removeEventListener("keydown", onKey); };
  }, []);

  const runSearch = (v: string) => {
    setQuery(v);
    const top = search(cat === "all" ? "all" : cat, v.trim(), status).list[0];
    if (v.trim() && top) setOpen((o) => new Set(o).add(top.id));
  };

  const toggle = (id: string) => {
    setOpen((o) => {
      const n = new Set(o);
      if (n.has(id)) n.delete(id); else { n.add(id); try { history.replaceState(null, "", `#${id}`); } catch { /* ignore */ } }
      return n;
    });
  };

  const allOpen = list.length > 0 && list.every((it) => open.has(it.id));
  const vote = (id: string, v: "y" | "n") => {
    const next = { ...votes, [id]: v };
    setVotes(next);
    try { localStorage.setItem(VOTES_KEY, JSON.stringify(next)); } catch { /* storage unavailable */ }
    showToast(v === "y" ? "Thanks for the feedback" : "Thanks. Call 02 9163 8128 and we’ll help");
  };
  const copyLink = (id: string) => {
    const url = `${window.location.href.split("#")[0]}#${id}`;
    Promise.resolve()
      .then(() => navigator.clipboard.writeText(url))
      .then(() => showToast("Link copied"))
      .catch(() => { try { history.replaceState(null, "", `#${id}`); } catch { /* ignore */ } showToast("Link is in the address bar"); });
  };

  const catButtons = (
    <>
      <button type="button" className="cat" aria-pressed={cat === "all"} onClick={() => { setCat("all"); setQuery(""); }}>
        <Icon k="all" /><span>All Questions</span><em>{ITEMS.length}</em>
      </button>
      {CATS.map((c, i) => (
        <button key={c.id} type="button" className="cat" aria-pressed={cat === c.id} onClick={() => { setCat(c.id); setQuery(""); }}>
          <Icon k={CAT_ICON[i] ?? "q"} /><span>{shortName(c.t)}</span><em>{c.n}</em>
        </button>
      ))}
    </>
  );

  const title = query.trim() ? `Results for “${query.trim()}”` : cat === "all" ? "Frequently Asked Questions" : shortName(CAT_NAME[cat] ?? "");

  return (
    <div className="elfaq">
      <svg width="0" height="0" style={{ position: "absolute" }} aria-hidden="true">
        <defs dangerouslySetInnerHTML={{ __html: STAMP_DEFS }} />
      </svg>

      <section className="hero">
        <div className="hcon">
          <span className="pill">SUPPORT CENTER</span>
          <h1>How can we help you?</h1>
          <p className="sub">Find answers to common questions about solar energy, installation, pricing, and our services.</p>
          <form className="search" role="search" onSubmit={(e) => { e.preventDefault(); bannerRef.current?.scrollIntoView({ behavior: "smooth", block: "start" }); }}>
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round"><circle cx="11" cy="11" r="7" /><path d="m20 20-4-4" /></svg>
            <input ref={inputRef} id="faq-q" type="search" autoComplete="off" placeholder="Search for answers..." aria-label="Search the FAQ" value={query} onChange={(e) => runSearch(e.target.value)} />
            {query && <button className="clear" style={{ display: "block" }} type="button" aria-label="Clear search" onClick={() => { setQuery(""); inputRef.current?.focus(); }}>✕</button>}
          </form>
          <div className="pops">
            {POPULAR.map((p) => (
              <button key={p} type="button" className="pop" onClick={() => { setCat("all"); runSearch(p); bannerRef.current?.scrollIntoView({ behavior: "smooth", block: "start" }); }}>{p}</button>
            ))}
          </div>
        </div>
      </section>

      <section className="field" ref={fieldRef}>
        <div className="fx" aria-hidden="true">
          <div className="fxin">
            <div className="sky" /><div className="hex" />
            <div className="glow g1" /><div className="glow g2" />
            <svg className="flow" viewBox="0 0 1440 900" preserveAspectRatio="xMidYMid slice" dangerouslySetInnerHTML={{ __html: FLOW_SVG }} />
            <div className="solar"><div className="field3d"><div className="sheen" /></div></div>
            <canvas id="spark" ref={canvasRef} />
          </div>
        </div>
        <div className="wrap">
          <div className="grid">
            <aside className="rail" aria-label="Categories"><h2>CATEGORIES</h2><div className="cats">{catButtons}</div></aside>
            <div>
              <div className="chips">{catButtons}</div>
              <div className="banner" ref={bannerRef}>
                <div>
                  <h2>{title}</h2>
                  <p>{list.length} {list.length === 1 ? "answer" : "answers"} · updated {faqData.edition}</p>
                  <div className="tools">
                    <div className="seg" role="group" aria-label="Filter by status">
                      {([["all", "All"], ["live", "Available now"], ["soon", "Coming soon"], ["road", "Roadmap"]] as [StatusFilter, string][]).map(([k, l]) => (
                        <button key={k} type="button" aria-pressed={status === k} onClick={() => setStatus(k)}>{l}</button>
                      ))}
                    </div>
                    <button className="ghost" type="button" onClick={() => setOpen((o) => { const n = new Set(o); list.forEach((it) => (allOpen ? n.delete(it.id) : n.add(it.id))); return n; })}>
                      {allOpen ? "Collapse all" : "Expand all"}
                    </button>
                  </div>
                </div>
              </div>
              <div className="list" aria-live="polite">
                {list.length === 0 ? (
                  <div className="empty">
                    <b>No answer matches that yet</b>Try fewer words or another topic, or call <a href="tel:+61291638128">02 9163 8128</a>.<br /><br />
                    <button className="pop" type="button" onClick={() => { setCat("all"); setStatus("all"); setQuery(""); }}>Show all questions</button>
                  </div>
                ) : (
                  list.map((it, i) => {
                    const isOpen = open.has(it.id);
                    const v = votes[it.id];
                    return (
                      <article key={it.id} id={it.id} className={`item ${i % 2 === 0 ? "g" : "b"}${isOpen ? " open" : ""}`}>
                        <button className="qbtn" type="button" aria-expanded={isOpen} aria-controls={`a-${it.id}`} onClick={() => toggle(it.id)}>
                          <span>
                            <span className="qt"><Highlight text={it.q} ts={ts} /></span>
                            <span className="qm">
                              {it.s.map((k) => <span key={k} className={`tag ${TAG[k][0]}`}>{TAG[k][1]}</span>)}
                              {query.trim() && <span className="in">in {CAT_NAME[it.c]}</span>}
                            </span>
                          </span>
                          <Stamp />
                        </button>
                        <div className="ans" id={`a-${it.id}`} role="region">
                          <div>
                            <div className="body">
                              <div dangerouslySetInnerHTML={{ __html: it.a }} />
                              <div className="foot">
                                <span>Was this helpful?</span>
                                <button type="button" aria-pressed={v === "y"} onClick={() => vote(it.id, "y")}>Yes</button>
                                <button type="button" aria-pressed={v === "n"} onClick={() => vote(it.id, "n")}>No</button>
                                <span className="sp" />
                                <button type="button" onClick={() => copyLink(it.id)}>Copy link</button>
                              </div>
                            </div>
                          </div>
                        </div>
                      </article>
                    );
                  })
                )}
              </div>
            </div>
          </div>
        </div>
        <div className="dl" style={{ marginTop: 40 }}>
          <a href="/data/easylink-solar-faq.pdf">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round"><path d="M12 4v11M7 10l5 5 5-5M5 20h14" /></svg>
            Download All FAQ
          </a>
        </div>
        <div style={{ maxWidth: 720, margin: "28px auto 0" }}>
          <WhatsAppContact tone="dark" title="Didn't find your answer?" line="Ask the EasyLink Solar team on WhatsApp. A real person replies." context="I was reading your FAQs and have a question." />
        </div>
      </section>
      <div className={`toast${toast ? " on" : ""}`} role="status">{toast}</div>
    </div>
  );
}
