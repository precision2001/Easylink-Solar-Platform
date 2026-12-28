/* eslint-disable */
/**
 * The six installation types as photorealistic 3D sites on a circuit board.
 *
 * Buildings are modelled in Blender; their light and shadows are calculated
 * there and stored as one day and one night image per site
 * (public/3d/installation-types). Written for three.js r147: a newer version
 * changes colour handling and light strength, so check the look before upgrading.
 *
 * Credits for the models and materials: public/3d/installation-types/credits.txt
 */
import * as T from "three";

export function createInstallationWorld(o) {
  const { canvas, root, stage, labels } = o;
  const still = matchMedia('(prefers-reduced-motion: reduce)');
  const R = new T.WebGLRenderer({ canvas, antialias: true, alpha: true });
  R.outputEncoding = T.sRGBEncoding;
  R.toneMapping = T.ACESFilmicToneMapping;
  R.toneMappingExposure = 1.15;
  T.ColorManagement.legacyMode = false; // hex colours are sRGB
  const S = new T.Scene(), cam = new T.PerspectiveCamera(24, 1, 1, 200);
  let seed = 7;
  const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
  const smooth = (v) => { v = clamp(v); return v * v * (3 - 2 * v); };
  const back = (v) => { v = clamp(v) - 1; return 1 + 2.2 * v * v * v + 1.2 * v * v; };

  /* ---------- materials ---------- */
  const envScene = new T.Scene();
  envScene.add(new T.Mesh(new T.SphereGeometry(20, 32, 16), new T.ShaderMaterial({
    side: T.BackSide,
    vertexShader: 'varying vec3 p;void main(){p=normalize(position);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader: 'varying vec3 p;void main(){vec3 c=mix(vec3(.01,.02,.06),vec3(.10,.22,.5),smoothstep(-.1,.9,p.y));c+=vec3(1.6,1.,.45)*smoothstep(.93,1.,dot(p,normalize(vec3(-.6,.6,-.5))));c+=vec3(.5,.8,1.2)*smoothstep(.9,1.,dot(p,normalize(vec3(.7,.5,.3))));gl_FragColor=vec4(c,1.);}'
  })));
  const pm = new T.PMREMGenerator(R);
  S.environment = pm.fromScene(envScene).texture;
  const mats = {};
  const mat = (c, r = 0.8, m = 0, e = 0) => mats[[c, r, m, e]] ||
    (mats[[c, r, m, e]] = new T.MeshStandardMaterial({ color: c, roughness: r, metalness: m, emissive: e ? c : 0, emissiveIntensity: e, envMapIntensity: 0.55 }));
  const tex = (w, h, draw) => {
    const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h);
    const t = new T.CanvasTexture(c); t.encoding = T.sRGBEncoding; t.anisotropy = 8; return t;
  };
  const glow = tex(256, 256, (g) => {
    const l = g.createRadialGradient(128, 128, 0, 128, 128, 128);
    l.addColorStop(0, 'rgba(255,255,255,1)'); l.addColorStop(0.07, 'rgba(255,250,232,1)'); l.addColorStop(0.17, 'rgba(255,214,130,.62)');
    l.addColorStop(0.45, 'rgba(255,160,30,.22)'); l.addColorStop(1, 'rgba(255,120,0,0)');
    g.fillStyle = l; g.fillRect(0, 0, 256, 256);
  });

  /* ---------- helpers ---------- */
  const put = (p, geo, m, x, y, z, shadow = true) => {
    const k = new T.Mesh(geo, m); k.position.set(x, y, z); k.castShadow = shadow; k.receiveShadow = true; p.add(k); return k;
  };
  const box = (p, w, h, d, m, x, y, z, s) => put(p, new T.BoxGeometry(w, h, d), m, x, y + h / 2, z, s);
  const cyl = (p, r, r2, h, m, x, y, z, n = 20) => put(p, new T.CylinderGeometry(r2, r, h, n), m, x, y + h / 2, z);
  const slab = (w, d, h, r, bevel = 0.05) => {
    const s = new T.Shape(), x = w / 2, y = d / 2;
    s.moveTo(-x + r, -y); s.lineTo(x - r, -y); s.quadraticCurveTo(x, -y, x, -y + r); s.lineTo(x, y - r); s.quadraticCurveTo(x, y, x - r, y);
    s.lineTo(-x + r, y); s.quadraticCurveTo(-x, y, -x, y - r); s.lineTo(-x, -y + r); s.quadraticCurveTo(-x, -y, -x + r, -y);
    const g = new T.ExtrudeGeometry(s, { depth: h, bevelSize: bevel, bevelThickness: bevel, bevelSegments: 3, curveSegments: 8 });
    g.rotateX(-Math.PI / 2); return g;
  };
  const dummy = new T.Object3D();

  /* ---------- photorealistic sites ---------- */
  const W = 5.2, D = 4.3, K = 0.2; // K: scene units per metre
  const img = (u, flip = false) => { const t = new T.TextureLoader().load(u, () => { dirty = true; }); t.flipY = flip; t.anisotropy = 8; return t; };
  const sky = img(o.files.sky); sky.wrapS = T.RepeatWrapping; sky.generateMipmaps = false; sky.minFilter = T.LinearFilter;
  const dec = (s, C) => new C(Uint8Array.from(atob(s), (c) => c.charCodeAt(0)).buffer);
  const LIB = `
    uniform sampler2D sky; uniform float on, t; uniform vec3 sun;
    vec3 lin(vec3 c){return pow(c, vec3(2.2));}
    vec3 env(vec3 r){vec2 u=vec2(atan(r.z,r.x)*.15915494+.5, 1.-(asin(clamp(r.y,-1.,1.))*.31830989+.5)); vec3 c=lin(texture2D(sky,u).rgb);
      vec3 day=c*1.5+vec3(6.,4.6,3.)*pow(max(dot(r,sun),0.),260.); vec3 night=mix(vec3(.015,.03,.07),vec3(.09,.17,.36),smoothstep(0.,.9,r.y)); return mix(night,day,on);}
    vec3 lit(float d){return mix(vec3(.13,.20,.38)*(.7+.3*d), vec3(.42,.56,.8)*.75+vec3(2.6,2.15,1.6)*max(d,0.), on);}
    vec3 done(vec3 c){c=c*(1.+c*.12)/(1.+c*.75); c*=mix(vec3(1.),vec3(1.2,.86,.6),clamp(on*(1.-on)*2.4,0.,.7)); return pow(max(c,0.),vec3(1./2.2));}`;
  const VERT = (extra = '', body = '') => `varying vec3 wp, wn, op; varying vec2 vu; ${extra} void main(){ vec3 p=position, n=normal; vu=uv; op=position; mat4 M=modelMatrix;
    #ifdef USE_INSTANCING
      M=modelMatrix*instanceMatrix;
    #endif
    ${body} vec4 w=M*vec4(p,1.); wp=w.xyz; wn=normalize(mat3(M)*n); gl_Position=projectionMatrix*viewMatrix*w; }`;
  const FR = 'varying vec3 wp, wn, op; varying vec2 vu; vec3 N(){return normalize(wn);} float fres(vec3 v, vec3 n, float f0){return f0+(1.-f0)*pow(1.-max(dot(v,n),0.),5.);}';
  const sh = (u, frag, vex = ['', ''], opt = {}) => new T.ShaderMaterial(Object.assign({ uniforms: u, vertexShader: VERT(...vex), fragmentShader: LIB + FR + frag, toneMapped: false }, opt));
  // black mono cells, blue poly cells and new black cells with a gold frame
  const pvTex = ['#0b1430', '#173a86', '#0a0f22'].map((c, k) => tex(256, 416, (g, w, h) => {
    g.fillStyle = ['#2a2f3a', '#c3cad4', '#e0ab36'][k]; g.fillRect(0, 0, w, h); const e = k === 2 ? 9 : 6; g.fillStyle = k === 1 ? '#9fb0cc' : '#05070f'; g.fillRect(e, e, w - 2 * e, h - 2 * e);
    const nx = 6, ny = 10, a = (w - 2 * e - 4) / nx, b = (h - 2 * e - 4) / ny;
    for (let i = 0; i < nx; i++) for (let j = 0; j < ny; j++) {
      const x = e + 2 + i * a, y = e + 2 + j * b; g.fillStyle = c; g.globalAlpha = k === 1 ? 0.82 + rnd() * 0.18 : 0.93 + rnd() * 0.07; g.fillRect(x + 1.2, y + 1.2, a - 2.4, b - 2.4); g.globalAlpha = 0.5;
      g.fillStyle = k === 1 ? '#c8d4ea' : '#4a5878'; for (let q = 1; q < 4; q++) g.fillRect(x + (a * q) / 4, y + 1, 0.9, b - 2); g.globalAlpha = 1;
    }
  }));
  pvTex.forEach((q) => { q.encoding = T.LinearEncoding; });

  function site(G, d, day, night, sun, X) {
    const on = { value: 0 }, time = { value: 0 }, u = (e = {}) => Object.assign({ sky: { value: sky }, on, t: time, sun: { value: sun } }, e), anim = [];
    const inner = new T.Group(); inner.scale.setScalar(K); G.add(inner);
    const z = new T.Group(); z.rotation.x = -Math.PI / 2; inner.add(z); // models are z-up
    const add = (g, m, p = z) => { const q = new T.Mesh(g, m); q.frustumCulled = false; p.add(q); return q; };
    // building and garden with the calculated light
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(dec(d.p, Int16Array), 3)); g.setAttribute('uv', new T.BufferAttribute(dec(d.u, Uint16Array), 2, true)); g.setIndex(new T.BufferAttribute(dec(d.i, d.wide ? Uint32Array : Uint16Array), 1));
    const body = add(g, new T.ShaderMaterial({ side: T.DoubleSide, toneMapped: false, uniforms: { on, a: { value: day }, b: { value: night } }, vertexShader: 'varying vec2 v;void main(){v=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
      fragmentShader: 'varying vec2 v;uniform sampler2D a,b;uniform float on;void main(){vec3 d=texture2D(a,v).rgb,n=texture2D(b,v).rgb;vec3 w=mix(vec3(1.),vec3(1.12,.86,.62),clamp(on*(1.-on)*2.6,0.,.7));gl_FragColor=vec4(mix(n*1.12,d*w,on),1.);}' })); body.scale.setScalar(0.001);
    // windows
    if (d.glass.length) {
      const P = [], U = [], A = [], I = []; d.glass.forEach(([q, l, f], i) => { P.push(...q); U.push(0, 0, 1, 0, 1, 1, 0, 1); const h = rnd(); for (let k = 0; k < 4; k++) A.push(l, f, h); const b = i * 4; I.push(b, b + 1, b + 2, b, b + 2, b + 3); });
      const w = new T.BufferGeometry(); w.setAttribute('position', new T.Float32BufferAttribute(P, 3)); w.setAttribute('uv', new T.Float32BufferAttribute(U, 2)); w.setAttribute('a', new T.Float32BufferAttribute(A, 3)); w.setIndex(I); w.computeVertexNormals();
      const s = { value: 99 }; add(w, sh(u({ s }), `varying vec3 va; uniform float s; void main(){ vec3 v=normalize(cameraPosition-wp),n=N(); vec3 r=reflect(-v,n); r.y=abs(r.y)*.9+.08;
        float cur=smoothstep(.0,.05,vu.x-(.12+.3*va.z))*smoothstep(.0,.05,(.98-.2*va.z)-vu.x); float fl=.55+.45*vu.y; vec3 room=vec3(1.,.62,.3)*fl*(.75+.5*va.z)*mix(1.25,.95,cur);
        float wave=smoothstep(0.,.25,s-.35-va.y*.13)*smoothstep(1.5,.6,s-.35-va.y*.13);
        vec3 c=mix(room*va.x*1.35,vec3(.012,.018,.026)+vec3(.05,.045,.04)*fl*va.x,on)+room*wave*1.1*on; c+=env(r)*fres(v,n,.09)*mix(1.,1.15,on); gl_FragColor=vec4(done(c),1.);} `, ['attribute vec3 a; varying vec3 va;', 'va=a;']));
      anim.push((t, k) => { s.value = k; });
    }
    // water
    d.water.forEach(([x, y, h, a, b]) => { const q = add(new T.PlaneGeometry(a, b), sh(u(), `void main(){ vec3 v=normalize(cameraPosition-wp); vec2 p=wp.xz*17.; vec3 n=normalize(vec3(sin(p.x*1.7+t*1.3)+sin(p.y*2.3-t*1.1+p.x),26.,cos(p.y*1.9+t*1.2)+sin(p.x*2.9+t*.9)));
      float ca=pow(.5+.5*sin(p.x*2.1+sin(p.y*2.7+t)*1.6+t*.8)*sin(p.y*2.3+sin(p.x*2.2-t*.9)*1.5),6.); vec3 c=mix(vec3(.02,.2,.3)*1.1,vec3(.05,.42,.55)*1.25,on)+ca*mix(vec3(.02,.12,.15),vec3(.4,.6,.6),on)*.3; c+=env(reflect(-v,n))*fres(v,n,.04); gl_FragColor=vec4(done(c),1.);} `)); q.position.set(x, y, h + 0.02); });
    // glass balustrades
    (d.extra.rails || []).forEach(([x, y, h, w]) => { const q = add(new T.PlaneGeometry(w, 0.98), sh(u(), 'void main(){ vec3 v=normalize(cameraPosition-wp),n=N(); gl_FragColor=vec4(done(env(reflect(-v,n))*.6+vec3(.05,.09,.1)*(.2+on)),.16+.4*fres(v,n,.04)*on);}', undefined, { transparent: true, depthWrite: false })); q.rotation.x = Math.PI / 2; q.position.set(x, y, h + 0.5); });
    // solar panels: fly in and land one after another
    const PV = (tx) => sh(u({ m: { value: tx } }), `uniform sampler2D m; void main(){ vec3 v=normalize(cameraPosition-wp),n=N(); bool top=op.y>.02; vec3 b=top?lin(texture2D(m,vu).rgb):vec3(.12,.13,.15); vec3 c=b*lit(dot(n,sun)); vec3 r=reflect(-v,n);
      if(top){ c+=env(r)*fres(v,n,.045)*.9+(1.-on)*vec3(.018,.04,.1)*(.75+.35*sin(wp.x*1.1+wp.z*.6)); float sw=wp.x*.9+wp.z*.35-t*.9; c+=vec3(1.,.93,.8)*pow(.5+.5*sin(sw),40.)*.10*on; } gl_FragColor=vec4(done(c),1.);} `);
    const lay = (list, parent, delay, step) => {
      const by = {}; list.forEach((p, i) => (by[p[4]] = by[p[4]] || []).push([p, i]));
      Object.entries(by).forEach(([k, L]) => {
        const p0 = L[0][0], im = new T.InstancedMesh(new T.BoxGeometry(p0[5], 0.05, p0[6]), PV(pvTex[k]), L.length); im.frustumCulled = false; parent.add(im); let last = -1; const end = delay + step * list.length + 0.8;
        anim.push((t, s) => { const q = k === '1' ? 99 : Math.min(s, end); if (q === last) return; last = q; L.forEach(([p, i], j) => { const e = clamp((q - delay - i * step) / 0.7), b = back(e); dummy.position.set(p[0], p[2] + (1 - b) * 7, -p[1]); dummy.rotation.set(p[3] + (1 - b) * 1.2, 0, 0); dummy.scale.setScalar(Math.max(0.001, smooth(e * 2.5))); dummy.updateMatrix(); im.setMatrixAt(j, dummy.matrix); }); im.instanceMatrix.needsUpdate = true; });
      });
    };
    if (d.extra.rows) d.extra.rows.forEach(([x, y, h], r) => { const q = new T.Group(); q.position.set(x, h, -y); inner.add(q); lay(d.panels.filter((p) => Math.abs(p[1] - y) < 0.1).map((p) => [p[0] - x, 0, 0.12, 0, p[4], p[5], p[6]]), q, 0.35 + r * 0.15, 0.03); anim.push((t, s, e) => { q.rotation.x = 0.48 + Math.sin(t * 0.5 - r * 0.4) * 0.07 * (0.2 + e); }); });
    else if (d.panels.length) lay(d.panels, inner, 0.45, 1.6 / d.panels.length);
    // trees and shrubs, moving in the wind
    const kinds = {}; d.trees.forEach((q) => (kinds[q[0]] = kinds[q[0]] || []).push(q));
    Object.entries(kinds).forEach(([k, L]) => { X.trees[k].forEach(({ geo, leaf }) => {
      const tint = { oak: [0.5, 0.72, 0.3], ash: [0.55, 0.8, 0.32], aspen: [0.3, 0.68, 0.3], bush: [0.42, 0.7, 0.3] }[k];
      const m = sh(u({ m: { value: X.leaf[k] }, c: { value: new T.Vector3(...tint) } }), leaf
        ? 'uniform sampler2D m; uniform vec3 c; varying float ao, sd; void main(){ vec4 q=texture2D(m,vu); if(q.a<.45) discard; vec3 n=N(); float d=dot(n,sun)*.6+.4; vec3 b=lin(q.rgb)*c*(.8+.4*sd); vec3 k=b*(lit(d*ao)+vec3(.5,.3,.12)*(1.-on)*smoothstep(.75,.0,op.y))*mix(.45,1.,ao); gl_FragColor=vec4(done(k*.8),1.);} '
        : 'void main(){ gl_FragColor=vec4(done(vec3(.12,.085,.06)*lit(dot(N(),sun))),1.);} ',
        leaf ? ['varying float ao, sd; uniform float t;', 'vec3 q0=position-vec3(0.,.6,0.); n=normalize(q0+vec3(0.,.12,0.)); ao=clamp(length(q0*vec3(1.6,1.5,1.6))*1.5-.12,.18,1.); vec4 o0=M*vec4(0.,0.,0.,1.); sd=fract(sin(dot(o0.xz,vec2(12.9,78.2)))*43758.5); p.x+=sin(t*1.4+o0.x*3.+p.y*4.)*.012*p.y; p.z+=cos(t*1.1+o0.z*3.+p.x*5.)*.01*p.y;'] : undefined, { side: leaf ? T.DoubleSide : T.FrontSide });
      const im = new T.InstancedMesh(geo, m, L.length); im.frustumCulled = false; L.forEach((q, i) => { dummy.position.set(q[1], q[5] || 0, -q[2]); dummy.rotation.set(0, q[4], 0); const w = q[3] * (k === 'bush' ? 1.5 : 1); dummy.scale.set(w, q[3], w); dummy.updateMatrix(); im.setMatrixAt(i, dummy.matrix); }); inner.add(im);
    }); });
    const paint = (c, gl = 0.06, em = 0) => { const e = { value: em }; const m = sh(u({ c: { value: new T.Color(c) }, e }), `uniform vec3 c; uniform float e; void main(){ vec3 v=normalize(cameraPosition-wp),n=N(); vec3 k=c*lit(dot(n,sun))+env(reflect(-v,n))*fres(v,n,${gl.toFixed(3)})+c*e; gl_FragColor=vec4(done(k),1.);} `); m.glow = e; return m; };
    if (d.cars.length) d.cars.forEach(([x, y, a, c]) => {
      const col = [0xe9edf2, 0x1b2a44, 0x8d1414][c], m = sh(u({ c: { value: new T.Color(col) } }), 'uniform vec3 c; varying float k; void main(){ vec3 v=normalize(cameraPosition-wp),n=N(); int i=int(k+.5); vec3 b=i==0?c:i==1?vec3(.01,.012,.016):i==2?vec3(.015):i==3?vec3(.35):i==4?vec3(.5,.02,.01):vec3(.03); float f=i==2?0.:i==0?.05:i==1?.1:.12; vec3 q=b*lit(dot(n,sun)); if(f>0.) q+=env(reflect(-v,n))*fres(v,n,f); if(i==4) q+=vec3(.7,.03,.01)*(1.-on); gl_FragColor=vec4(done(q),1.);} ', ['attribute float a; varying float k;', 'k=a;'], { side: T.DoubleSide });
      const q = add(X.car, m); q.position.set(x, y, 0.06); q.rotation.z = a; q.scale.setScalar(0.001);
    });
    const E = d.extra, y3 = (q, x, y, h) => { q.position.set(x, h, -y); inner.add(q); return q; };
    (E.fans || []).forEach(([x, y, h]) => { const f = new T.Group(); for (let i = 0; i < 4; i++) { const b = new T.Mesh(new T.BoxGeometry(1.2, 0.03, 0.2), paint(0xaab2bd)); b.rotation.y = (i * Math.PI) / 4; f.add(b); } y3(f, x, y, h); anim.push((t, s, e) => { f.rotation.y = t * (1.5 + e * 8); }); });
    if (E.stack) {
      const mods = [0, 1, 2, 3].map((i) => { const m = new T.Group(), n = i > 1; m.add(new T.Mesh(slab(3.0, 1.5, 0.98, 0.22, 0.03), paint(n ? 0x20242c : 0xf1f3f5, 0.05))); const l = new T.Mesh(new T.BoxGeometry(1.7, 0.07, 0.03), paint(n ? 0xffb62e : 0x35e59a, 0, 1.6)); l.position.set(0, 0.55, 0.79); m.add(l); y3(m, E.stack[0], E.stack[1], E.stack[2] + 0.04 + i * 1.08); return m; });
      anim.push((t, s) => [2, 3].forEach((i) => { const k = clamp((s - 1.2 - (i - 2) * 0.4) / 0.7), e = back(k); mods[i].position.y = E.stack[2] + 0.04 + i * 1.08 + (1 - e) * 6; mods[i].scale.setScalar(Math.max(0.001, smooth(k * 2))); }));
      const plus = new T.Group(), pm2 = paint(0xffb21a, 0.08, 0.55); plus.add(new T.Mesh(slab(2.4, 0.62, 0.55, 0.12, 0.05), pm2)); const v2 = new T.Mesh(slab(0.62, 2.4, 0.55, 0.12, 0.05), pm2); plus.add(v2); plus.children.forEach((q) => { q.rotation.x = Math.PI / 2; q.position.z = -0.27; }); y3(plus, E.stack[0], E.stack[1], 7); anim.push((t) => { plus.position.y = 6.9 + Math.sin(t * 1.6) * 0.25; plus.rotation.y = Math.sin(t * 0.9) * 0.6; });
    }
    if (E.tower) {
      const [x, y] = E.tower, f = new T.Mesh(slab(3.7, 7.7, 0.06, 0.35, 0.03), paint(0x07090d, 0.09)); f.rotation.x = Math.PI / 2; y3(f, x, y - 1.24, 4.75);
      const cells = [0x18c8dd, 0x1fdcae, 0x4de07f, 0xa4e04a, 0xffd23a].map((c, i) => { const m = paint(c, 0.02, 1), q = new T.Mesh(slab(2.9, 1.12, 0.05, 0.16, 0.02), m); q.rotation.x = Math.PI / 2; y3(q, x, y - 1.33, 1.95 + i * 1.4); return m; });
      anim.push((t, s) => cells.forEach((m, i) => { m.glow.value = 0.04 + smooth((s - 0.6 - i * 0.32) / 0.3) * (0.85 + 0.25 * Math.sin(t * 2.4 - i * 0.7)); }));
    }
    if (E.rows) {
      const dr = new T.Group(), dk = paint(0x15181e, 0.06), lt = paint(0xdfe5ec, 0.06); dr.add(new T.Mesh(slab(1.1, 0.8, 0.3, 0.2, 0.05), lt)); const props = [];
      for (const a of [-1, 1]) for (const b of [-1, 1]) { const arm = new T.Mesh(new T.BoxGeometry(1.7, 0.09, 0.11), dk); arm.position.set(a * 0.6, 0.2, b * 0.55); arm.rotation.y = a * b > 0 ? -0.74 : 0.74; dr.add(arm); const c = new T.Mesh(new T.CylinderGeometry(0.75, 0.75, 0.02, 24), sh(u(), 'void main(){gl_FragColor=vec4(mix(vec3(.3,.4,.6),vec3(.9),on),.22);}', undefined, { transparent: true, depthWrite: false })); c.position.set(a * 1.15, 0.42, b * 1.05); dr.add(c); const bl = new T.Mesh(new T.BoxGeometry(1.45, 0.025, 0.12), dk); bl.position.copy(c.position); dr.add(bl); props.push(bl); }
      const sp = new T.Mesh(new T.ConeGeometry(1.4, 3.2, 24, 1, true), new T.ShaderMaterial({ transparent: true, depthWrite: false, side: T.DoubleSide, uniforms: { t: time }, vertexShader: 'varying vec2 v;void main(){v=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: 'varying vec2 v;uniform float t;void main(){float a=fract(sin(floor(v.x*70.)*91.7)*431.+v.y*3.+t*3.);gl_FragColor=vec4(.8,.93,1.,(.08+.4*step(.72,a))*v.y);}' })); sp.position.y = -1.75; dr.add(sp); inner.add(dr);
      anim.push((t) => { const w = t * 0.4; dr.position.set(-2 + Math.sin(w) * 8.2, 7 + Math.sin(t * 2) * 0.15, 0.8 + Math.sin(w * 0.5) * 5.6); dr.rotation.z = -Math.cos(w) * 0.12; props.forEach((b, i) => { b.rotation.y = t * 31 + i; }); });
    }
    return { inner, tick(t, s, e) { on.value = e; time.value = t; anim.forEach((f) => f(t, s, e)); } };
  }

  /* ---------- board, chips, light ---------- */
  const board = new T.Group(); S.add(board);
  const bt = tex(2048, 2048, (g, w) => {
    g.fillStyle = '#04102a'; g.fillRect(0, 0, w, w); g.lineCap = 'round';
    const dirs = [[1, 0], [1, 1], [0, 1], [-1, 1], [-1, 0], [-1, -1], [0, -1], [1, -1]];
    for (let i = 0; i < 230; i++) {
      let x = Math.round(rnd() * 64) * 32, y = Math.round(rnd() * 64) * 32, d = Math.floor(rnd() * 4) * 2;
      const n = 1 + Math.floor(rnd() * 3), c = ['#0c3a78', '#0f4f9b', '#0a2c5e'][i % 3];
      for (let b = 0; b < n; b++) {
        let a = x + (d % 4 ? b * 16 : 0), e = y + (d % 4 ? 0 : b * 16), k = d; g.strokeStyle = g.fillStyle = c; g.lineWidth = 4; g.beginPath(); g.moveTo(a, e);
        for (let s = 0; s < 3; s++) { const l = (2 + ((i * 7 + s * 5) % 5)) * 32; a += dirs[k][0] * l; e += dirs[k][1] * l; g.lineTo(a, e); k = (k + (s % 2 ? 7 : 1)) % 8; }
        g.stroke(); g.beginPath(); g.arc(a, e, 9, 0, 7); g.fill();
      }
    }
    g.fillStyle = '#0d4484'; for (let i = 0; i < 16; i++) { const x = Math.round(rnd() * 60) * 32, y = Math.round(rnd() * 60) * 32; for (let a = 0; a < 5; a++) for (let b = 0; b < 4; b++) { g.beginPath(); g.arc(x + a * 26, y + b * 26, 6, 0, 7); g.fill(); } }
  });
  const fade = tex(256, 256, (g) => { const l = g.createRadialGradient(128, 128, 30, 128, 128, 128); l.addColorStop(0, '#fff'); l.addColorStop(0.5, '#bbb'); l.addColorStop(1, '#000'); g.fillStyle = l; g.fillRect(0, 0, 256, 256); });
  const floor = new T.Mesh(new T.PlaneGeometry(46, 46), new T.MeshStandardMaterial({ color: 0x6f7482, map: bt, emissiveMap: bt, emissive: 0xffffff, emissiveIntensity: 0.24, alphaMap: fade, transparent: true, roughness: 0.95, metalness: 0, envMapIntensity: 0.15 }));
  floor.rotation.x = -Math.PI / 2; floor.position.y = -0.46; floor.receiveShadow = false; board.add(floor);

  S.add(new T.HemisphereLight(0x86aef5, 0x16233f, 0.62));
  const moon = new T.DirectionalLight(0x8fb6ff, 0.7); moon.position.set(6, 10, 9); S.add(moon);
  const sun = new T.SpotLight(0xffdcae, 0, 9, 0.62, 0.7, 0.35);
  S.add(sun, sun.target);
  const fill = new T.PointLight(0xffe6c4, 0, 7.5, 1.2); S.add(fill);
  const orb = new T.Group(); S.add(orb);
  orb.add(new T.Mesh(new T.SphereGeometry(0.1, 24, 16), new T.MeshBasicMaterial({ color: 0xfffaf0, toneMapped: false })));
  const halo = new T.Sprite(new T.SpriteMaterial({ map: glow, blending: T.AdditiveBlending, depthWrite: false, toneMapped: false })); halo.scale.setScalar(4.6); orb.add(halo);

  const suns = [1, -1, -1, 1, -1, -1], tall = [2.1, 1.9, 2.3, 1.9, 6.1, 1.7]; // side the calculated sunlight comes from; height of each site
  const isl = suns.map((side, i) => {
    const g = new T.Group(); board.add(g);
    put(g, slab(W, D, 0.3, 0.3, 0.05), mat(0x10182a, 0.3, 0.75), 0, -0.43, 0);
    const rm = new T.MeshBasicMaterial({ color: 0x1c4f8c, toneMapped: false }); put(g, slab(W + 0.07, D + 0.07, 0.02, 0.32, 0.02), rm, 0, -0.27, 0, false);
    const pin = new T.InstancedMesh(new T.BoxGeometry(0.13, 0.05, 0.3), mat(0xd9a93e, 0.28, 0.95), 40); let n = 0;
    for (let k = 0; k < 11; k++) for (const q of [-1, 1]) { dummy.position.set(-2 + k * 0.4, -0.37, q * (D / 2 + 0.12)); dummy.rotation.set(0, 0, 0); dummy.scale.setScalar(1); dummy.updateMatrix(); pin.setMatrixAt(n++, dummy.matrix); }
    for (let k = 0; k < 9; k++) for (const q of [-1, 1]) { dummy.position.set(q * (W / 2 + 0.12), -0.37, -1.6 + k * 0.4); dummy.rotation.set(0, Math.PI / 2, 0); dummy.updateMatrix(); pin.setMatrixAt(n++, dummy.matrix); }
    g.add(pin);
    const box = new T.Mesh(new T.BoxGeometry(W, tall[i] + 0.4, D)); box.position.y = tall[i] / 2 - 0.2; box.visible = false; box.userData.i = i; g.add(box);
    return { g, rm, box, baked: side, sun: new T.Vector3(side * 0.72, 0.72, 0.52).normalize(), tick() {}, on: 0, hov: 0, at: -99, x: 0, z: 0, side: 1, ready: 0 };
  });
  const F = o.files, json = (u) => fetch(u).then((r) => { if (!r.ok) throw new Error(u); return r.json(); }), shared = json(F.shared).then((j) => {
    const X = { trees: {}, leaf: {} };
    for (const k in j.trees) X.trees[k] = j.trees[k].map((q) => { const g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(Float32Array.from(dec(q.p, Int16Array), (v) => v / 20000), 3)); g.setAttribute('uv', new T.BufferAttribute(dec(q.u, Uint8Array), 2, true)); g.setIndex(new T.BufferAttribute(dec(q.i, Uint16Array), 1)); g.computeVertexNormals(); return { geo: g, leaf: q.leaf }; });
    const im = {}; for (const k in F.leaves) im[k] = img(F.leaves[k], true); X.leaf = { oak: im.oak, ash: im.ash, aspen: im.aspen, bush: im.ash };
    const c = new T.BufferGeometry(); c.setAttribute('position', new T.BufferAttribute(Float32Array.from(dec(j.car.p, Int16Array)), 3)); c.setAttribute('a', new T.BufferAttribute(Float32Array.from(dec(j.car.k, Uint8Array)), 1)); c.setAttribute('uv', new T.BufferAttribute(new Float32Array((j.car.v) * 2), 2)); c.setIndex(new T.BufferAttribute(dec(j.car.i, Uint16Array), 1)); c.computeVertexNormals(); X.car = c; return X;
  });
  let loaded = 0; const part = () => { loaded++; if (o.onProgress) o.onProgress(Math.round((loaded / 18) * 100)); };
  const pic = (u) => new Promise((ok, no) => new T.TextureLoader().load(u, (t) => { t.flipY = true; t.anisotropy = 8; part(); ok(t); }, undefined, no));
  const ready = Promise.all(isl.map((q, i) => Promise.all([json(F.sites[i].model).then((d) => { part(); return d; }), pic(F.sites[i].day), pic(F.sites[i].night), shared]).then(([d, a, b, X]) => {
    if (dead) return; const m = site(q.g, d, a, b, q.sun, X); q.inner = m.inner; q.tick = m.tick; q.ready = 1; mirror(q); if (i === cur) q.at = now; dirty = true;
  })));
  ready.catch((e) => { if (!dead && o.onError) o.onError(e); });
  // the light is stored in the model, so a site whose sun should come from the other side is mirrored
  function mirror(q) { q.sun.x = Math.abs(q.sun.x) * q.side; if (q.inner) q.inner.scale.x = K * (q.side === q.baked ? 1 : -1); }

  /* energy running along the board from each site to the front right, where Next is */
  const wires = [], blue = new T.Color(0x1f7fd6);
  const wire = (pts, w) => {
    const pos = [], uv = [], idx = []; let len = 0;
    pts.forEach((p, i) => {
      const a = pts[Math.max(0, i - 1)], b = pts[Math.min(pts.length - 1, i + 1)];
      const d1 = new T.Vector2(p[0] - a[0], p[1] - a[1]).normalize(), d2 = new T.Vector2(b[0] - p[0], b[1] - p[1]).normalize(), t = d1.clone().add(d2).normalize();
      const k = w / 2 / Math.max(0.4, Math.abs(t.dot(i ? d1 : d2))); if (i) len += Math.hypot(p[0] - a[0], p[1] - a[1]);
      pos.push(p[0] - t.y * k, 0, p[1] + t.x * k, p[0] + t.y * k, 0, p[1] - t.x * k); uv.push(len, 0, len, 1);
      if (i) { const j = i * 2; idx.push(j - 2, j - 1, j, j - 1, j + 1, j); }
    });
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2)); g.setIndex(idx);
    const m = new T.Mesh(g, new T.ShaderMaterial({
      transparent: true, depthWrite: false, side: T.DoubleSide, blending: T.AdditiveBlending, uniforms: { t: { value: 0 }, on: { value: 0 }, head: { value: 0 } },
      vertexShader: 'varying vec2 u;void main(){u=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
      fragmentShader: 'varying vec2 u;uniform float t,on,head;void main(){float e=1.-abs(u.y*2.-1.);float core=smoothstep(.35,.8,e);float p=fract(u.x*.32-t*.9);float d=pow(p,5.);float lit=on*smoothstep(head,head-1.5,u.x);vec3 c=vec3(.03,.14,.32)*core;c+=lit*(vec3(1.,.62,.1)*core*.55+vec3(1.,.85,.4)*d*(core*1.6+e*.7));gl_FragColor=vec4(c,1.);}'
    })); m.position.y = -0.43; board.add(m); return m;
  };

  /* ---------- layout and camera ---------- */
  let ratio = 2, slow = 0, frames = 0; // quality drops by itself on slow devices
  let tight = false, cols = 0, view = { w: 0, h: 0, d: 40 }, cur = o.start || 0, diving = 0, diveTo = 0, sideTo = { x: 0, y: 0 }, sideX = 0, sideY = 0, mx = 0, my = 0, px = 0, py = 0;
  let elev = 0.93; const look = new T.Vector3(), v = new T.Vector3(), aim = new T.Vector3();
  const pts = [];
  function arrange(c, short) {
    cols = c; tight = short; elev = c === 3 ? 0.93 : 0.98; const dx = c === 3 ? 7.3 : 6.15, dz = c === 3 ? (short ? 10.2 : 9.4) : 9.8, rows = 6 / c; pts.length = 0;
    wires.splice(0).forEach((m) => { board.remove(m); m.geometry.dispose(); m.material.dispose(); });
    isl.forEach((s, i) => {
      const a = i % c, b = Math.floor(i / c); s.x = (a - (c - 1) / 2) * dx; s.z = (b - (rows - 1) / 2) * dz; s.side = a === 0 ? 1 : -1; mirror(s);
      s.g.position.set(s.x, 0, s.z);
      pts.push([s.x - W / 2 - 0.3, 0, s.z + D / 2], [s.x + W / 2 + 0.3, 0, s.z + D / 2], [s.x - 1, b ? 2 : tall[i] + 0.35, s.z - 0.6], [s.x, -0.4, s.z + D / 2 + (c === 3 ? 1.2 : 1.8)]);
      const lane = (dx - W) / 2, gx = s.x + s.side * (W / 2 + lane * (0.55 + 0.3 * b)), end = ((rows - 1) / 2) * dz + D / 2 + 2.1 + b * 0.25 + a * 0.18;
      wires.push(wire([[s.x + s.side * (W / 2 + 0.1), s.z + 0.8], [gx - s.side * 0.3, s.z + 0.8], [gx, s.z + 1.1], [gx, end - 0.8], [gx + 0.8, end], [dx * 2.4, end]], 0.16));
    });
  }
  function size() {
    const r = root.getBoundingClientRect(), s = stage.getBoundingClientRect(), k = r.width / (root.offsetWidth || r.width) || 1;
    const w = root.offsetWidth, h = root.offsetHeight; if (!w || !h) return;
    const c = w < 760 || s.width < s.height * 1.35 ? 2 : 3; const short = s.height / k < 560; if (c !== cols || short !== tight) arrange(c, short);
    view = { w, h, d: view.d, sx: (s.left - r.left) / k, sy: (s.top - r.top) / k, sw: s.width / k, sh: s.height / k };
    R.setPixelRatio(Math.min(devicePixelRatio || 1, ratio, Math.sqrt(5e6 / (w * h)))); R.setSize(w, h, false);
    cam.aspect = w / h; cam.clearViewOffset(); look.set(0, 0, 0);
    let lo = 8, hi = 170, b;
    const fit = (d) => {
      cam.position.set(0, Math.sin(elev) * d, Math.cos(elev) * d); cam.lookAt(0, 0, 0); cam.updateMatrixWorld(); cam.updateProjectionMatrix();
      let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9;
      for (const p of pts) { v.set(...p).project(cam); const x = (v.x + 1) * w / 2, y = (1 - v.y) * h / 2; x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
      return { x0, x1, y0, y1 };
    };
    for (let i = 0; i < 24; i++) { const d = (lo + hi) / 2; b = fit(d); if (b.x1 - b.x0 > view.sw - (w > 760 ? 150 : 20) || b.y1 - b.y0 > view.sh) lo = d; else hi = d; }
    b = fit(hi); view.d = hi; view.ox = (b.x0 + b.x1) / 2 - (view.sx + view.sw / 2); view.oy = (b.y0 + b.y1) / 2 - (view.sy + view.sh / 2);
    dirty = true;
  }

  /* ---------- run ---------- */
  const from = new T.Vector3(), sp = new T.Vector3(), to = new T.Vector3(); let t0 = 0, now = 0, prev = 0, hover = -1, dirty = true, raf = 0, dead = false, seen = true;
  size();
  from.set(-2, -3, isl[cur].z - 13); sp.copy(from); t0 = 0; isl[cur].at = 0.25;
  const home = (s, t) => to.set(s.x + s.side * (3.05 + Math.sin(t * 0.35) * 0.35), 3.3 + Math.cos(t * 0.35) * 0.25, s.z + 0.5 + Math.sin(t * 0.22) * 0.4);
  function frame(calm) {
    const t = now, s = isl[cur], k = calm ? 1 : smooth((t - t0) / 1.15);
    home(s, calm ? 0 : t); sp.lerpVectors(from, to, k); sp.y += Math.sin(k * Math.PI) * 1.6; orb.position.copy(sp);
    halo.material.rotation = t * 0.1; halo.scale.setScalar(3.5 + Math.sin(t * 1.3) * 0.18);
    aim.lerp(v.set(s.x, 0.4, s.z), calm ? 1 : 0.09); sun.position.copy(sp); sun.target.position.copy(aim); sun.intensity = 2.2 * smooth(k * 1.3 - 0.2);
    sun.angle = 0.74; fill.position.set(aim.x - s.side * 0.6, 2.6, aim.z + 3.6); fill.intensity = 0.5 * k;
    isl.forEach((q, i) => {
      const e = calm ? 1 : 0.085; q.on += ((i === cur ? 1 : 0) - q.on) * e; q.hov += ((i === hover ? 1 : 0) - q.hov) * (calm ? 1 : 0.14);
      const lift = q.on * (i === 4 ? 0.06 : 0.42) + q.hov * 0.2 * (1 - q.on); q.g.position.y = lift + (calm ? 0 : Math.sin(t * 1.1 + i) * 0.03 * (0.4 + q.on)); q.g.scale.setScalar((1 + q.on * (i === 4 ? 0 : 0.09) + q.hov * 0.03) * Math.max(0.001, 1 - smooth(diving * 1.6 - 0.5) * (1 - smooth(q.on * 1.5)))); q.g.visible = q.g.scale.x > 0.01; // close up, only the chosen site stays
      q.g.rotation.y = calm ? 0 : Math.sin(t * 0.4) * 0.05 * q.on;
      q.rm.color.setRGB(0.05 + q.on * 0.1 + q.hov * 0.05, 0.2 + q.on * 0.65 + q.hov * 0.35, 0.42 + q.on * 0.75 + q.hov * 0.5);
      q.tick(t, calm ? 99 : i === cur ? t - q.at : 99, smooth(q.on));
      const u = wires[i].material.uniforms; u.t.value = t; u.on.value = q.on; u.head.value = calm ? 99 : i === cur ? Math.max(0, t - q.at - 0.9) * 13 : 99;
    });
    diving += (diveTo - diving) * (calm ? 1 : 0.055); px += (mx - px) * 0.05; py += (my - py) * 0.05;
    const dv = smooth(diving); wires.forEach((m, i) => { m.visible = dv < 0.5 || i === cur; }); const lean = 0.045 * (1 - dv) + dv, d = view.d * (1 - dv) + (view.w < view.h ? 26 : 17) * (cur === 4 ? 1.55 : 1) * dv, el = elev - dv * 0.33 - py * 0.05, az = px * 0.09 + dv * 0.35 * s.side;
    look.lerp(v.set(s.x * lean, (cur === 4 ? 2.6 : 0.7) * dv, s.z * lean), calm ? 1 : 0.07);
    cam.position.set(look.x + Math.sin(az) * Math.cos(el) * d, look.y + Math.sin(el) * d, look.z + Math.cos(az) * Math.cos(el) * d); cam.lookAt(look);
    const f = 1 - dv; sideX += (sideTo.x - sideX) * (calm ? 1 : 0.05); sideY += (sideTo.y - sideY) * (calm ? 1 : 0.05); cam.setViewOffset(view.w, view.h, view.ox * f - sideX * view.w * dv, view.oy * f - sideY * view.h * dv, view.w, view.h); cam.updateMatrixWorld();
    R.render(S, cam);
    isl.forEach((q, i) => {
      const l = labels[i]; if (!l) return; v.set(q.x, -0.45, q.z + D / 2 + 0.3).project(cam);
      l.style.left = ((v.x + 1) * view.w / 2).toFixed(1) + 'px'; l.style.top = ((1 - v.y) * view.h / 2).toFixed(1) + 'px'; l.style.opacity = String(clamp(1 - dv * 2.5)); l.style.visibility = dv > 0.4 ? 'hidden' : 'visible';
    });
  }
  function loop(ms) {
    if (dead) return; raf = requestAnimationFrame(loop);
    const gap = ms - prev, dt = Math.min(0.1, gap / 1000 || 0); prev = ms; if (!seen) return;
    if (gap < 1000 && ++frames > 20) { slow += gap; if (frames === 60) { if (slow / 40 > 28 && ratio > 0.6) { ratio = Math.min(ratio, R.getPixelRatio()) * 0.72; size(); } slow = 0; frames = 0; } }
    if (still.matches) { if (dirty) { dirty = false; frame(true); } return; }
    now += dt; frame(false);
  }
  const ray = new T.Raycaster(), hit = (e) => {
    const r = canvas.getBoundingClientRect(); ray.setFromCamera({ x: ((e.clientX - r.left) / r.width) * 2 - 1, y: 1 - ((e.clientY - r.top) / r.height) * 2 }, cam);
    const h = ray.intersectObjects(isl.map((q) => q.box))[0]; return h ? h.object.userData.i : -1;
  };
  const move = (e) => { const r = root.getBoundingClientRect(); if (e.pointerType !== 'touch') { mx = ((e.clientX - r.left) / r.width) * 2 - 1; my = ((e.clientY - r.top) / r.height) * 2 - 1; } if (e.target === canvas && !diveTo) { hover = hit(e); canvas.style.cursor = hover >= 0 ? 'pointer' : ''; dirty = true; } };
  const leave = () => { mx = my = 0; hover = -1; dirty = true; };
  const click = (e) => { if (diveTo) return; const i = hit(e); if (i >= 0) o.onPick(i); };
  root.addEventListener('pointermove', move); root.addEventListener('pointerleave', leave); canvas.addEventListener('click', click);
  const ro = new ResizeObserver(size); ro.observe(root); ro.observe(stage);
  const io = new IntersectionObserver((e) => (seen = e[0].isIntersecting)); io.observe(root);
  aim.set(isl[cur].x, 0.4, isl[cur].z);
  raf = requestAnimationFrame(loop);
  return {
    ready,
    select(i) { if (i === cur) return; from.copy(sp); cur = i; t0 = now; isl[i].at = now; dirty = true; },
    hover(i) { hover = i; dirty = true; },
    dive(b, side) { diveTo = b ? 1 : 0; if (side) sideTo = side; hover = -1; dirty = true; },
    /** Start already close to the chosen site, without the flight. */
    jump(side) { diveTo = diving = 1; sideTo = side; sideX = side.x; sideY = side.y; dirty = true; },
    /** Test helper: move the clock on by s seconds without waiting. */
    step(s) { for (let i = 0; i < s * 60; i++) { now += 1 / 60; if (i < s * 60 - 1) { const r = R.render; R.render = () => {}; frame(false); R.render = r; } else frame(false); } },
    destroy() { dead = true; cancelAnimationFrame(raf); ro.disconnect(); io.disconnect(); root.removeEventListener('pointermove', move); root.removeEventListener('pointerleave', leave); canvas.removeEventListener('click', click); S.traverse((m) => { if (m.geometry) m.geometry.dispose(); [].concat(m.material || []).forEach((q) => { for (const k in q.uniforms || {}) { const v = q.uniforms[k].value; if (v && v.isTexture) v.dispose(); } q.dispose(); }); }); R.dispose(); R.forceContextLoss(); }
  };
}
