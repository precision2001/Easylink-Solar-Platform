/* eslint-disable */
// @ts-nocheck
/**
 * Customer page redesign (Dec 2026): 3D AI design console, seven cinemascope films,
 * drone maintenance booking card, BLUETTI tabs and the technology table.
 * Ported from the approved preview. Runs once on mount inside the .elc root and
 * returns a cleanup function.
 */
function createFilms() {
  const VW = 1200, VH = 502, PI = Math.PI;
  const cl = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x));
  const seg = (t, a, b) => cl((t - a) / (b - a));
  const out = (t) => 1 - Math.pow(1 - t, 3);
  const io = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
  const back = (t) => { const c = 1.7; return t <= 0 ? 0 : 1 + (c + 1) * Math.pow(t - 1, 3) + c * Math.pow(t - 1, 2); };
  const lerp = (a, b, k) => a + (b - a) * k;
  const rnd = (s) => () => ((s = (s * 16807) % 2147483647) / 2147483647);
  const Y = "#FFDE0B", AMB = "#F78D00", CY = "#05AFD1", SKY = "#0ACEF5", INK = "#0B1626";
  const FONT = '"Source Sans 3", "Source Sans Pro", Arial, sans-serif';

  /* ---------- 2D helpers ---------- */
  function rr(c, x, y, w, h, r) { c.beginPath(); if (c.roundRect) c.roundRect(x, y, w, h, r); else c.rect(x, y, w, h); }
  function txt(c, s, x, y, size, col, w = 600, al = "left") { c.font = `${w} ${size}px ${FONT}`; c.fillStyle = col; c.textAlign = al; c.textBaseline = "middle"; c.fillText(s, x, y); }
  function path(c, p) { c.beginPath(); p.forEach((q, i) => (i ? c.lineTo(q[0], q[1]) : c.moveTo(q[0], q[1]))); c.closePath(); }
  function hex(h) { return [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16)); }
  function shade(h, f) { return `rgb(${hex(h).map((v) => Math.round(cl(v * f, 0, 255))).join(",")})`; }
  function dk(h, f) { return "#" + hex(h).map((v) => Math.round(cl(v * f, 0, 255)).toString(16).padStart(2, "0")).join(""); }
  function mix(a, b, k) { const x = hex(a), y = hex(b); k = cl(k); return "#" + x.map((v, i) => Math.round(lerp(v, y[i], k)).toString(16).padStart(2, "0")).join(""); }
  function glass(c, x, y, w, h, a = 1, glow) {
    if (a <= 0) return;
    c.save(); c.globalAlpha *= a;
    if (glow) { c.shadowColor = glow; c.shadowBlur = 36; }
    rr(c, x, y, w, h, 18); c.fillStyle = "rgba(10,24,44,.78)"; c.fill(); c.shadowBlur = 0;
    const g = c.createLinearGradient(x, y, x, y + h); g.addColorStop(0, "rgba(255,255,255,.12)"); g.addColorStop(0.3, "rgba(255,255,255,0)");
    c.fillStyle = g; c.fill(); c.strokeStyle = "rgba(10,206,245,.45)"; c.lineWidth = 1.2; c.stroke(); c.restore();
  }
  function pointer(c, x, y, press) {
    c.save(); c.translate(x, y); if (press) { c.beginPath(); c.arc(0, 0, 20, 0, 7); c.fillStyle = "rgba(255,222,11,.35)"; c.fill(); }
    c.scale(press ? 0.85 : 1, press ? 0.85 : 1);
    c.beginPath(); c.moveTo(0, 0); c.lineTo(0, 24); c.lineTo(6.5, 18.5); c.lineTo(11, 28); c.lineTo(15, 26); c.lineTo(10.5, 16.5); c.lineTo(18, 16.5); c.closePath();
    c.shadowColor = "rgba(0,0,0,.5)"; c.shadowBlur = 8; c.fillStyle = "#fff"; c.fill(); c.shadowBlur = 0; c.strokeStyle = INK; c.lineWidth = 1.5; c.stroke(); c.restore();
  }
  function vignette(c) {
    const g = c.createRadialGradient(VW / 2, VH / 2, VH * 0.45, VW / 2, VH / 2, VW * 0.72);
    g.addColorStop(0, "rgba(0,0,0,0)"); g.addColorStop(1, "rgba(0,0,0,.55)"); c.fillStyle = g; c.fillRect(0, 0, VW, VH);
  }
  function flare(c, t, y = 200) {
    const k = seg(t, 0, 1.3); if (k <= 0 || k >= 1) return;
    const x = lerp(-200, VW + 200, io(k)), a = Math.sin(k * PI);
    c.save(); c.globalCompositeOperation = "lighter"; c.globalAlpha = a * 0.9;
    const g = c.createLinearGradient(x - 500, 0, x + 500, 0); g.addColorStop(0, "rgba(10,206,245,0)"); g.addColorStop(0.5, "rgba(120,220,255,.9)"); g.addColorStop(1, "rgba(10,206,245,0)");
    c.fillStyle = g; c.fillRect(x - 500, y - 2, 1000, 4);
    const r = c.createRadialGradient(x, y, 0, x, y, 90); r.addColorStop(0, "rgba(255,255,255,.9)"); r.addColorStop(0.2, "rgba(150,230,255,.4)"); r.addColorStop(1, "rgba(10,206,245,0)");
    c.fillStyle = r; c.beginPath(); c.arc(x, y, 90, 0, 7); c.fill(); c.restore();
  }
  function brand(c) {
    rr(c, 22, 20, 138, 32, 16); c.fillStyle = "rgba(6,16,30,.55)"; c.fill(); c.strokeStyle = "rgba(255,255,255,.15)"; c.stroke();
    c.save(); c.shadowColor = Y; c.shadowBlur = 10; c.beginPath(); c.arc(42, 36, 6, 0, 7); c.fillStyle = Y; c.fill(); c.restore();
    txt(c, "EasyLink AI", 56, 37, 15, "#fff", 700);
    txt(c, "Illustrative example", VW - 22, VH - 20, 13, "rgba(255,255,255,.5)", 500, "right");
  }
  function space(c, t, top = "#050d1c", bot = "#0d2746") {
    const g = c.createLinearGradient(0, 0, 0, VH); g.addColorStop(0, top); g.addColorStop(1, bot); c.fillStyle = g; c.fillRect(0, 0, VW, VH);
    const r = rnd(3); c.save(); c.globalCompositeOperation = "lighter";
    for (let i = 0; i < 70; i++) { const x = r() * VW, y = r() * VH, tw = 0.3 + 0.7 * Math.abs(Math.sin(t * (0.6 + r()) + i)); c.fillStyle = `rgba(160,220,255,${0.25 * tw})`; c.fillRect(x, y, 1.6, 1.6); }
    c.restore();
  }

  /* ---------- 3D engine ---------- */
  const LV = (() => { const v = [-0.45, 0.6, 0.7], m = Math.hypot(...v); return v.map((x) => x / m); })();
  const lightF = (n) => { const m = Math.hypot(...n); return 0.5 + 0.62 * Math.max(0, (n[0] * LV[0] + n[1] * LV[1] + n[2] * LV[2]) / m); };
  function Cam(o) {
    const ca = Math.cos(o.a), sa = Math.sin(o.a);
    return {
      o,
      p: (x, y, z = 0) => { const xr = x * ca - y * sa, yr = x * sa + y * ca; return [o.cx + xr * o.s, o.cy + yr * o.s * o.tilt - z * o.s * o.zk]; },
      d: (x, y, z = 0) => x * sa + y * ca + z * 0.02,
      ny: (n) => n[0] * sa + n[1] * ca,
    };
  }
  const camMix = (a, b, k) => Cam({ a: lerp(a.a, b.a, k), tilt: lerp(a.tilt, b.tilt, k), zk: lerp(a.zk, b.zk, k), s: lerp(a.s, b.s, k), cx: lerp(a.cx, b.cx, k), cy: lerp(a.cy, b.cy, k) });
  function quad(c, cam, q, fill, stroke, lw = 1) { path(c, q.map((p) => cam.p(...p))); if (fill) { c.fillStyle = fill; c.fill(); } if (stroke) { c.strokeStyle = stroke; c.lineWidth = lw; c.stroke(); } }

  function House(A, B, h = 2.8, pitch = 22, ox = 0, oy = 0) {
    const k = Math.tan((pitch * PI) / 180), A2 = A + 0.5, B2 = B + 0.5, R = h + k * B2, rl = A2 - B2;
    const T = (p) => [p[0] + ox, p[1] + oy, p[2]];
    const roof = {
      N: [[-A2, B2, h], [A2, B2, h], [rl, 0, R], [-rl, 0, R]].map(T), S: [[A2, -B2, h], [-A2, -B2, h], [-rl, 0, R], [rl, 0, R]].map(T),
      E: [[A2, -B2, h], [A2, B2, h], [rl, 0, R]].map(T), W: [[-A2, B2, h], [-A2, -B2, h], [-rl, 0, R]].map(T),
    };
    const norm = { N: [0, k, 1], S: [0, -k, 1], E: [k, 0, 1], W: [-k, 0, 1] };
    const walls = [
      { n: [0, 1, 0], q: [[-A, B, 0], [A, B, 0], [A, B, h], [-A, B, h]].map(T), win: [[0.08, 0.26], [0.36, 0.62], [0.72, 0.92]] },
      { n: [0, -1, 0], q: [[A, -B, 0], [-A, -B, 0], [-A, -B, h], [A, -B, h]].map(T), win: [[0.15, 0.35], [0.62, 0.85]] },
      { n: [1, 0, 0], q: [[A, B, 0], [A, -B, 0], [A, -B, h], [A, B, h]].map(T), win: [[0.3, 0.7]] },
      { n: [-1, 0, 0], q: [[-A, -B, 0], [-A, B, 0], [-A, B, h], [-A, -B, h]].map(T), win: [[0.35, 0.65]] },
    ];
    const z = (x, y) => h + k * Math.max(0, Math.min(A2 - Math.abs(x - ox), B2 - Math.abs(y - oy)));
    return { A, B, h, k, A2, B2, R, rl, ox, oy, roof, norm, walls, z };
  }
  /* Neat, centred rows of panels on each face (footprint rects, world coords). */
  function layout(H, faces, pw = 1.05, pd = 1.62, gap = 0.08, m = 0.35) {
    const outp = [];
    faces.forEach((f) => {
      if (f === "N" || f === "S") {
        const sg = f === "N" ? 1 : -1;
        for (let r = 0; r < 6; r++) {
          const yo = H.B2 - m - (r + 1) * pd - r * gap, yi = yo; if (yi < m) break;
          const hw = Math.min(H.A2 - m, H.rl + yi - m), n = Math.floor((2 * hw + gap) / (pw + gap)); if (n < 1) break;
          const x0 = -(n * (pw + gap) - gap) / 2;
          for (let i = 0; i < n; i++) { const xa = x0 + i * (pw + gap); outp.push({ f, x0: xa + H.ox, x1: xa + pw + H.ox, y0: sg * yo + H.oy, y1: sg * (yo + pd) + H.oy }); }
        }
      } else {
        const sg = f === "E" ? 1 : -1;
        for (let r = 0; r < 4; r++) {
          const xo = H.A2 - m - (r + 1) * pd - r * gap; if (xo < H.rl + m + 0.4) break;
          const hw = Math.min(H.B2 - m, xo - H.rl - m), n = Math.floor((2 * hw + gap) / (pw + gap)); if (n < 1) break;
          const y0 = -(n * (pw + gap) - gap) / 2;
          for (let i = 0; i < n; i++) { const ya = y0 + i * (pw + gap); outp.push({ f, x0: sg * xo + H.ox, x1: sg * (xo + pd) + H.ox, y0: ya + H.oy, y1: ya + pw + H.oy }); }
        }
      }
    });
    return outp;
  }
  function panel(c, cam, H, p, o = {}) {
    const lift = o.lift || 0, jx = o.jx || 0, jy = o.jy || 0, rot = o.rot || 0;
    const cx = (p.x0 + p.x1) / 2 + jx, cy = (p.y0 + p.y1) / 2 + jy, hx = (p.x1 - p.x0) / 2, hy = (p.y1 - p.y0) / 2, cr = Math.cos(rot), sr = Math.sin(rot);
    const W = [[-hx, -hy], [hx, -hy], [hx, hy], [-hx, hy]].map(([u, v]) => { const x = cx + u * cr - v * sr, y = cy + u * sr + v * cr; return [x, y, H.z(x, y) + 0.06 + lift]; });
    const P = W.map((q) => cam.p(...q));
    c.save(); c.globalAlpha *= o.a == null ? 1 : o.a;
    path(c, P);
    const g = c.createLinearGradient(P[0][0], P[0][1], P[2][0], P[2][1]); g.addColorStop(0, o.tint || "#1f4597"); g.addColorStop(1, o.tint2 || "#081a40");
    c.fillStyle = g; c.fill();
    c.strokeStyle = "rgba(150,190,255,.35)"; c.lineWidth = 0.6; c.beginPath();
    const L = (a, b, k) => [lerp(a[0], b[0], k), lerp(a[1], b[1], k)];
    for (let i = 1; i < 6; i++) { const a = L(P[0], P[3], i / 6), b = L(P[1], P[2], i / 6); c.moveTo(a[0], a[1]); c.lineTo(b[0], b[1]); }
    for (let i = 1; i < 3; i++) { const a = L(P[0], P[1], i / 3), b = L(P[3], P[2], i / 3); c.moveTo(a[0], a[1]); c.lineTo(b[0], b[1]); }
    c.stroke(); path(c, P); c.strokeStyle = "rgba(220,232,250,.85)"; c.lineWidth = 0.9; c.stroke();
    if (o.glow) { path(c, P); c.fillStyle = `rgba(255,222,11,${o.glow})`; c.fill(); }
    if (o.sheen != null) { const mx = (P[0][0] + P[2][0]) / 2, d = Math.abs(mx - o.sheen); if (d < 90) { path(c, P); c.fillStyle = `rgba(255,255,255,${0.55 * (1 - d / 90)})`; c.fill(); } }
    c.restore();
    return P;
  }
  function tree(c, cam, x, y, r = 1.8, h = 4.5, night = 0) {
    const s = cam.o.s, g0 = cam.p(x, y, 0), top = cam.p(x, y, h);
    c.fillStyle = "rgba(0,0,0,.28)"; c.beginPath(); c.ellipse(g0[0] + r * s * 0.5, g0[1] + r * s * 0.15, r * s * 1.1, r * s * 0.5 * cam.o.tilt + 2, 0, 0, 7); c.fill();
    c.strokeStyle = "#4a3426"; c.lineWidth = Math.max(1.5, s * 0.22); c.beginPath(); c.moveTo(g0[0], g0[1]); c.lineTo(top[0], top[1]); c.stroke();
    [[0, 0, 1], [-0.5, 0.35, 0.75], [0.55, 0.3, 0.7], [0.1, -0.5, 0.7]].forEach(([dx, dz, k]) => {
      const p = cam.p(x + dx * r * 0.6, y, h + dz * r), rr2 = r * s * k;
      const g = c.createRadialGradient(p[0] - rr2 * 0.35, p[1] - rr2 * 0.4, 1, p[0], p[1], rr2);
      g.addColorStop(0, mix("#6fae4e", "#1d3b2a", night)); g.addColorStop(1, mix("#24502c", "#0b1a14", night));
      c.fillStyle = g; c.beginPath(); c.arc(p[0], p[1], rr2, 0, 7); c.fill();
    });
  }
  function box(c, cam, x0, y0, x1, y1, z0, z1, col, emissive) {
    const F = [
      { n: [0, 1, 0], q: [[x0, y1, z0], [x1, y1, z0], [x1, y1, z1], [x0, y1, z1]] }, { n: [0, -1, 0], q: [[x1, y0, z0], [x0, y0, z0], [x0, y0, z1], [x1, y0, z1]] },
      { n: [1, 0, 0], q: [[x1, y1, z0], [x1, y0, z0], [x1, y0, z1], [x1, y1, z1]] }, { n: [-1, 0, 0], q: [[x0, y0, z0], [x0, y1, z0], [x0, y1, z1], [x0, y0, z1]] },
      { n: [0, 0, 1], q: [[x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1]] },
    ];
    F.filter((f) => f.n[2] || cam.ny(f.n) > 0).forEach((f) => quad(c, cam, f.q, shade(col, lightF(f.n)), emissive ? emissive : "rgba(0,0,0,.15)", emissive ? 1.5 : 0.6));
  }
  /* Draw a house: ground shadow, visible walls with windows, roof faces (far to near) with their panels. */
  function drawHouse(c, cam, H, o = {}) {
    const night = o.night || 0, roofCol = o.roof || "#4b5058", wallCol = o.wall || "#efe9df";
    c.save(); c.globalAlpha *= o.a == null ? 1 : o.a;
    const sh = [[-H.A2, H.B2], [H.A2, H.B2], [H.A2, -H.B2], [-H.A2, -H.B2]].map(([x, y]) => [x + H.ox + 1.6, y + H.oy - 1.2, 0]);
    quad(c, cam, sh, `rgba(0,0,0,${0.3 * (1 - night * 0.6)})`);
    H.walls.filter((w) => cam.ny(w.n) > 0.02).sort((a, b) => cam.ny(a.n) - cam.ny(b.n)).forEach((w) => {
      const f = lightF(w.n) * lerp(1, 0.35, night); quad(c, cam, w.q, shade(wallCol, f));
      const [a, b] = w.q, h = H.h;
      w.win.forEach(([u0, u1], wi) => {
        const P = (u, v) => [lerp(a[0], b[0], u), lerp(a[1], b[1], u), v * h];
        const door = w.n[1] === 1 && wi === 1, v0 = door ? 0.02 : 0.3, v1 = 0.82;
        const q = [P(u0, v0), P(u1, v0), P(u1, v1), P(u0, v1)];
        const lit = night * (o.lights == null ? 1 : o.lights);
        if (lit > 0.05) { c.save(); c.shadowColor = "rgba(255,200,110,.9)"; c.shadowBlur = 25 * lit; quad(c, cam, q, mix(door ? "#6b4a33" : "#5f7ea0", "#ffd58a", lit)); c.restore(); }
        else { const pp = q.map((p) => cam.p(...p)); path(c, pp); const g = c.createLinearGradient(pp[3][0], pp[3][1], pp[1][0], pp[1][1]); g.addColorStop(0, door ? "#5a3e2b" : "#2f4a68"); g.addColorStop(0.55, door ? "#7a5638" : "#8fb3d6"); g.addColorStop(1, door ? "#5a3e2b" : "#3d5f84"); c.fillStyle = g; c.fill(); }
        quad(c, cam, q, null, "rgba(255,255,255,.7)", 1);
      });
    });
    const faces = ["N", "S", "E", "W"].map((k) => ({ k, d: H.roof[k].reduce((s, p) => s + cam.d(...p), 0) / H.roof[k].length })).sort((a, b) => a.d - b.d);
    faces.forEach(({ k }) => {
      quad(c, cam, H.roof[k], shade(roofCol, lightF(H.norm[k]) * lerp(1, 0.4, night)), "rgba(255,255,255,.25)", 0.8);
      if (o.heat && o.heat[k]) { c.save(); c.globalAlpha *= o.heat[k] * 0.75; quad(c, cam, H.roof[k], o.heatCol[k]); c.restore(); }
      if (o.holo) { c.save(); c.shadowColor = SKY; c.shadowBlur = 14; quad(c, cam, H.roof[k], `rgba(10,206,245,${0.12 * o.holo})`, `rgba(10,206,245,${o.holo})`, 2.2); c.restore(); }
      if (o.stroke && o.stroke[k]) { c.save(); c.shadowColor = SKY; c.shadowBlur = 16; const pp = H.roof[k].map((p) => cam.p(...p)); path(c, pp); c.setLineDash([2000]); c.lineDashOffset = 2000 * (1 - o.stroke[k]); c.strokeStyle = SKY; c.lineWidth = 3; c.stroke(); c.restore(); }
      if (o.panels) o.panels.filter((p) => p.f === k).sort((a, b) => cam.d(a.x0, a.y0) - cam.d(b.x0, b.y0)).forEach((p) => { if (p.draw !== false) panel(c, cam, H, p, p.o || o.panelOpt || {}); });
    });
    c.restore();
  }
  function ground(c, cam, x0, y0, x1, y1, col, night = 0) {
    const q = [[x0, y1, 0], [x1, y1, 0], [x1, y0, 0], [x0, y0, 0]], pp = q.map((p) => cam.p(...p));
    path(c, pp); const g = c.createLinearGradient(pp[0][0], pp[0][1], pp[2][0], pp[2][1]);
    g.addColorStop(0, mix(col, "#0b1a12", night * 0.8)); g.addColorStop(1, mix(dk(col, 0.7), "#07120c", night * 0.8));
    c.fillStyle = g; c.fill();
  }
  function label3d(c, cam, x, y, z, s, a, col = "#fff") {
    if (a <= 0) return; const p = cam.p(x, y, z), q = [p[0], p[1] - 46];
    c.save(); c.globalAlpha *= a; c.strokeStyle = SKY; c.lineWidth = 1.4; c.beginPath(); c.moveTo(p[0], p[1]); c.lineTo(q[0], q[1] + 13); c.stroke();
    c.fillStyle = SKY; c.beginPath(); c.arc(p[0], p[1], 3.5, 0, 7); c.fill();
    c.font = `700 14px ${FONT}`; const w = c.measureText(s).width + 26;
    rr(c, q[0] - w / 2, q[1] - 13, w, 26, 13); c.fillStyle = "rgba(6,16,30,.85)"; c.fill(); c.strokeStyle = "rgba(10,206,245,.7)"; c.stroke();
    txt(c, s, q[0], q[1] + 1, 14, col, 700, "center"); c.restore();
  }

  /* ---------- Shared scene: a suburb ---------- */
  const R0 = rnd(41);
  const NEIGH = [];
  for (let i = -2; i <= 2; i++) for (let j = -2; j <= 2; j++) {
    if (!i && !j) continue;
    const A = 6 + R0() * 3, B = 4 + R0() * 1.5;
    NEIGH.push({ H: House(A, B, 2.7, 20 + R0() * 6, i * 26 + (R0() - 0.5) * 3, j * 21 + (R0() - 0.5) * 2), roof: ["#9a4b33", "#4b5058", "#6d7178", "#b86b4b", "#3e4a5a"][Math.floor(R0() * 5)], trees: [[(R0() - 0.5) * 18, (R0() - 0.5) * 12]] });
  }
  const HOME = House(8.5, 5.2, 2.8, 22);
  const HOME_PANELS = layout(HOME, ["N", "E", "W"]);
  function suburb(c, cam, t, o = {}) {
    ground(c, cam, -70, -55, 70, 55, "#3d6b3a", o.night);
    for (let i = -2; i <= 2; i++) { quad(c, cam, [[i * 26 + 12.2, -55, 0], [i * 26 + 14.2, -55, 0], [i * 26 + 14.2, 55, 0], [i * 26 + 12.2, 55, 0]], "#4b525c"); }
    for (let j = -2; j <= 2; j++) { quad(c, cam, [[-70, j * 21 - 10, 0], [70, j * 21 - 10, 0], [70, j * 21 - 7.5, 0], [-70, j * 21 - 7.5, 0]], "#4b525c"); }
    quad(c, cam, [[3, 5.7, 0], [7, 5.7, 0], [7, 11, 0], [3, 11, 0]], "#8b8f95");
    const items = NEIGH.filter((n) => o.neigh !== false).map((n) => ({ d: cam.d(n.H.ox, n.H.oy), f: () => { drawHouse(c, cam, n.H, { roof: n.roof, a: o.na == null ? 1 : o.na, night: o.night }); n.trees.forEach(([x, y]) => tree(c, cam, n.H.ox + x, n.H.oy + y, 1.6, 4, o.night)); } }));
    items.push({ d: 0, f: () => { if (o.home) o.home(); } });
    [[-12, 8], [12.5, -6.5], [-11, -7]].forEach(([x, y]) => items.push({ d: cam.d(x, y), f: () => tree(c, cam, x, y, 2, 5, o.night) }));
    items.sort((a, b) => a.d - b.d).forEach((i) => i.f());
  }

  /* ---------------- Design Platform films ---------------- */
  const SAT = { a: 0, tilt: 1, zk: 0, s: 7.5, cx: 600, cy: 260 }, ISO = { a: 0.62, tilt: 0.5, zk: 0.92, s: 27, cx: 470, cy: 250 };
  const PTS = []; for (let x = -9; x <= 9; x += 0.75) for (let y = -5.7; y <= 5.7; y += 0.75) PTS.push([x, y]);
  const HEAT = { N: "#FFD21A", E: "#F78D00", W: "#F59E0B", S: "#2C7FB8" };
  const D1 = {
    id: "roof", group: "design", title: "Your roof, read by EasyLink AI", dur: 12,
    blurb: "Type an address. EasyLink AI flies down to the roof, scans it in 3D and reads every face's pitch, direction and sun.",
    chapters: [[0, "Find your home"], [2, "Fly down to the roof"], [4.6, "3D roof scan"], [8.2, "Sun and shade map"]],
    draw(c, t) {
      space(c, t, "#08162a", "#0e2a3f");
      const k = io(seg(t, 1.9, 4.6)), orbit = Math.max(0, t - 4.6) * 0.03;
      const cam = camMix(SAT, { ...ISO, a: ISO.a + orbit }, k);
      const scanX = lerp(-10.5, 10.5, seg(t, 4.8, 7.6));
      suburb(c, cam, t, {
        na: 1 - seg(t, 3.6, 4.6) * 0.35,
        home: () => {
          drawHouse(c, cam, HOME, {
            heat: t > 8.2 ? { N: seg(t, 8.2, 9), E: seg(t, 8.5, 9.3), W: seg(t, 8.8, 9.6), S: seg(t, 9.1, 9.9) } : null, heatCol: HEAT,
            stroke: { N: seg(t, 5.2, 6), E: seg(t, 5.8, 6.6), W: seg(t, 6.4, 7.2), S: seg(t, 7, 7.8) },
          });
          if (t > 4.8 && t < 8.4) {
            c.save(); c.globalCompositeOperation = "lighter";
            PTS.forEach(([x, y]) => { if (x > scanX) return; const p = cam.p(x, y, HOME.z(x, y) + 0.05), f = 1 - cl((scanX - x) / 6) * 0.6; c.fillStyle = `rgba(10,206,245,${0.85 * f})`; c.fillRect(p[0] - 1.3, p[1] - 1.3, 2.6, 2.6); });
            const pl = [[scanX, -7.5, 0], [scanX, 7.5, 0], [scanX, 7.5, 8], [scanX, -7.5, 8]].map((p) => cam.p(...p));
            path(c, pl); const g = c.createLinearGradient(pl[0][0], pl[0][1], pl[3][0], pl[3][1]); g.addColorStop(0, "rgba(10,206,245,.35)"); g.addColorStop(1, "rgba(10,206,245,0)"); c.fillStyle = g; c.fill();
            c.strokeStyle = "rgba(180,245,255,.95)"; c.lineWidth = 2.5; c.shadowColor = SKY; c.shadowBlur = 18; c.beginPath();
            for (let y = -5.7; y <= 5.71; y += 0.25) { const p = cam.p(scanX, y, HOME.z(scanX, y) + 0.05); y === -5.7 ? c.moveTo(p[0], p[1]) : c.lineTo(p[0], p[1]); } c.stroke();
            c.restore();
          }
          if (t < 2.4) {
            const drop = out(seg(t, 0.9, 1.5)), p = cam.p(0, 0, 0);
            for (let i = 0; i < 3; i++) { const rk = ((t * 0.9 + i / 3) % 1); c.strokeStyle = `rgba(255,222,11,${(1 - rk) * drop})`; c.lineWidth = 2; c.beginPath(); c.ellipse(p[0], p[1], 10 + rk * 60, (10 + rk * 60) * cam.o.tilt, 0, 0, 7); c.stroke(); }
            c.save(); c.translate(p[0], p[1] - (1 - drop) * 80); c.globalAlpha = drop; c.shadowColor = Y; c.shadowBlur = 20;
            c.fillStyle = Y; c.beginPath(); c.arc(0, -30, 14, PI, 0); c.lineTo(0, 0); c.closePath(); c.fill(); c.fillStyle = INK; c.beginPath(); c.arc(0, -30, 5, 0, 7); c.fill(); c.restore();
          }
          const la = (s) => seg(t, s, s + 0.4) * (1 - seg(t, 11.2, 11.8));
          label3d(c, cam, 0, 3, HOME.z(0, 3) + 0.2, "North · 22° · 52 m²", la(6.1), Y);
          label3d(c, cam, 7.5, 0, HOME.z(7.5, 0) + 0.2, "East · 22°", la(6.7));
          label3d(c, cam, -7.6, 0, HOME.z(-7.6, 0) + 0.2, "West · 22°", la(7.3));
        },
      });
      if (t > 7.9) {
        const s = seg(t, 7.9, 9), sx = lerp(40, 300, s), sy = 90 - Math.sin(s * PI * 0.8) * 30;
        c.save(); c.globalCompositeOperation = "lighter";
        const g = c.createRadialGradient(sx, sy, 0, sx, sy, 140); g.addColorStop(0, "rgba(255,245,180,1)"); g.addColorStop(0.15, "rgba(255,222,11,.7)"); g.addColorStop(1, "rgba(255,160,0,0)");
        c.fillStyle = g; c.beginPath(); c.arc(sx, sy, 140, 0, 7); c.fill();
        const hp = cam.p(0, 2, HOME.R); for (let i = 0; i < 7; i++) { const a = (i - 3) * 0.05; c.strokeStyle = `rgba(255,222,11,${0.12 * s})`; c.lineWidth = 18; c.beginPath(); c.moveTo(sx, sy); c.lineTo(hp[0] + Math.cos(a) * 40 + (i - 3) * 30, hp[1] + 20); c.stroke(); }
        c.restore();
      }
      if (t < 2.2) {
        const addr = "12 Wattle Street, Sydney NSW", n = Math.floor(seg(t, 0.15, 1.2) * addr.length), a = 1 - seg(t, 1.8, 2.2);
        c.save(); c.globalAlpha = a; c.shadowColor = "rgba(0,0,0,.5)"; c.shadowBlur = 30; rr(c, 330, 34, 540, 54, 27); c.fillStyle = "#fff"; c.fill(); c.shadowBlur = 0;
        txt(c, addr.slice(0, n) + (Math.floor(t * 4) % 2 ? "|" : ""), 360, 62, 20, INK, 600);
        rr(c, 756, 43, 104, 36, 18); c.fillStyle = Y; c.fill(); txt(c, "Design", 808, 62, 16, INK, 700, "center"); c.restore();
      }
      const ca = seg(t, 5, 5.6);
      glass(c, 840, 86, 330, 330, ca);
      if (ca > 0) {
        c.save(); c.globalAlpha = ca;
        txt(c, "3D roof read", 864, 120, 22, "#fff", 700);
        const faces = Math.min(4, Math.floor(seg(t, 5.2, 8) * 4 + 0.001));
        [["Faces found", String(faces)], ["Best face", t > 6.4 ? "North" : "…"], ["Pitch", t > 6.4 ? "22°" : "…"], ["Usable area", t > 7.6 ? "112 m²" : "…"], ["Sun map", t > 9.8 ? "Ready" : t > 8.2 ? "Mapping" : "Waiting"]].forEach(([k2, v], i) => {
          txt(c, k2, 864, 164 + i * 40, 16, "rgba(255,255,255,.65)", 500); txt(c, v, 1146, 164 + i * 40, 18, i === 4 && t > 9.8 ? Y : "#fff", 700, "right");
          c.fillStyle = "rgba(255,255,255,.08)"; c.fillRect(864, 183 + i * 40, 282, 1);
        });
        if (t > 8.2) { const g = c.createLinearGradient(864, 0, 1146, 0); g.addColorStop(0, CY); g.addColorStop(0.5, Y); g.addColorStop(1, AMB); c.fillStyle = g; rr(c, 864, 384, 282 * out(seg(t, 8.2, 10)), 10, 5); c.fill(); txt(c, "Sun potential", 864, 368, 13, "rgba(255,255,255,.6)", 600); }
        c.restore();
      }
      flare(c, t, 200); vignette(c); brand(c);
    },
  };

  const R2 = rnd(23);
  const D2P = HOME_PANELS.map((p, i) => ({ ...p, jx: (R2() - 0.5) * 0.7, jy: (R2() - 0.5) * 0.5, rot: (R2() - 0.5) * 0.35, at: 0.5 + (i / HOME_PANELS.length) * 4.8 }));
  const D2 = {
    id: "layout", group: "design", title: "Panels placed, then beautified", dur: 12,
    blurb: "Panels fly in and land on the sunniest faces. One tap on Beautify Design snaps them into clean, even rows.",
    chapters: [[0, "Panels land"], [5.8, "Beautify Design"], [8.6, "Your system"]],
    draw(c, t) {
      space(c, t, "#0a1830", "#16324e");
      const cam = Cam({ ...ISO, a: 0.5 + t * 0.018, s: 30, cx: 450, cy: 262 });
      const bk = io(seg(t, 6.4, 8.2)), sheen = t > 8.6 ? lerp(150, 800, seg(t, 8.6, 10.6)) : null;
      let n = 0;
      ground(c, cam, -15, -11, 15, 11, "#3f7140");
      quad(c, cam, [[3, 5.7, 0], [7, 5.7, 0], [7, 11, 0], [3, 11, 0]], "#8b8f95");
      tree(c, cam, -12, -6, 2.1, 5); tree(c, cam, 12, -7, 1.8, 4.6);
      const ps = D2P.map((p) => { const k = seg(t, p.at, p.at + 0.6); if (k > 0) n++; return { ...p, draw: k > 0, o: { lift: (1 - out(k)) * 12, a: cl(k * 3), jx: p.jx * (1 - bk), jy: p.jy * (1 - bk), rot: p.rot * (1 - bk) * (0.4 + 0.6 * out(k)), sheen } }; });
      drawHouse(c, cam, HOME, { panels: ps });
      tree(c, cam, -10, 9, 1.7, 4.4);
      c.save(); c.globalCompositeOperation = "lighter";
      ps.forEach((p) => { const k = seg(t, p.at, p.at + 0.6); if (k <= 0 || k >= 1) return; const x = (p.x0 + p.x1) / 2, y = (p.y0 + p.y1) / 2, z = HOME.z(x, y), a = cam.p(x, y, z + (1 - out(k)) * 12), b = cam.p(x, y, z + (1 - out(k)) * 12 + 6);
        const g = c.createLinearGradient(a[0], a[1], b[0], b[1]); g.addColorStop(0, "rgba(10,206,245,.8)"); g.addColorStop(1, "rgba(10,206,245,0)"); c.strokeStyle = g; c.lineWidth = 3; c.beginPath(); c.moveTo(a[0], a[1]); c.lineTo(b[0], b[1]); c.stroke();
        if (k > 0.85) { const r = (k - 0.85) / 0.15; c.strokeStyle = `rgba(255,222,11,${1 - r})`; c.lineWidth = 2; c.beginPath(); c.ellipse(a[0], a[1], 8 + r * 22, (8 + r * 22) * 0.5, 0, 0, 7); c.stroke(); } });
      if (t > 6.3 && t < 7.8) { const r = seg(t, 6.3, 7.8), p = cam.p(0, 1, HOME.R); c.strokeStyle = `rgba(255,222,11,${1 - r})`; c.lineWidth = 5 * (1 - r) + 1; c.shadowColor = Y; c.shadowBlur = 30; c.beginPath(); c.ellipse(p[0], p[1] + 20, 30 + r * 380, (30 + r * 380) * 0.45, 0, 0, 7); c.stroke(); }
      c.restore();
      glass(c, 828, 70, 340, 300, seg(t, 0.4, 1));
      c.save(); c.globalAlpha = seg(t, 0.4, 1);
      txt(c, "Live design", 852, 104, 22, "#fff", 700);
      txt(c, "Panels", 852, 150, 16, "rgba(255,255,255,.65)", 500); txt(c, String(n), 1144, 150, 32, "#fff", 700, "right");
      txt(c, "System size", 852, 198, 16, "rgba(255,255,255,.65)", 500); c.save(); c.shadowColor = Y; c.shadowBlur = 14; txt(c, (n * 0.44).toFixed(2) + " kW", 1144, 198, 32, Y, 800, "right"); c.restore();
      txt(c, "Panel", 852, 240, 16, "rgba(255,255,255,.65)", 500); txt(c, "440 W", 1144, 240, 18, "#fff", 700, "right");
      const press = t > 5.9 && t < 6.3, done = t > 8.2;
      c.save(); c.shadowColor = done ? "#22c55e" : "#FF3C3C"; c.shadowBlur = 24 + Math.sin(t * 5) * 8;
      const g = c.createLinearGradient(852, 0, 1144, 0); g.addColorStop(0, "#5474EB"); g.addColorStop(1, "#FF3C3C");
      rr(c, 852 + (press ? 4 : 0), 280 + (press ? 3 : 0), 292 - (press ? 8 : 0), 58, 14); c.fillStyle = done ? "#16a249" : g; c.fill(); c.restore();
      txt(c, done ? "Beautified ✓" : "Beautify Design", 998, 310, 20, "#fff", 700, "center");
      c.restore();
      if (t > 4.6 && t < 6.9) pointer(c, lerp(1120, 1010, io(seg(t, 4.6, 5.8))), lerp(470, 314, io(seg(t, 4.6, 5.8))), press);
      const sa = out(seg(t, 9, 9.8));
      if (sa > 0) { glass(c, 830, 390 + (1 - sa) * 30, 336, 70, sa, Y); c.save(); c.globalAlpha = sa; txt(c, `${n} panels on 3 faces, ready to quote`, 998, 425 + (1 - sa) * 30, 17, "#fff", 700, "center"); c.restore(); }
      flare(c, t, 150); vignette(c); brand(c);
    },
  };

  const MINI = House(6, 4, 2.6, 22);
  const MINI_P = layout(MINI, ["N"], 1.05, 1.62, 0.08, 0.3);
  const D3 = {
    id: "options", group: "design", title: "Three options, side by side", dur: 12,
    blurb: "EasyLink AI builds three ready-to-quote systems on your roof: solar, solar with a battery, and solar with a battery and EV charger.",
    chapters: [[0, "Your three options"], [5.6, "Compare"], [7.6, "Pick your system"]],
    draw(c, t) {
      space(c, t, "#090f2a", "#1b1f4d");
      const opts = [["Option 1", "Solar", ["Panels and inverter", "Lower daytime bills"]], ["Option 2", "Solar + battery", ["Store sunshine for night", "Backup ready"]], ["Option 3", "Solar + battery + EV", ["Charge the car from the roof", "Biggest savings"]]];
      const pick = seg(t, 7.6, 8.2);
      opts.forEach(([h, s, lines], i) => {
        const X = 230 + i * 370, k = back(seg(t, 0.3 + i * 0.4, 1.2 + i * 0.4)), lift = (1 - cl(k)) * 140, chosen = i === 1;
        c.save(); c.globalAlpha = cl(k * 1.5);
        c.save(); c.globalCompositeOperation = "lighter";
        const beam = c.createLinearGradient(X, 0, X, 300); beam.addColorStop(0, `rgba(10,206,245,0)`); beam.addColorStop(1, chosen && pick ? `rgba(255,222,11,.35)` : `rgba(10,206,245,.22)`);
        c.fillStyle = beam; c.beginPath(); c.moveTo(X - 30, 0); c.lineTo(X + 30, 0); c.lineTo(X + 150, 270 + lift); c.lineTo(X - 150, 270 + lift); c.closePath(); c.fill();
        c.restore();
        c.save(); c.shadowColor = chosen && pick ? Y : SKY; c.shadowBlur = 30; c.strokeStyle = chosen && pick ? Y : SKY; c.lineWidth = 3; c.beginPath(); c.ellipse(X, 262 + lift, 140, 30, 0, 0, 7); c.stroke(); c.restore();
        const pg = c.createRadialGradient(X, 262 + lift, 10, X, 262 + lift, 140); pg.addColorStop(0, "rgba(10,206,245,.35)"); pg.addColorStop(1, "rgba(10,206,245,0)"); c.fillStyle = pg; c.beginPath(); c.ellipse(X, 262 + lift, 140, 30, 0, 0, 7); c.fill();
        const cam = Cam({ a: 0.5 + t * 0.22 + i * 0.6, tilt: 0.5, zk: 0.95, s: 13.5, cx: X, cy: 232 + lift });
        const items = [{ d: 0, f: () => drawHouse(c, cam, MINI, { panels: MINI_P.map((p, j) => ({ ...p, draw: t > 1 + i * 0.4 + j * 0.05, o: { glow: 0.12 + 0.1 * Math.sin(t * 3 + j) } })) }) }];
        if (i >= 1) items.push({ d: cam.d(7, -1.5), f: () => { const lv = 0.5 + 0.5 * Math.sin(t * 1.5); box(c, cam, 6.4, -2.4, 7.2, -0.6, 0, 1.9, "#e8eef4", `rgba(34,197,94,${0.5 + lv * 0.5})`); const p = cam.p(6.8, -1.5, 2.4); c.save(); c.shadowColor = "#22c55e"; c.shadowBlur = 16; c.fillStyle = "#4ade80"; c.beginPath(); c.arc(p[0], p[1], 4, 0, 7); c.fill(); c.restore(); } });
        if (i === 2) items.push({ d: cam.d(-2, 7), f: () => { box(c, cam, -4.5, 5.6, -0.3, 7.6, 0.3, 1.1, "#d1d5db"); box(c, cam, -3.6, 5.8, -1.2, 7.4, 1.1, 1.75, "#9aa3ad"); const a = cam.p(-0.3, 6.6, 0.8), b = cam.p(1.2, 4.3, 1.2); c.save(); c.strokeStyle = SKY; c.shadowColor = SKY; c.shadowBlur = 12; c.lineWidth = 2; c.setLineDash([5, 5]); c.lineDashOffset = -t * 30; c.beginPath(); c.moveTo(a[0], a[1]); c.quadraticCurveTo((a[0] + b[0]) / 2, a[1] + 14, b[0], b[1]); c.stroke(); c.restore(); } });
        items.sort((a, b) => a.d - b.d).forEach((it) => it.f());
        c.restore();
        const ca = seg(t, 1.2 + i * 0.35, 1.8 + i * 0.35);
        if (ca > 0) {
          const y = 310 + (1 - ca) * 20, glow = chosen && pick ? Y : null;
          glass(c, X - 150, y, 300, 150, ca, glow);
          c.save(); c.globalAlpha = ca;
          if (chosen) { rr(c, X - 60, y - 14, 120, 28, 14); c.fillStyle = SKY; c.fill(); txt(c, "Most chosen", X, y + 1, 14, INK, 700, "center"); }
          txt(c, h, X - 128, y + 30, 14, "rgba(255,255,255,.6)", 600); txt(c, s, X - 128, y + 58, 22, "#fff", 800);
          lines.forEach((l, j) => { const la = seg(t, 5.6 + j * 0.3 + i * 0.2, 6 + j * 0.3 + i * 0.2); c.globalAlpha = ca * la; txt(c, "✓ " + l, X - 128, y + 92 + j * 26, 15, "#bdf5cf", 600); });
          c.restore();
          if (chosen && pick) { c.save(); c.globalAlpha = pick; rr(c, X + 30, y + 16, 104, 28, 14); c.fillStyle = Y; c.fill(); txt(c, "Selected ✓", X + 82, y + 31, 14, INK, 800, "center"); c.restore(); }
        }
      });
      if (t > 6.2 && t < 8.6) pointer(c, lerp(1000, 640, io(seg(t, 6.2, 7.5))), lerp(480, 360, io(seg(t, 6.2, 7.5))), t > 7.5 && t < 7.9);
      if (pick > 0) { c.save(); c.globalCompositeOperation = "lighter"; const r = rnd(5); for (let i = 0; i < 50; i++) { const a = r() * 6.28, d = 30 + seg(t, 7.6, 10) * (120 + 200 * r()); c.globalAlpha = 1 - seg(t, 8, 11); c.fillStyle = [Y, SKY, AMB, "#fff"][i % 4]; c.fillRect(600 + Math.cos(a) * d, 230 + Math.sin(a) * d * 0.6, 4, 4); } c.restore(); }
      flare(c, t, 120); vignette(c); brand(c);
    },
  };

  const BAT = [9.2, -2.2, 10, -0.2];
  const D4 = {
    id: "savings", group: "design", title: "Sunshine, battery and savings", dur: 12,
    blurb: "Watch a full day: the sun powers the home, fills the battery, the evening runs on stored energy, and the bill shrinks.",
    chapters: [[0, "Sunrise"], [3, "Battery charging"], [7.6, "Evening on the battery"], [9.6, "Your bill"]],
    draw(c, t) {
      const hour = lerp(6, 22, t / 12), sunUp = cl(Math.sin(((hour - 6) / 13) * PI)), night = cl((hour - 18) / 1.6);
      const g = c.createLinearGradient(0, 0, 0, VH);
      g.addColorStop(0, mix(mix("#3a7bd5", "#f08a4b", seg(hour, 16, 18.5)), "#050b1d", night)); g.addColorStop(0.65, mix(mix("#9fd0f5", "#ffc46b", seg(hour, 16, 18.5) + (1 - seg(hour, 6, 8)) * 0.8), "#101a3a", night));
      c.fillStyle = g; c.fillRect(0, 0, VW, VH);
      if (night > 0) { const r = rnd(9); c.fillStyle = "#fff"; for (let i = 0; i < 90; i++) { c.globalAlpha = night * (0.3 + r() * 0.7); c.fillRect(r() * VW, r() * 260, 1.6, 1.6); } c.globalAlpha = 1; }
      const sa = lerp(PI * 1.02, PI * 1.98, cl((hour - 6) / 13)), sx = 420 + Math.cos(sa) * 520, sy = 360 + Math.sin(sa) * 330;
      if (hour < 19.3) { c.save(); c.globalCompositeOperation = "lighter"; const sg = c.createRadialGradient(sx, sy, 0, sx, sy, 170); sg.addColorStop(0, "rgba(255,250,210,1)"); sg.addColorStop(0.12, "rgba(255,226,120,.9)"); sg.addColorStop(1, "rgba(255,170,40,0)"); c.fillStyle = sg; c.beginPath(); c.arc(sx, sy, 170, 0, 7); c.fill(); c.restore(); }
      c.fillStyle = mix("#6b8fb0", "#0c1530", night); c.beginPath(); c.moveTo(0, 270); for (let x = 0; x <= VW; x += 40) c.lineTo(x, 262 - Math.sin(x * 0.006) * 34 - Math.sin(x * 0.017) * 14); c.lineTo(VW, VH); c.lineTo(0, VH); c.fill();
      const cam = Cam({ a: 0.6, tilt: 0.5, zk: 0.92, s: 25, cx: 420, cy: 290 });
      ground(c, cam, -16, -12, 18, 12, "#4f8a45", night);
      tree(c, cam, -12.5, -7, 2.1, 5, night);
      const pole = cam.p(15, 7, 0), poleT = cam.p(15, 7, 7);
      c.strokeStyle = mix("#5b4636", "#1b1410", night); c.lineWidth = 4; c.beginPath(); c.moveTo(pole[0], pole[1]); c.lineTo(poleT[0], poleT[1]); c.stroke();
      const lvl = cl(seg(hour, 9, 15) - seg(hour, 18, 22) * 0.62);
      drawHouse(c, cam, HOME, { night, panels: HOME_PANELS, panelOpt: { glow: sunUp * 0.22 * (1 - night) } });
      box(c, cam, BAT[0], BAT[1], BAT[2], BAT[3], 0, 2.1, "#e9eef3");
      const bq = [[BAT[2] + 0.01, BAT[3] - 0.25, 0.25], [BAT[2] + 0.01, BAT[1] + 0.25, 0.25], [BAT[2] + 0.01, BAT[1] + 0.25, 0.25 + 1.6 * lvl], [BAT[2] + 0.01, BAT[3] - 0.25, 0.25 + 1.6 * lvl]];
      c.save(); c.shadowColor = "#22c55e"; c.shadowBlur = 18; quad(c, cam, bq, "#22c55e"); c.restore();
      const bp = cam.p(BAT[2], (BAT[1] + BAT[3]) / 2, 2.8); txt(c, Math.round(lvl * 100) + "%", bp[0] + 6, bp[1] - 6, 18, "#fff", 800, "center");
      tree(c, cam, -9, 10, 1.7, 4.4, night);
      const flows = [];
      if (sunUp > 0.15 && hour < 17.5) flows.push([[0, 3, HOME.R - 0.5], [0, 5.2, 1.6], Y]);
      if (hour > 9 && hour < 15.5) flows.push([[6, 2, HOME.z(6, 2)], [BAT[0], -1.2, 1.8], "#38e0ff"]);
      if (hour > 11 && hour < 14.5) flows.push([[4, 0, HOME.R], [15, 7, 7], "#ffffff"]);
      if (hour > 18) flows.push([[BAT[0], -1.2, 1.6], [6, 5.2, 1.4], "#4ade80"]);
      c.save(); c.globalCompositeOperation = "lighter";
      flows.forEach(([a, b, col]) => { const A = cam.p(...a), B = cam.p(...b), mx = (A[0] + B[0]) / 2, my = Math.min(A[1], B[1]) - 50;
        c.strokeStyle = col; c.globalAlpha = 0.25; c.lineWidth = 2; c.beginPath(); c.moveTo(A[0], A[1]); c.quadraticCurveTo(mx, my, B[0], B[1]); c.stroke(); c.globalAlpha = 1;
        for (let i = 0; i < 7; i++) { const k = (t * 0.7 + i / 7) % 1, x = (1 - k) * (1 - k) * A[0] + 2 * (1 - k) * k * mx + k * k * B[0], y = (1 - k) * (1 - k) * A[1] + 2 * (1 - k) * k * my + k * k * B[1];
          const gg = c.createRadialGradient(x, y, 0, x, y, 12); gg.addColorStop(0, col); gg.addColorStop(1, "rgba(0,0,0,0)"); c.fillStyle = gg; c.beginPath(); c.arc(x, y, 12, 0, 7); c.fill(); } });
      c.restore();
      const hh = Math.floor(hour), mm = Math.floor((hour % 1) * 60 / 15) * 15, am = hh < 12 ? "am" : "pm";
      glass(c, 30, 70, 250, 104, 1);
      txt(c, `${((hh + 11) % 12) + 1}:${String(mm).padStart(2, "0")} ${am}`, 52, 108, 36, "#fff", 800);
      txt(c, hour < 9 ? "Sun up: powering the home" : hour < 15.5 ? "Charging the battery" : hour < 18 ? "Battery full" : "Evening on the battery", 52, 146, 15, Y, 700);
      const ba = seg(t, 9.4, 10);
      glass(c, 840, 90, 330, 250, 0.85 + ba * 0.15);
      txt(c, "Your power bill", 864, 124, 22, "#fff", 700);
      const after = lerp(1, 0.25, io(seg(t, 2, 11)));
      [["Before solar", 1, "#ef6b6b"], ["With EasyLink", after, Y]].forEach(([l, v, col], i) => { txt(c, l, 864, 168 + i * 66, 15, "rgba(255,255,255,.72)", 600); rr(c, 864, 182 + i * 66, 282, 22, 11); c.fillStyle = "rgba(255,255,255,.08)"; c.fill(); c.save(); c.shadowColor = col; c.shadowBlur = 14; rr(c, 864, 182 + i * 66, 282 * v, 22, 11); c.fillStyle = col; c.fill(); c.restore(); });
      ["Rebates checked", "Battery sized"].forEach((s, i) => { const k = back(seg(t, 9.8 + i * 0.4, 10.4 + i * 0.4)); if (k <= 0) return; c.save(); c.globalAlpha = cl(k); rr(c, 864 + i * 146, 292 - (1 - cl(k)) * 16, 136, 30, 15); c.fillStyle = "rgba(34,197,94,.25)"; c.fill(); txt(c, "✓ " + s, 878 + i * 146, 307 - (1 - cl(k)) * 16, 14, "#c9f7d8", 700); c.restore(); });
      vignette(c); brand(c);
    },
  };

  /* ---------------- Customer Portal films ---------------- */
  const STN = [[-22, 6], [-11, -2], [0, 5], [11, -3], [22, 3]];
  const P1 = {
    id: "project", group: "portal", title: "Your project, step by step", dur: 12,
    blurb: "Follow your project from approved design to switch-on. Every milestone lights up in your portal, with dates and your installer.",
    chapters: [[0, "Design approved"], [2.2, "Deposit paid"], [4.4, "Installer assigned"], [6.6, "Install day"], [8.8, "Switched on"]],
    draw(c, t) {
      space(c, t, "#061224", "#102a44");
      const prog = cl(t / 8.8), cam = Cam({ a: 0.15, tilt: 0.48, zk: 0.9, s: 19, cx: 600 - lerp(-6, 6, io(prog)) * 10, cy: 300 });
      const g = c.createRadialGradient(600, 320, 50, 600, 320, 620); g.addColorStop(0, "rgba(10,206,245,.12)"); g.addColorStop(1, "rgba(10,206,245,0)"); c.fillStyle = g; c.fillRect(0, 0, VW, VH);
      c.strokeStyle = "rgba(10,206,245,.08)"; c.lineWidth = 1; for (let i = -30; i <= 30; i += 3) { const a = cam.p(i, -14), b = cam.p(i, 14); c.beginPath(); c.moveTo(a[0], a[1]); c.lineTo(b[0], b[1]); c.stroke(); const d = cam.p(-30, i * 0.5), e = cam.p(30, i * 0.5); c.beginPath(); c.moveTo(d[0], d[1]); c.lineTo(e[0], e[1]); c.stroke(); }
      const pts = []; for (let i = 0; i < STN.length - 1; i++) for (let k = 0; k <= 1; k += 0.05) { const a = STN[i], b = STN[i + 1]; pts.push([lerp(a[0], b[0], k), lerp(a[1], b[1], k) + Math.sin(k * PI) * 3 * (i % 2 ? 1 : -1)]); }
      c.save(); c.lineCap = "round";
      c.strokeStyle = "rgba(255,255,255,.12)"; c.lineWidth = 10; c.beginPath(); pts.forEach((p, i) => { const q = cam.p(p[0], p[1]); i ? c.lineTo(q[0], q[1]) : c.moveTo(q[0], q[1]); }); c.stroke();
      const lit = Math.floor(prog * (pts.length - 1));
      c.shadowColor = Y; c.shadowBlur = 20; c.strokeStyle = Y; c.lineWidth = 6; c.beginPath(); pts.slice(0, lit + 1).forEach((p, i) => { const q = cam.p(p[0], p[1]); i ? c.lineTo(q[0], q[1]) : c.moveTo(q[0], q[1]); }); c.stroke();
      const op = cam.p(...pts[lit]); const og = c.createRadialGradient(op[0], op[1], 0, op[0], op[1], 30); og.addColorStop(0, "#fff"); og.addColorStop(0.3, Y); og.addColorStop(1, "rgba(255,222,11,0)"); c.fillStyle = og; c.beginPath(); c.arc(op[0], op[1], 30, 0, 7); c.fill();
      c.restore();
      const icons = ["design", "pay", "van", "cal", "home"], names = ["Design approved", "Deposit paid", "Installer assigned", "Install day", "Switched on"];
      STN.forEach(([x, y], i) => {
        const on = prog >= i / 4 - 0.001, k = back(seg(t, (i / 4) * 8.8, (i / 4) * 8.8 + 0.6)), lift = on ? 1.2 * cl(k) : 0;
        const tile = [[x - 3, y - 3, lift], [x + 3, y - 3, lift], [x + 3, y + 3, lift], [x - 3, y + 3, lift]];
        if (on) { c.save(); c.shadowColor = Y; c.shadowBlur = 30; quad(c, cam, tile, "rgba(255,222,11,.18)", Y, 2); c.restore(); } else quad(c, cam, tile, "rgba(255,255,255,.05)", "rgba(255,255,255,.25)", 1);
        if (i === 4) { const H = House(2.6, 1.8, 1.2, 22, x, y); const hp = layout(H, ["N"], 0.9, 1.2, 0.06, 0.15); c.save(); c.translate(0, -lift * cam.o.s * 0.9); drawHouse(c, cam, H, { night: 0.8, lights: on ? 1 : 0, panels: hp, panelOpt: { glow: on ? 0.3 + 0.2 * Math.sin(t * 6) : 0 } }); c.restore(); }
        else {
          const p = cam.p(x, y, lift + 2.6); c.save(); c.translate(p[0], p[1] - 10); const s = on ? 1 + 0.08 * Math.sin(t * 4 + i) : 0.85; c.scale(s, s); c.globalAlpha = on ? 1 : 0.45;
          c.shadowColor = on ? Y : "transparent"; c.shadowBlur = 20; c.fillStyle = on ? Y : "rgba(255,255,255,.6)"; c.strokeStyle = on ? Y : "rgba(255,255,255,.6)"; c.lineWidth = 3;
          if (icons[i] === "design") { rr(c, -20, -26, 40, 50, 6); c.stroke(); c.beginPath(); c.moveTo(-12, 4); c.lineTo(0, -8); c.lineTo(12, 4); c.lineTo(12, 14); c.lineTo(-12, 14); c.closePath(); c.stroke(); }
          if (icons[i] === "pay") { rr(c, -28, -18, 56, 36, 6); c.stroke(); c.fillRect(-28, -8, 56, 7); }
          if (icons[i] === "van") { rr(c, -30, -16, 40, 26, 4); c.stroke(); c.beginPath(); c.moveTo(10, -6); c.lineTo(24, -6); c.lineTo(30, 4); c.lineTo(30, 10); c.lineTo(10, 10); c.stroke(); c.beginPath(); c.arc(-18, 14, 6, 0, 7); c.arc(20, 14, 6, 0, 7); c.fill(); }
          if (icons[i] === "cal") { rr(c, -24, -22, 48, 44, 6); c.stroke(); c.fillRect(-24, -22, 48, 10); txt(c, "25", 0, 6, 18, on ? Y : "#fff", 800, "center"); }
          c.restore();
        }
        const lp = cam.p(x, y + 3.2, 0); txt(c, names[i], lp[0], lp[1] + 18, 15, on ? "#fff" : "rgba(255,255,255,.5)", on ? 700 : 500, "center");
      });
      glass(c, 24, 66, 310, 112, 1);
      txt(c, "My project", 46, 96, 15, "rgba(255,255,255,.6)", 600);
      txt(c, "Day " + Math.round(25 * prog), 46, 132, 34, "#fff", 800);
      txt(c, "Average: about 25 days, order to installed", 46, 162, 13, "rgba(255,255,255,.6)", 500);
      const msgs = ["Your design is approved.", "Deposit received. Thank you!", "Your accredited installer is assigned.", "Install day booked. We'll remind you.", "Your system is on. Welcome to solar!"];
      const mi = Math.min(4, Math.floor(prog * 4 + 0.001));
      glass(c, 360, 420, 480, 52, 1);
      c.save(); c.shadowColor = Y; c.shadowBlur = 10; c.beginPath(); c.arc(388, 446, 9, 0, 7); c.fillStyle = Y; c.fill(); c.restore();
      txt(c, "EasyLink AI: " + msgs[mi], 408, 447, 16, "#fff", 600);
      if (t > 8.8) { c.save(); c.globalCompositeOperation = "lighter"; const r = rnd(12); for (let b = 0; b < 3; b++) { const bx = 820 + b * 120, by = 120 + (b % 2) * 50, e = seg(t, 8.8 + b * 0.5, 10.6 + b * 0.5); if (e <= 0 || e >= 1) continue; for (let i = 0; i < 28; i++) { const a = (i / 28) * 6.28, d = out(e) * 70; c.fillStyle = [Y, SKY, AMB, "#ff6b6b"][(i + b) % 4]; c.globalAlpha = 1 - e; c.beginPath(); c.arc(bx + Math.cos(a) * d, by + Math.sin(a) * d + e * e * 30, 2.5, 0, 7); c.fill(); } } c.restore(); }
      flare(c, t, 240); vignette(c); brand(c);
    },
  };

  const AIIMG = new Image(); AIIMG.onload = () => window.dispatchEvent(new Event("elai-ready")); AIIMG.src = "/images/customers/ai-icon.webp";
  function orb(c, x, y, r, t, talk) {
    c.save(); c.globalCompositeOperation = "lighter";
    const h = c.createRadialGradient(x, y, r * 0.2, x, y, r * 2.6); h.addColorStop(0, "rgba(10,206,245,.35)"); h.addColorStop(1, "rgba(10,206,245,0)"); c.fillStyle = h; c.beginPath(); c.arc(x, y, r * 2.6, 0, 7); c.fill();
    for (let i = 0; i < 3; i++) { c.save(); c.translate(x, y); c.rotate(t * (0.6 + i * 0.3) * (i % 2 ? -1 : 1)); c.scale(1, 0.32 + i * 0.12); c.strokeStyle = [SKY, Y, "#a78bfa"][i]; c.globalAlpha = 0.7; c.lineWidth = 2; c.setLineDash([30, 14]); c.beginPath(); c.arc(0, 0, r * (1.35 + i * 0.22), 0, 7); c.stroke(); c.restore(); }
    if (talk > 0) { for (let i = 0; i < 48; i++) { const a = (i / 48) * 6.28, v = (0.3 + 0.7 * Math.abs(Math.sin(t * 9 + i * 0.7) * Math.sin(t * 3 + i))) * talk; c.strokeStyle = i % 2 ? SKY : Y; c.globalAlpha = 0.8; c.lineWidth = 3; c.beginPath(); c.moveTo(x + Math.cos(a) * r * 1.08, y + Math.sin(a) * r * 1.08); c.lineTo(x + Math.cos(a) * r * (1.08 + v * 0.55), y + Math.sin(a) * r * (1.08 + v * 0.55)); c.stroke(); } }
    c.restore();
    const g = c.createRadialGradient(x - r * 0.35, y - r * 0.4, r * 0.1, x, y, r); g.addColorStop(0, "#ffffff"); g.addColorStop(0.25, "#8be9ff"); g.addColorStop(0.7, "#0a6fb0"); g.addColorStop(1, "#061a3a");
    c.fillStyle = g; c.beginPath(); c.arc(x, y, r * (1 + 0.03 * Math.sin(t * 4)), 0, 7); c.fill();
    if (AIIMG.complete && AIIMG.naturalWidth) {
      const h = r * 1.85 * (1 + 0.04 * Math.sin(t * 4)), w = h * AIIMG.naturalWidth / AIIMG.naturalHeight;
      c.save(); c.shadowColor = "rgba(255,222,11,.75)"; c.shadowBlur = 28; c.drawImage(AIIMG, x - w / 2, y - h * 0.52, w, h); c.restore();
    }
  }
  const P2 = {
    id: "coach", group: "portal", title: "EasyLink AI energy coach", dur: 12,
    blurb: "Ask by voice or chat. The coach reads your panels and battery live and tells you the best time to run the dishwasher or charge the car.",
    chapters: [[0, "Ask a question"], [3, "EasyLink AI answers"], [7.4, "Live energy view"]],
    draw(c, t) {
      space(c, t, "#060c22", "#141a44");
      const talk = t > 3 && t < 6.8 ? 1 : t > 0.4 && t < 2.2 ? 0.35 : 0;
      orb(c, 210, 250, 74, t, talk);
      txt(c, talk === 1 ? "Speaking…" : talk ? "Listening…" : "EasyLink AI", 210, 420, 16, talk ? Y : "rgba(255,255,255,.75)", 700, "center");
      const q = "Should I run the dishwasher now?", qn = Math.floor(seg(t, 0.4, 2) * q.length);
      if (qn > 0) { c.save(); c.shadowColor = SKY; c.shadowBlur = 20; rr(c, 400, 70, 360, 50, 22); c.fillStyle = "rgba(5,175,209,.9)"; c.fill(); c.restore(); txt(c, q.slice(0, qn), 422, 96, 17, "#fff", 700); }
      if (t > 2.2 && t < 3.1) for (let i = 0; i < 3; i++) { c.fillStyle = "#cbd5e1"; c.beginPath(); c.arc(430 + i * 18, 160 + Math.sin(t * 12 + i) * 4, 6, 0, 7); c.fill(); }
      const a = "Yes. Your panels are making more than the house is using and the battery is full. Run it now, before 3 pm.";
      const an = Math.floor(seg(t, 3, 6.4) * a.length);
      if (an > 0) {
        glass(c, 400, 138, 380, 132, 1);
        const words = a.slice(0, an).split(" "); let line = "", y = 168;
        words.forEach((w) => { if ((line + w).length > 38) { txt(c, line, 422, y, 17, "#fff", 500); line = ""; y += 26; } line += w + " "; }); txt(c, line, 422, y, 17, "#fff", 500);
      }
      const tipA = seg(t, 7.4, 8);
      if (tipA > 0) { c.save(); c.globalAlpha = tipA; rr(c, 400, 290 + (1 - tipA) * 20, 380, 92, 18); c.fillStyle = "rgba(255,222,11,.14)"; c.fill(); c.strokeStyle = "rgba(255,222,11,.6)"; c.stroke(); txt(c, "Tip for this week", 422, 318 + (1 - tipA) * 20, 14, Y, 700); txt(c, "Charge the car after 10 am on sunny days.", 422, 348 + (1 - tipA) * 20, 16, "#fff", 600); c.restore(); }
      glass(c, 810, 70, 360, 330, 1);
      txt(c, "Today, live", 832, 102, 18, "#fff", 700);
      const X0 = 832, X1 = 1148, Yb = 360, Hh = 210, k = seg(t, 0.8, 9);
      c.save(); c.beginPath(); c.rect(X0, 110, (X1 - X0) * k, 260); c.clip();
      c.beginPath(); c.moveTo(X0, Yb); for (let x = 0; x <= 1.001; x += 0.02) c.lineTo(lerp(X0, X1, x), Yb - Math.max(0, Math.sin(((x - 0.22) * PI) / 0.56)) * Hh); c.lineTo(X1, Yb); c.closePath();
      const sg = c.createLinearGradient(0, Yb - Hh, 0, Yb); sg.addColorStop(0, "rgba(255,222,11,.85)"); sg.addColorStop(1, "rgba(255,222,11,.05)"); c.fillStyle = sg; c.fill();
      c.shadowColor = SKY; c.shadowBlur = 12; c.beginPath(); for (let x = 0; x <= 1.001; x += 0.02) { const u = 0.22 + 0.3 * Math.exp(-Math.pow((x - 0.3) / 0.07, 2)) + 0.55 * Math.exp(-Math.pow((x - 0.8) / 0.08, 2)) + (x > 0.5 && t > 8 ? 0.25 * Math.exp(-Math.pow((x - 0.53) / 0.03, 2)) : 0); const px = lerp(X0, X1, x), py = Yb - u * Hh * 0.9; x ? c.lineTo(px, py) : c.moveTo(px, py); }
      c.strokeStyle = SKY; c.lineWidth = 3; c.stroke(); c.restore();
      txt(c, "● Solar", 832, 386, 13, Y, 700); txt(c, "● Home use", 904, 386, 13, SKY, 700);
      if (t > 7.4) { const nx = lerp(X0, X1, 0.53); c.strokeStyle = "rgba(255,255,255,.45)"; c.setLineDash([4, 4]); c.beginPath(); c.moveTo(nx, 120); c.lineTo(nx, Yb); c.stroke(); c.setLineDash([]); rr(c, nx - 26, 112, 52, 22, 11); c.fillStyle = "#fff"; c.fill(); txt(c, "Now", nx, 123, 12, INK, 800, "center"); }
      const da = seg(t, 8.2, 8.8);
      if (da > 0) { c.save(); c.globalAlpha = da; c.shadowColor = "#22c55e"; c.shadowBlur = 24; rr(c, 830, 416, 340, 50, 16); c.fillStyle = "rgba(22,162,73,.9)"; c.fill(); c.restore(); c.save(); c.globalAlpha = da; txt(c, "✓ Dishwasher running on sunshine", 1000, 441, 16, "#fff", 700, "center"); c.restore(); }
      flare(c, t, 250); vignette(c); brand(c);
    },
  };

  /* Drone cleaning: real footage (window.ELVID) with animated booking HUD. */
  const P3 = {
    id: "care", group: "portal", title: "Drone cleaning, booked in a tap", dur: 12, video: true,
    blurb: "A drone washes your panels with a gentle spray while nobody climbs on the roof. Book it in your portal in a few taps.",
    chapters: [[0, "Drone cleaning"], [4, "Book in a tap"], [8.6, "Panels sparkling"]],
    draw(c, t) {
      const v = window.ELVID;
      if (v && v.readyState >= 2) { const vw = v.videoWidth, vh = v.videoHeight, s = Math.max(VW / vw, VH / vh); c.drawImage(v, (VW - vw * s) / 2, (VH - vh * s) / 2, vw * s, vh * s); }
      else { space(c, t, "#0b2a44", "#14405e"); txt(c, "Loading footage…", VW / 2, VH / 2, 18, "#fff", 600, "center"); }
      const g = c.createLinearGradient(0, 0, VW, 0); g.addColorStop(0, "rgba(4,12,26,.65)"); g.addColorStop(0.45, "rgba(4,12,26,0)"); g.addColorStop(0.7, "rgba(4,12,26,0)"); g.addColorStop(1, "rgba(4,12,26,.6)"); c.fillStyle = g; c.fillRect(0, 0, VW, VH);
      const ta = seg(t, 0.2, 0.8) * (1 - seg(t, 3.8, 4.3));
      if (ta > 0) {
        c.save(); c.globalAlpha = ta; txt(c, "Drone panel cleaning", 40, 110, 40, "#fff", 800);
        ["Gentle water spray", "Nobody on your roof", "More sun reaches the cells"].forEach((s, i) => { const k = seg(t, 0.8 + i * 0.5, 1.2 + i * 0.5); c.globalAlpha = ta * k; rr(c, 40, 140 + i * 46 + (1 - k) * 10, 260, 36, 18); c.fillStyle = "rgba(255,255,255,.14)"; c.fill(); c.fillStyle = Y; c.beginPath(); c.arc(60, 158 + i * 46 + (1 - k) * 10, 6, 0, 7); c.fill(); txt(c, s, 76, 159 + i * 46 + (1 - k) * 10, 16, "#fff", 600); });
        c.restore();
      }
      const bk = out(seg(t, 4, 4.7)) * (1 - seg(t, 8.8, 9.3));
      if (bk > 0) {
        const x = 840 + (1 - bk) * 80; glass(c, x, 60, 330, 360, bk, SKY);
        c.save(); c.globalAlpha = bk;
        txt(c, "Book a drone clean", x + 24, 96, 22, "#fff", 800); txt(c, "Choose a day", x + 24, 128, 14, "rgba(255,255,255,.6)", 600);
        const days = ["Mon", "Tue", "Wed", "Thu", "Fri"], sel = t > 5.9;
        days.forEach((d, i) => { const on = sel && i === 3; rr(c, x + 24 + i * 58, 144, 50, 60, 12); c.fillStyle = on ? Y : "rgba(255,255,255,.1)"; c.fill(); txt(c, d, x + 49 + i * 58, 164, 13, on ? INK : "rgba(255,255,255,.7)", 700, "center"); txt(c, String(14 + i), x + 49 + i * 58, 186, 18, on ? INK : "#fff", 800, "center"); });
        txt(c, "Time", x + 24, 226, 14, "rgba(255,255,255,.6)", 600);
        ["8 am", "10 am", "1 pm"].forEach((h, i) => { const on = t > 6.7 && i === 0; rr(c, x + 24 + i * 96, 240, 86, 38, 12); c.fillStyle = on ? Y : "rgba(255,255,255,.1)"; c.fill(); txt(c, h, x + 67 + i * 96, 260, 15, on ? INK : "#fff", 700, "center"); });
        const done = t > 7.6, press = t > 7.3 && t < 7.6;
        c.save(); c.shadowColor = done ? "#22c55e" : "#FF3C3C"; c.shadowBlur = 26; const bg = c.createLinearGradient(x + 24, 0, x + 306, 0); bg.addColorStop(0, "#5474EB"); bg.addColorStop(1, "#FF3C3C");
        rr(c, x + 24 + (press ? 3 : 0), 300, 282 - (press ? 6 : 0), 54, 14); c.fillStyle = done ? "#16a249" : bg; c.fill(); c.restore();
        txt(c, done ? "✓ Booked · Thu 8 am" : "Confirm booking", x + 165, 328, 18, "#fff", 800, "center");
        txt(c, "Confirmation and reminder by email", x + 165, 384, 13, "rgba(255,255,255,.6)", 500, "center");
        c.restore();
        const tgt = t < 6.2 ? [x + 223, 176] : t < 7 ? [x + 67, 260] : [x + 165, 328], from = t < 6.2 ? [1180, 480] : t < 7 ? [x + 223, 176] : [x + 67, 260], st = t < 6.2 ? 5 : t < 7 ? 6.2 : 7;
        const k = io(seg(t, st, st + 0.7)); pointer(c, lerp(from[0], tgt[0], k), lerp(from[1], tgt[1], k), (t > 5.8 && t < 6.1) || (t > 6.6 && t < 6.9) || press);
      }
      const ea = out(seg(t, 9, 9.6));
      if (ea > 0) {
        c.save(); c.globalCompositeOperation = "lighter"; const r = rnd(4); for (let i = 0; i < 26; i++) { const x = 300 + r() * 700, y = 90 + r() * 220, tw = Math.max(0, Math.sin(t * 6 + i * 1.7)); c.globalAlpha = ea * tw; c.fillStyle = "#fff"; c.beginPath(); c.moveTo(x, y - 8); c.lineTo(x + 2, y); c.lineTo(x, y + 8); c.lineTo(x - 2, y); c.closePath(); c.fill(); c.beginPath(); c.moveTo(x - 8, y); c.lineTo(x, y + 2); c.lineTo(x + 8, y); c.lineTo(x, y - 2); c.closePath(); c.fill(); } c.restore();
        glass(c, 330, 400, 540, 64, ea, Y);
        c.save(); c.globalAlpha = ea; txt(c, "✓ Panels clean · visit notes in your customer portal", 600, 433, 17, "#fff", 700, "center"); c.restore();
      }
      vignette(c); brand(c);
    },
  };

  return { list: [D1, D2, D3, D4, P1, P2, P3], VW, VH, geo: { Cam, House, layout, drawHouse, ground, tree, box, panel } };
}

export function initCustomerRedesign(root: HTMLElement): () => void {
let alive = true;
const obs = [], winL = [];
class IO extends IntersectionObserver { constructor(a, b) { super(a, b); obs.push(this); } }
class RO extends ResizeObserver { constructor(a) { super(a); obs.push(this); } }
const RAF = (fn) => (alive ? requestAnimationFrame(fn) : 0);
const on = (t, fn, o) => { addEventListener(t, fn, o); winL.push([t, fn, o]); };
const ELFILMS = createFilms();

const RM = matchMedia("(prefers-reduced-motion: reduce)").matches;
const $ = (s) => root.querySelector(s);
const esc = (s) => String(s).replace(/[&<>"']/g, (m) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[m]));
const NS = "http://www.w3.org/2000/svg";
const el = (tag, attrs, parent) => { const e = document.createElementNS(NS, tag); for (const k in attrs) e.setAttribute(k, attrs[k]); if (parent) parent.appendChild(e); return e; };
const cl = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x));
const seg = (t, a, b) => cl((t - a) / (b - a));
const io = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);

const CATS = [["Solar Panels", "solar-panels"], ["Batteries", "batteries"], ["Inverters", "inverters"], ["EV Chargers", "ev-chargers"], ["Heat Pumps", "heat-pumps"], ["Emergency Backup", "emergency"], ["Outdoor Power", "outdoor"], ["Portables", "portables2"]];

/* ---------- Reveal on scroll ---------- */
const revIO = new IO((es) => es.forEach((e) => { if (e.isIntersecting) { e.target.classList.add("in"); revIO.unobserve(e.target); } }), { threshold: 0.12 });
root.querySelectorAll(".reveal").forEach((n) => revIO.observe(n));

/* ---------- EasyLink AI 3D scene (hero console + bento tile) ---------- */
const G = ELFILMS.geo;
const HH = G.House(8.5, 5.2, 2.8, 22), HP = G.layout(HH, ["N", "E", "W"]);
let sd = 7; const rr0 = () => ((sd = (sd * 16807) % 2147483647) / 2147483647);
const HPJ = HP.map((p, i) => ({ ...p, jx: (rr0() - 0.5) * 0.7, jy: (rr0() - 0.5) * 0.5, rot: (rr0() - 0.5) * 0.35, at: 4 + (i / HP.length) * 4.2 }));
const PT = []; for (let x = -9; x <= 9; x += 0.8) for (let y = -5.7; y <= 5.7; y += 0.8) PT.push([x, y]);
function scene(cv, hooks, zoom = 1) {
  const c = cv.getContext("2d"); let vis = true, W = 0, H = 0, t0 = performance.now();
  const fit = () => { const r = cv.getBoundingClientRect(), d = Math.min(devicePixelRatio || 1, 2); W = r.width; H = r.height; cv.width = Math.round(W * d); cv.height = Math.round(H * d); c.setTransform(d, 0, 0, d, 0, 0); };
  new RO(fit).observe(cv); new IO((e) => (vis = e[0].isIntersecting)).observe(cv); fit();
  function f(now) {
    const t = RM ? 11 : ((now - t0) / 1000) % 14;
    if (vis && W) {
      const g = c.createLinearGradient(0, 0, 0, H); g.addColorStop(0, "#0b1f33"); g.addColorStop(1, "#143a4a"); c.fillStyle = g; c.fillRect(0, 0, W, H);
      const cam = G.Cam({ a: 0.55 + Math.sin(t * 0.25) * 0.1, tilt: 0.5, zk: 0.92, s: (W / 27) * zoom, cx: W * 0.5, cy: H * 0.56 });
      G.ground(c, cam, -16, -12, 16, 12, "#3f7140");
      G.tree(c, cam, -12, -6.5, 2, 5); G.tree(c, cam, 12, -7, 1.8, 4.6);
      const bk = io(seg(t, 8.6, 10)), sheen = t > 10.2 ? (W * 0.1 + seg(t, 10.2, 12.4) * W * 0.9) : null, out = 1 - seg(t, 13.3, 14);
      let n = 0;
      const ps = HPJ.map((p) => { const k = seg(t, p.at, p.at + 0.6); if (k > 0) n++; return { ...p, draw: k > 0 && out > 0, o: { a: Math.min(1, k * 3) * out, lift: (1 - (1 - Math.pow(1 - k, 3))) * 12, jx: p.jx * (1 - bk), jy: p.jy * (1 - bk), rot: p.rot * (1 - bk), sheen } }; });
      const faces = Math.min(4, Math.floor(seg(t, 0.8, 3.6) * 4 + 0.01));
      G.drawHouse(c, cam, HH, { panels: ps, stroke: { N: seg(t, 0.8, 1.5), E: seg(t, 1.5, 2.2), W: seg(t, 2.2, 2.9), S: seg(t, 2.9, 3.6) } });
      G.tree(c, cam, -10, 9, 1.7, 4.4);
      if (t > 0.6 && t < 4) {
        const sx = -10.5 + seg(t, 0.6, 3.8) * 21; c.save(); c.globalCompositeOperation = "lighter";
        PT.forEach(([x, y]) => { if (x > sx) return; const p = cam.p(x, y, HH.z(x, y) + 0.05); c.fillStyle = "rgba(10,206,245,.8)"; c.fillRect(p[0] - 1, p[1] - 1, 2.2, 2.2); });
        c.strokeStyle = "#b4f5ff"; c.lineWidth = 2; c.shadowColor = "#0ACEF5"; c.shadowBlur = 14; c.beginPath();
        for (let y = -5.7; y <= 5.71; y += 0.3) { const p = cam.p(sx, y, HH.z(sx, y) + 0.05); y === -5.7 ? c.moveTo(p[0], p[1]) : c.lineTo(p[0], p[1]); } c.stroke(); c.restore();
      }
      if (t > 8.5 && t < 10) { const r = seg(t, 8.5, 10), p = cam.p(0, 1, HH.R); c.save(); c.strokeStyle = `rgba(255,222,11,${1 - r})`; c.lineWidth = 4 * (1 - r) + 1; c.shadowColor = "#FFDE0B"; c.shadowBlur = 24; c.beginPath(); c.ellipse(p[0], p[1] + 10, 20 + r * W * 0.4, (20 + r * W * 0.4) * 0.45, 0, 0, 7); c.stroke(); c.restore(); }
      hooks && hooks(t, faces, Math.round(n * out));
    }
    if (!RM) RAF(f);
  }
  RAF(f);
}
const stages = [[0, "Reading roof", "Scanning <b>12 Wattle Street, Sydney</b> in 3D…"], [3.8, "Placing panels", "Landing panels on the sunniest faces…"], [8.5, "Beautify Design", "Lining panels up into neat, even rows…"], [10, "Design ready", ""]];
let lastStage = -1;
const startScenes = () => {
  scene($("#hcv"), (t, faces, n) => {
    $("#hf").textContent = faces; $("#hp").textContent = n; $("#hk").textContent = (n * 0.44).toFixed(2) + " kW";
    let si = 0; stages.forEach((s, i) => { if (t >= s[0]) si = i; });
    if (si !== lastStage) { lastStage = si; $("#hstage").textContent = stages[si][1]; $("#hs").innerHTML = si === 3 ? `Design ready: <b>${HP.length} panels, ${(HP.length * 0.44).toFixed(2)} kW</b> with compatible battery options` : stages[si][2]; }
  });
  scene($("#bigcv"), null, 0.95);
};
/* ---------- Steps progress line ---------- */
const steps = $("#steps"), fill = $("#sfill"), stepEls = [...steps.querySelectorAll(".step")];
function stepProg() {
  const r = steps.getBoundingClientRect(), vh = innerHeight;
  const k = cl((vh * 0.65 - r.top) / (r.height - 60));
  fill.style.height = (r.height - 60) * k + "px";
  stepEls.forEach((s, i) => s.classList.toggle("lit", k >= i / (stepEls.length - 1) - 0.02));
}
on("scroll", stepProg, { passive: true }); stepProg();

/* ---------- Films theatre: one full-width cinemascope screen, all 7 films ---------- */
const FL = ELFILMS.list, VW = ELFILMS.VW, VH = ELFILMS.VH;
const stage = $("#stage"), sctx = stage.getContext("2d"), vid = $("#elvid"), screenEl = $("#screen"); window.ELVID = vid;
let cur = 0, ft = 0, playing = !RM, stageVisible = false, lastNow = 0;
function fitStage() { const r = stage.getBoundingClientRect(), d = Math.min(devicePixelRatio || 1, 2); stage.width = Math.round(r.width * d); stage.height = Math.round(r.height * d); }
new RO(fitStage).observe(stage);
new IO((es) => (stageVisible = es[0].isIntersecting)).observe(stage);
const fmt = (s) => `0:${String(Math.floor(s)).padStart(2, "0")}`;
function setFilm(i, play = true) {
  cur = (i + FL.length) % FL.length; ft = 0; const f = FL[cur];
  $("#ftitle").textContent = f.title;
  $("#prog").innerHTML = f.chapters.map((c) => `<button type="button" data-t="${c[0]}" title="${esc(c[1])}" aria-label="Jump to ${esc(c[1])}"><i></i></button>`).join("");
  root.querySelectorAll(".fcard").forEach((b) => b.setAttribute("aria-current", +b.dataset.i === cur));
  if (f.video) { try { vid.currentTime = 0; } catch (e) {} }
  setPlay(play ? true : playing);
  if (RM) ft = f.dur * 0.62;
  screenEl.classList.remove("switch"); void screenEl.offsetWidth; if (!RM) screenEl.classList.add("switch");
  render(true);
}
function setPlay(p) { playing = p; if (FL[cur] && FL[cur].video && p && stageVisible) vid.play().catch(() => {}); else vid.pause(); $("#pp").setAttribute("aria-label", p ? "Pause" : "Play"); $("#ppi").innerHTML = p ? '<path d="M7 5h4v14H7zM13 5h4v14h-4z"/>' : '<path d="M7 4l13 8-13 8z"/>'; }
function render(force) {
  const f = FL[cur];
  if (stage.width && (stageVisible || force)) { sctx.setTransform(stage.width / VW, 0, 0, stage.height / VH, 0, 0); f.draw(sctx, ft); }
  const ch = f.chapters, bars = $("#prog").children;
  ch.forEach((c, j) => { const end = j + 1 < ch.length ? ch[j + 1][0] : f.dur; bars[j].querySelector("i").style.width = cl((ft - c[0]) / (end - c[0])) * 100 + "%"; });
  let ci = 0; ch.forEach((c, j) => { if (ft >= c[0]) ci = j; });
  const cap = $("#cap"); if (cap.textContent !== ch[ci][1]) cap.textContent = ch[ci][1];
  $("#ftime").textContent = `${fmt(ft)} / ${fmt(f.dur)}`;
}
function loop(now) {
  const dt = Math.min(0.05, (now - (lastNow || now)) / 1000); lastNow = now;
  if (FL[cur].video) {
    if (playing && stageVisible && vid.paused) vid.play().catch(() => {}); if ((!playing || !stageVisible) && !vid.paused) vid.pause();
    if (playing && stageVisible) { const vt = vid.currentTime; if (vt + 0.5 < ft) ft = FL[cur].dur; else ft = Math.max(ft, vt); if (vid.paused) ft += dt; }
    if (ft >= FL[cur].dur - 0.06) setFilm(cur + 1);
  } else if (playing && stageVisible) { ft += dt; if (ft >= FL[cur].dur) setFilm(cur + 1); }
  render(); RAF(loop);
}
$("#pp").onclick = () => setPlay(!playing);
$("#fprev").onclick = () => setFilm(cur - 1);
$("#fnext").onclick = () => setFilm(cur + 1);
$("#ffs").onclick = () => { try { document.fullscreenElement ? document.exitFullscreen() : screenEl.requestFullscreen().catch(() => {}); } catch (e) {} };
$("#prog").onclick = (e) => { const b = e.target.closest("button"); if (b) { ft = +b.dataset.t + 0.01; if (FL[cur].video) try { vid.currentTime = ft; } catch (x) {} render(true); } };
$("#lights").onclick = (e) => { const on = document.body.classList.toggle("elc-lights-off"); e.currentTarget.setAttribute("aria-pressed", on); e.currentTarget.textContent = on ? "Lights on" : "Dim the lights"; };
function buildReel() {
  $("#reel").innerHTML = FL.map((f, i) => `<button type="button" role="listitem" class="fcard" data-i="${i}" aria-current="${i === cur}"><span class="fglare"></span><span class="fthumb"><canvas width="478" height="200"></canvas></span><strong>${esc(f.title)}</strong><small>${f.group === "design" ? "Design Platform" : "Customer Portal"} · 0:${f.dur}</small></button>`).join("");
  root.querySelectorAll(".fcard").forEach((b) => {
    const i = +b.dataset.i, cv = b.querySelector("canvas"), c = cv.getContext("2d");
    c.setTransform(cv.width / VW, 0, 0, cv.height / VH, 0, 0);
    const still = () => FL[i].draw(c, FL[i].dur * 0.66); still();
    let raf = 0, h0 = 0;
    const anim = (n) => { FL[i].draw(c, ((n - h0) / 1000 + 3) % FL[i].dur); raf = RAF(anim); };
    b.onmouseenter = () => { if (RM) return; h0 = performance.now(); raf = RAF(anim); };
    b.onmouseleave = () => { cancelAnimationFrame(raf); still(); b.style.transform = ""; };
    b.onpointermove = (e) => { if (RM) return; const r = b.getBoundingClientRect(), x = (e.clientX - r.left) / r.width, y = (e.clientY - r.top) / r.height; b.style.setProperty("--gx", x * 100 + "%"); b.style.setProperty("--gy", y * 100 + "%"); b.style.transform = `translateY(${b.getAttribute("aria-current") === "true" ? -8 : -4}px) rotateX(${(0.5 - y) * 12}deg) rotateY(${(x - 0.5) * 14}deg)`; };
    if (FL[i].video) vid.addEventListener("loadeddata", still, { once: true });
    b.onclick = () => { setFilm(i); screenEl.scrollIntoView({ behavior: RM ? "auto" : "smooth", block: "center" }); };
  });
}
/* gold circuit background */
{
  const cv = $("#thBg"), c = cv.getContext("2d"); let W = 0, H = 0, vis = false, lines = [];
  const fit = () => { const r = cv.getBoundingClientRect(), d = Math.min(devicePixelRatio || 1, 1.5); W = r.width; H = r.height; cv.width = W * d; cv.height = H * d; c.setTransform(d, 0, 0, d, 0, 0);
    let s = 11; const R = () => ((s = (s * 16807) % 2147483647) / 2147483647); lines = [];
    for (let i = 0; i < 34; i++) { let x = R() * W, y = R() * H; const p = [[x, y]]; for (let k = 0; k < 4; k++) { if (k % 2) y += (R() - 0.5) * 260; else x += (R() - 0.5) * 360; p.push([x, y]); } lines.push({ p, o: R(), sp: 0.04 + R() * 0.06 }); } };
  new RO(fit).observe(cv); new IO((e) => (vis = e[0].isIntersecting)).observe(cv);
  const f = (n) => {
    if (vis && W) {
      c.clearRect(0, 0, W, H); c.lineWidth = 1;
      lines.forEach((l) => {
        c.strokeStyle = "rgba(255,190,80,.10)"; c.beginPath(); l.p.forEach((q, i) => (i ? c.lineTo(q[0], q[1]) : c.moveTo(q[0], q[1]))); c.stroke();
        l.p.forEach((q) => { c.fillStyle = "rgba(255,200,100,.22)"; c.fillRect(q[0] - 1.5, q[1] - 1.5, 3, 3); });
        const segs = l.p.length - 1, k = ((n / 1000) * l.sp + l.o) % 1 * segs, si = Math.floor(k), u = k - si, a = l.p[si], b = l.p[si + 1];
        const x = a[0] + (b[0] - a[0]) * u, y = a[1] + (b[1] - a[1]) * u, g = c.createRadialGradient(x, y, 0, x, y, 14);
        g.addColorStop(0, "rgba(255,230,150,.9)"); g.addColorStop(1, "rgba(255,170,40,0)"); c.fillStyle = g; c.beginPath(); c.arc(x, y, 14, 0, 7); c.fill();
      });
    }
    if (!RM) RAF(f);
  };
  RAF(f);
}
on("elai-ready", () => { if ($("#reel").children.length) buildReel(); });
const startFilms = () => { startScenes(); fitStage(); setFilm(0, !RM); buildReel(); RAF(loop); };
document.fonts && document.fonts.ready ? document.fonts.ready.then(() => { if (alive) startFilms(); }) : startFilms();
$("#scope").addEventListener("keydown", (e) => {
  if (e.key === " ") { e.preventDefault(); setPlay(!playing); }
  if (e.key === "ArrowRight") setFilm(cur + 1); if (e.key === "ArrowLeft") setFilm(cur - 1);
});

/* ---------- Products ---------- */
$("#pg").innerHTML = CATS.map(([l, img]) => `<a class="pc reveal in" href="/products"><img src="/images/customers/p-${img}.webp" alt="${l}" loading="lazy"><span>${l}<i>→</i></span></a>`).join("");

/* ---------- BLUETTI ---------- */
const BT = ["Portable Power Station", "Home Battery Backup", "Alternator Charger", "Solar Generators"];
const BP = [["Elite 300 New", "Your Essential Home Backup", "2,400W | 3,014Wh | LiFePO4", "A$2,799", "b-elite300"], ["Elite 100 V2", "Camp Light. Backup Light", "1,800W | 1,024Wh | LiFePO4", "A$999", "b-elite100"], ["Elite 200 V2", "Top Efficiency, Minimal Waste", "2,600W | 2,073.6Wh | LiFePO4", "A$1,999", "b-elite200"]];
let bTab = 0;
function drawB() {
  $("#btabs").innerHTML = BT.map((t, i) => `<button role="tab" aria-selected="${i === bTab}" data-i="${i}">${t}</button>`).join("");
  let h;
  if (bTab === 0) h = BP.map(([n, s1, s2, p, img], i) => `<div class="bc" style="animation-delay:${i * 0.08}s"><div class="im"><img src="/images/customers/${img}.webp" alt="${n}" loading="lazy"></div><div class="bd"><h3>${n}</h3><div class="s1">${s1}</div><div class="s2">${s2}</div><div class="pr"><b>${p}</b><a class="buy" href="/bluetti">Buy Now</a></div></div></div>`).join("");
  else if (bTab === 1) h = `<div class="bc"><div class="im"><img src="/images/customers/bluetti-stack.webp" alt="BLUETTI EP2000 battery stack" loading="lazy"></div><div class="bd"><h3>EP2000 home battery</h3><div class="s1">Whole-home backup, three phase</div><div class="s2">Priced in your design</div><div class="pr"><b style="font-size:18px">Quote in minutes</b><a class="buy" href="/bluetti">View</a></div></div></div><div class="bc more"><h3 style="font-size:26px;margin:0">Size your BLUETTI battery with EasyLink AI</h3><p>The Design Platform matches battery capacity to your roof, your bill and your inverter, then prices it with installation.</p><a class="sd" href="/designs"><img src="/images/solarDesignLogo.png" alt="">Solar Design →</a></div>`;
  else h = `<div class="bc more" style="grid-column:1/-1"><h3 style="font-size:26px;margin:0">${BT[bTab]}</h3><p>See the full BLUETTI ${BT[bTab].toLowerCase()} range, with specs and prices, on our BLUETTI page.</p><a class="btn-blue" href="/bluetti">Shop BLUETTI</a></div>`;
  $("#bg3").innerHTML = h;
}
$("#btabs").onclick = (e) => { const b = e.target.closest("button"); if (b) { bTab = +b.dataset.i; drawB(); } };
drawB();

/* ---------- Video showcase: load when near ---------- */
const vv = $(".vs video");
new IO((es) => { if (es[0].isIntersecting) { if (!vv.src) vv.src = vv.dataset.src; if (!RM) vv.play().catch(() => {}); } else vv.pause(); }, { rootMargin: "200px" }).observe(vv);

/* ---------- Solar maintenance: drone video + booking ---------- */
const mtv = $("#mtv");
new IO((es) => { if (es[0].isIntersecting) { if (!mtv.src) mtv.src = mtv.dataset.src; if (!RM) mtv.play().catch(() => {}); } else mtv.pause(); }, { rootMargin: "200px" }).observe(mtv);
{
  const days = [], d = new Date(); d.setDate(d.getDate() + 1);
  while (days.length < 5) { if (d.getDay() % 6) days.push(new Date(d)); d.setDate(d.getDate() + 1); }
  $("#bdays").innerHTML = days.map((x, i) => `<button type="button" class="ch" aria-pressed="${i === 1}">${x.toLocaleDateString("en-AU", { weekday: "short" })}<small>${x.getDate()} ${x.toLocaleDateString("en-AU", { month: "short" })}</small></button>`).join("");
  const pick = (box) => box.addEventListener("click", (e) => { const b = e.target.closest("button"); if (!b) return; box.querySelectorAll("button").forEach((x) => x.setAttribute("aria-pressed", x === b)); sum(); });
  ["#bopts", "#bdays", "#btimes"].forEach((s) => pick($(s)));
  const sum = () => { const g = (s) => $(s + " [aria-pressed=true]"); const o = g("#bopts").firstChild.textContent, dd = g("#bdays").innerText.replace("\n", " "), tt = g("#btimes").textContent; $("#bfine").textContent = `${o}, ${dd}, ${tt}. Next, pick a free time and confirm on our booking page.`; $("#bgo").href = "/book?kind=SERVICE&note=" + encodeURIComponent(`Drone panel cleaning: ${o.toLowerCase()}. Preferred ${dd}, ${tt}.`); };
  sum(); $("#bookf").addEventListener("submit", (e) => e.preventDefault());
}
revIO.observe($(".ep2"));

/* ---------- Technology table ---------- */
const TF = [["Instant Solar Designs", 1, 0], ["Transparent Pricing", 1, 0], ["System Customizations", 1, 0], ["Premium Equipment", 1, 0], ["Aggressive Phone Calls", 0, 1]];
const ic = (v, comp) => v ? (comp ? '<i class="ic warn" title="Warning">!</i>' : '<i class="ic ok" title="Yes">✓</i>') : '<i class="ic no" title="No">✕</i>';
$("#tbl").innerHTML = `<div class="r h"><span>Features</span><span>EasyLink Solar</span><span>Competitors</span></div>` + TF.map(([n, a, b]) => `<div class="r"><span>${n}</span><span>${ic(a)}</span><span>${ic(b, 1)}</span></div>`).join("");


return () => {
  alive = false;
  obs.forEach((o) => o.disconnect());
  winL.forEach(([t, fn, o]) => removeEventListener(t, fn, o));
  document.body.classList.remove("elc-lights-off");
  try { root.querySelectorAll("video").forEach((v) => v.pause()); } catch (e) {}
  try { if (document.fullscreenElement) document.exitFullscreen(); } catch (e) {}
  delete window.ELVID;
};
}
