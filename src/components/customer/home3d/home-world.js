/* eslint-disable */
/**
 * The customer portal's 3D scene: the photorealistic example home from the
 * design platform (same model and stored day/night light, see
 * public/3d/installation-types/credits.txt) and an equipment showroom of
 * generic, true-size items. Written for three.js r147, like installation-world.
 */
import * as T from "three";

export function createHomeWorld(o) {
  const { canvas, root } = o;
  const still = matchMedia('(prefers-reduced-motion: reduce)');
  T.ColorManagement.legacyMode = false; // hex colours are sRGB
  const R = new T.WebGLRenderer({ canvas, antialias: true, alpha: true });
  R.outputEncoding = T.sRGBEncoding; R.toneMapping = T.ACESFilmicToneMapping; R.toneMappingExposure = 1.05;
  R.shadowMap.enabled = true; R.shadowMap.type = T.PCFSoftShadowMap;
  const S = new T.Scene(), cam = new T.PerspectiveCamera(24, 1, 0.5, 200);
  let seed = 7, dirty = true;
  const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
  const smooth = (v) => { v = clamp(v); return v * v * (3 - 2 * v); };
  const back = (v) => { v = clamp(v) - 1; return 1 + 2.2 * v * v * v + 1.2 * v * v; };
  const mats = {};
  const mat = (c, r = 0.8, m = 0, e = 0) => mats[[c, r, m, e]] ||
    (mats[[c, r, m, e]] = new T.MeshStandardMaterial({ color: c, roughness: r, metalness: m, emissive: e ? c : 0, emissiveIntensity: e, envMapIntensity: 0.9 }));
  const tex = (w, h, draw) => {
    const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h);
    const t = new T.CanvasTexture(c); t.encoding = T.sRGBEncoding; t.anisotropy = 8; return t;
  };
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
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(dec(d.p, Int16Array), 3)); g.setAttribute('uv', new T.BufferAttribute(dec(d.u, Uint16Array), 2, true)); { const noRails = dec(d.i, Uint16Array), q = g.attributes.position.array, ok = [], on2 = (i) => { const x = q[i * 3] / 1000, y = q[i * 3 + 1] / 1000, h = q[i * 3 + 2] / 1000; return (x > -10.3 && x < 3.1 && y > -2.7 && y < 5.6 && h > 7.05) || (x > 4.25 && x < 10.4 && y > -0.5 && y < 7.3 && h > 3.67 && h < 4.7); }; for (let k = 0; k < noRails.length; k += 3) if (!(on2(noRails[k]) && on2(noRails[k + 1]) && on2(noRails[k + 2]))) ok.push(noRails[k], noRails[k + 1], noRails[k + 2]); g.setIndex(ok); }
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
      anim.push(() => { s.value = 99; });
    }
    // water
    d.water.forEach(([x, y, h, a, b]) => { const q = add(new T.PlaneGeometry(a, b), sh(u(), `void main(){ vec3 v=normalize(cameraPosition-wp); vec2 p=wp.xz*17.; vec3 n=normalize(vec3(sin(p.x*1.7+t*1.3)+sin(p.y*2.3-t*1.1+p.x),26.,cos(p.y*1.9+t*1.2)+sin(p.x*2.9+t*.9)));
      float ca=pow(.5+.5*sin(p.x*2.1+sin(p.y*2.7+t)*1.6+t*.8)*sin(p.y*2.3+sin(p.x*2.2-t*.9)*1.5),6.); vec3 c=mix(vec3(.02,.2,.3)*1.1,vec3(.05,.42,.55)*1.25,on)+ca*mix(vec3(.02,.12,.15),vec3(.4,.6,.6),on)*.3; c+=env(reflect(-v,n))*fres(v,n,.04); gl_FragColor=vec4(done(c),1.);} `)); q.position.set(x, y, h + 0.02); });
    // glass balustrades
    (d.extra.rails || []).forEach(([x, y, h, w]) => { const q = add(new T.PlaneGeometry(w, 0.98), sh(u(), 'void main(){ vec3 v=normalize(cameraPosition-wp),n=N(); gl_FragColor=vec4(done(env(reflect(-v,n))*.6+vec3(.05,.09,.1)*(.2+on)),.16+.4*fres(v,n,.04)*on);}', undefined, { transparent: true, depthWrite: false })); q.rotation.x = Math.PI / 2; q.position.set(x, y, h + 0.5); });
    // solar panels: fly in and land one after another
    const plan = { value: 0 };
    const PV = (tx) => sh(u({ m: { value: tx }, plan }), `uniform sampler2D m; uniform float plan; void main(){ vec3 v=normalize(cameraPosition-wp),n=N(); bool top=op.y>.02; vec3 b=top?lin(texture2D(m,vu).rgb):vec3(.12,.13,.15); vec3 c=b*lit(dot(n,sun)); vec3 r=reflect(-v,n);
      if(top){ c+=env(r)*fres(v,n,.045)*.9+(1.-on)*vec3(.018,.04,.1)*(.75+.35*sin(wp.x*1.1+wp.z*.6)); float sw=wp.x*.9+wp.z*.35-t*.9; c+=vec3(1.,.93,.8)*pow(.5+.5*sin(sw),40.)*.16*on; }
      vec2 q=min(vu,1.-vu); float ed=top?1.-smoothstep(.03,.07,min(q.x,q.y*1.6)):1.; vec3 h=mix(vec3(.10,.42,.95),vec3(.02,.16,.55),ed)*(.85+.25*sin(wp.x*2.4-t*2.6));
      gl_FragColor=vec4(mix(done(c),h,plan),mix(1.,.42+.5*ed,plan)); }`, undefined, { transparent: true });
    // one solar panel per instance; the page sets how many are on the roof and whether they are a plan or real
    const L = d.panels, im = new T.InstancedMesh(new T.BoxGeometry(L[0][5], 0.05, L[0][6]), PV(pvTex[0]), L.length); im.frustumCulled = false; im.renderOrder = 2; inner.add(im);
    const k0 = L.map(() => 0); let want = 0, since = -9, wantPlan = 0;
    anim.push((t, s, e, dt) => {
      plan.value += (wantPlan - plan.value) * Math.min(1, dt * 4); let ch = 0;
      L.forEach((p, i) => { const go = i < want ? 1 : 0, order = go ? i : L.length - i; if (k0[i] === go || t - since < order * 0.045) return; k0[i] = clamp(k0[i] + Math.sign(go - k0[i]) * dt / (go ? 0.75 : 0.35)); ch = 1;
        const q = k0[i], b2 = back(q); dummy.position.set(p[0] + (1 - b2) * 3, p[2] + (1 - b2) * 8, -p[1] + (1 - b2) * 2); dummy.rotation.set(p[3] + (1 - b2) * 1.4, 0, (1 - b2) * 0.7); dummy.scale.setScalar(Math.max(0.0001, smooth(q * 2.4))); dummy.updateMatrix(); im.setMatrixAt(i, dummy.matrix); shadow(i, q); });
      if (ch) im.instanceMatrix.needsUpdate = sm.instanceMatrix.needsUpdate = true; });
    L.forEach((p, i) => { dummy.scale.setScalar(0.0001); dummy.updateMatrix(); im.setMatrixAt(i, dummy.matrix); });
    // the stored light has 48 panels in it: cover their rails and shadows, then draw a shadow only under panels that are there
    const cover = (x0, x1, y0, y1, h, dc, nc) => { const w = x1 - x0, l = y1 - y0, q = new T.Mesh(new T.PlaneGeometry(w, l), new T.ShaderMaterial({ transparent: true, toneMapped: false, uniforms: { on, d: { value: new T.Vector3(...dc).divideScalar(255) }, n: { value: new T.Vector3(...nc).divideScalar(255) }, z: { value: new T.Vector2(w, l) } },
      vertexShader: 'varying vec2 v;void main(){v=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: 'varying vec2 v;uniform float on;uniform vec3 d,n;uniform vec2 z;void main(){vec2 e=min(v,1.-v)*z;float a=smoothstep(0.,.35,min(e.x,e.y));vec3 w=mix(vec3(1.),vec3(1.12,.86,.62),clamp(on*(1.-on)*2.6,0.,.7));gl_FragColor=vec4(mix(n*1.12,d*w,on),a);}' })); q.rotation.x = -Math.PI / 2; q.position.set((x0 + x1) / 2, h, -(y0 + y1) / 2); q.renderOrder = 1; inner.add(q); };
    cover(-10.75, 3.55, -3.1, 5.75, 7.262, [213, 214, 217], [80, 122, 184]); cover(3.3, 10.62, -0.65, 7.45, 3.9, [209, 210, 211], [90, 114, 166]);
    const sg = new T.PlaneGeometry(1.2, 1.9).rotateX(-Math.PI / 2), sm = new T.InstancedMesh(sg, new T.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { on, plan }, vertexShader: 'varying vec2 v;void main(){v=uv;gl_Position=projectionMatrix*modelViewMatrix*instanceMatrix*vec4(position,1.);}', fragmentShader: 'varying vec2 v;uniform float on,plan;void main(){vec2 e=min(v,1.-v);float a=smoothstep(0.,.04,e.x)*smoothstep(0.,.1,e.y);gl_FragColor=vec4(.10,.16,.27,a*(.35+.2*on)*(1.-plan));}' }), L.length); sm.frustumCulled = false; sm.renderOrder = 1.5; inner.add(sm);
    const shadow = (i, q) => { const p = L[i]; dummy.position.set(p[0] - 0.14, p[2] > 5 ? 7.275 : 3.915, -p[1] - 0.3); dummy.rotation.set(0, 0, 0); dummy.scale.setScalar(Math.max(0.0001, smooth(q * 1.6 - 0.6))); dummy.updateMatrix(); sm.setMatrixAt(i, dummy.matrix); };
    L.forEach((_, i) => shadow(i, 0));
    const roof = (n, isPlan, snap) => { if (n !== want) { want = n; since = time.value; } wantPlan = isPlan ? 1 : 0; if (snap) { since = -99; plan.value = wantPlan; } };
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
    const cars = [];
    if (d.cars.length) d.cars.forEach(([x, y, a, c]) => {
      const col = [0xe9edf2, 0x1b2a44, 0x8d1414][c], m = sh(u({ c: { value: new T.Color(col) } }), 'uniform vec3 c; varying float k; void main(){ vec3 v=normalize(cameraPosition-wp),n=N(); int i=int(k+.5); vec3 b=i==0?c:i==1?vec3(.01,.012,.016):i==2?vec3(.015):i==3?vec3(.35):i==4?vec3(.5,.02,.01):vec3(.03); float f=i==2?0.:i==0?.05:i==1?.1:.12; vec3 q=b*lit(dot(n,sun)); if(f>0.) q+=env(reflect(-v,n))*fres(v,n,f); if(i==4) q+=vec3(.7,.03,.01)*(1.-on); gl_FragColor=vec4(done(q),1.);} ', ['attribute float a; varying float k;', 'k=a;'], { side: T.DoubleSide });
      const q = add(X.car, m); q.userData.x = x; cars.push(q); q.position.set(x, y, 0.06); q.rotation.z = a; q.scale.setScalar(0.001);
    });
    const E = d.extra, y3 = (q, x, y, h) => { q.position.set(x, h, -y); inner.add(q); return q; };
    (E.fans || []).forEach(([x, y, h]) => { const f = new T.Group(); for (let i = 0; i < 4; i++) { const b = new T.Mesh(new T.BoxGeometry(1.2, 0.03, 0.2), paint(0xaab2bd)); b.rotation.y = (i * Math.PI) / 4; f.add(b); } y3(f, x, y, h); anim.push((t, s, e) => { f.rotation.y = t * (1.5 + e * 8); }); });
    return { inner, cars, roof, light(v) { on.value = v; }, tick(t, s, e, dt) { time.value = t; anim.forEach((f) => f(t, s, e, dt)); } };
  }

  /* ---------- the house on its circuit-board base ---------- */
  const home = new T.Group(); S.add(home);
  const pm = new T.PMREMGenerator(R);
  new T.TextureLoader().load(o.files.sky, (t) => { t.mapping = T.EquirectangularReflectionMapping; t.encoding = T.sRGBEncoding; S.environment = pm.fromEquirectangular(t).texture; dirty = true; });
  S.add(new T.HemisphereLight(0xdfeaff, 0x8a6a30, 0.35));
  const key = new T.DirectionalLight(0xfff0d8, 2.1); key.position.set(4, 7, 4.5); key.castShadow = true; key.shadow.mapSize.set(2048, 2048); key.shadow.radius = 5; key.shadow.bias = -0.0006;
  Object.assign(key.shadow.camera, { left: -4, right: 4, top: 4, bottom: -4, near: 1, far: 18 }); S.add(key);
  const blob = tex(256, 256, (g) => { const l = g.createRadialGradient(128, 128, 20, 128, 128, 128); l.addColorStop(0, 'rgba(70,32,0,.62)'); l.addColorStop(0.55, 'rgba(90,42,0,.26)'); l.addColorStop(1, 'rgba(110,50,0,0)'); g.fillStyle = l; g.fillRect(0, 0, 256, 256); });
  const shade = (p, w, d, y) => { const m = new T.Mesh(new T.PlaneGeometry(w, d), new T.MeshBasicMaterial({ map: blob, transparent: true, depthWrite: false, toneMapped: false })); m.rotation.x = -Math.PI / 2; m.position.y = y; m.renderOrder = -1; p.add(m); return m; };
  const drop = shade(S, 9, 7.6, -1.05);
  put(home, slab(W, D, 0.3, 0.3, 0.05), mat(0x10182a, 0.3, 0.75), 0, -0.43, 0, false);
  const rim = new T.MeshBasicMaterial({ color: 0xffffff, toneMapped: false }); put(home, slab(W + 0.07, D + 0.07, 0.02, 0.32, 0.02), rim, 0, -0.27, 0, false);
  const pin = new T.InstancedMesh(new T.BoxGeometry(0.13, 0.05, 0.3), mat(0xd9a93e, 0.28, 0.95), 40); let n = 0;
  for (let k = 0; k < 11; k++) for (const q of [-1, 1]) { dummy.position.set(-2 + k * 0.4, -0.37, q * (D / 2 + 0.12)); dummy.rotation.set(0, 0, 0); dummy.scale.setScalar(1); dummy.updateMatrix(); pin.setMatrixAt(n++, dummy.matrix); }
  for (let k = 0; k < 9; k++) for (const q of [-1, 1]) { dummy.position.set(q * (W / 2 + 0.12), -0.37, -1.6 + k * 0.4); dummy.rotation.set(0, Math.PI / 2, 0); dummy.updateMatrix(); pin.setMatrixAt(n++, dummy.matrix); }
  home.add(pin);

  const json = (u) => fetch(u).then((r) => { if (!r.ok) throw new Error(u); return r.json(); });
  let loaded = 0; const part = (x) => { loaded++; if (o.onProgress) o.onProgress(Math.round(loaded / 4 * 100)); return x; };
  const pic = (u) => new Promise((ok, no) => new T.TextureLoader().load(u, (t) => { t.anisotropy = 8; ok(part(t)); }, undefined, no));
  const F = o.files, sunV = new T.Vector3(0.72, 0.72, 0.52).normalize(); let house = null;
  const shared = json(F.shared).then((j) => {
    const X = { trees: {}, leaf: {} };
    for (const k in j.trees) X.trees[k] = j.trees[k].map((q) => { const g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(Float32Array.from(dec(q.p, Int16Array), (v) => v / 20000), 3)); g.setAttribute('uv', new T.BufferAttribute(dec(q.u, Uint8Array), 2, true)); g.setIndex(new T.BufferAttribute(dec(q.i, Uint16Array), 1)); g.computeVertexNormals(); return { geo: g, leaf: q.leaf }; });
    const im = {}; for (const k in F.leaves) im[k] = img(F.leaves[k], true); X.leaf = { oak: im.oak, ash: im.ash, aspen: im.aspen, bush: im.ash };
    const c = new T.BufferGeometry(); c.setAttribute('position', new T.BufferAttribute(Float32Array.from(dec(j.car.p, Int16Array)), 3)); c.setAttribute('a', new T.BufferAttribute(Float32Array.from(dec(j.car.k, Uint8Array)), 1)); c.setAttribute('uv', new T.BufferAttribute(new Float32Array((j.car.v) * 2), 2)); c.setIndex(new T.BufferAttribute(dec(j.car.i, Uint16Array), 1)); c.computeVertexNormals(); X.car = c; return part(X);
  });
  const ready = Promise.all([json(F.model).then(part), pic(F.day), pic(F.night), shared]).then(([d, a, b, X]) => { if (dead) return; house = site(home, d, a, b, sunV, X); house.roof(st.panels, st.plan, still.matches); house.light(st.light); dirty = true; });

  /* ---------- light that flows: power around the house, links on the entity map ---------- */
  const flowMat = (c) => new T.ShaderMaterial({ transparent: true, depthWrite: false, toneMapped: false, uniforms: { t: { value: 0 }, on: { value: 0 }, dir: { value: 1 }, c: { value: new T.Color(c) }, dash: { value: 0 }, hot: { value: 0 } },
    vertexShader: 'varying vec2 v;void main(){v=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader: 'varying vec2 v;uniform float t,on,dir,dash,hot;uniform vec3 c;void main(){float p=fract(v.x*2.-t*.5*dir);float d=smoothstep(.55,1.,p);if(dash>.5&&fract(v.x*16.)>.5)discard;vec3 k=mix(c,vec3(1.),d*(1.-dash)*.85);gl_FragColor=vec4(k,on*(dash>.5?.55:.75+.25*d)*(.75+.25*hot));}' });
  const P = (x, y, h) => new T.Vector3(x * K, h * K, -y * K); // metres on the model to scene units
  const tube = (g, pts, r, c) => { const m = new T.Mesh(new T.TubeGeometry(new T.CatmullRomCurve3(pts, false, 'catmullrom', 0.08), 90, r, 8), flowMat(c)); m.renderOrder = 4; g.add(m); return m; };
  const flows = {
    solar: tube(home, [P(1.6, -4.2, 7.6), P(1.95, -4.75, 7.3), P(1.95, -4.75, 5), P(2.1, -4.7, 4.1), P(3.4, -4.35, 2.6), P(3.55, -4.3, 1.9)], 0.032, 0xff9d00),
    grid: tube(home, [P(3.7, -4.5, 0.45), P(3.9, -5.6, 0.2), P(3.9, -9, 0.2), P(4.6, -9.9, 0.2), P(12.6, -9.9, 0.2)], 0.032, 0x0b63d6),
    home: tube(home, [P(3.3, -4.4, 1.5), P(2.2, -4.5, 1.1), P(0.6, -4.2, 0.35), P(-3.5, -4.2, 0.35), P(-7.5, -4.0, 0.35)], 0.032, 0x0b63d6),
    car: tube(home, [P(4.1, -4.7, 1.1), P(5, -5, 0.25), P(5.4, -5.6, 0.25), P(5.7, -6.2, 0.55)], 0.032, 0x0e9f6e)
  };

  /* ---------- equipment showroom: true sizes in metres, generic shapes ---------- */
  const shop = new T.Group(); S.add(shop); shop.visible = false; const items = [];
  const phys = (c, r, m = 0, cc = 0.6) => new T.MeshPhysicalMaterial({ color: c, roughness: r, metalness: m, clearcoat: cc, clearcoatRoughness: 0.12 });
  const rbox = (p, w, h, d, r, m, x = 0, y = 0, z = 0) => { // rounded box standing on y
    const s = new T.Shape(), a = w / 2, b = h / 2; s.moveTo(-a + r, -b); s.lineTo(a - r, -b); s.absarc(a - r, -b + r, r, -Math.PI / 2, 0); s.lineTo(a, b - r); s.absarc(a - r, b - r, r, 0, Math.PI / 2); s.lineTo(-a + r, b); s.absarc(-a + r, b - r, r, Math.PI / 2, Math.PI); s.lineTo(-a, -b + r); s.absarc(-a + r, -b + r, r, Math.PI, Math.PI * 1.5);
    const bv = Math.min(0.02, d / 5, r * 0.4), g = new T.ExtrudeGeometry(s, { depth: d - bv * 2, bevelSize: bv, bevelThickness: bv, bevelOffset: -bv, bevelSegments: 5, curveSegments: 14 }); g.translate(0, 0, -(d - bv * 2) / 2); return put(p, g, m, x, y + h / 2, z);
  };
  const face = (p, w, h, draw, x, y, z, e = 1) => { const t = tex(512, Math.round(512 * h / w), draw), m = new T.Mesh(new T.PlaneGeometry(w, h), new T.MeshStandardMaterial({ map: t, emissiveMap: t, emissive: 0xffffff, emissiveIntensity: e, roughness: 0.15 })); m.position.set(x, y, z); p.add(m); return m; };
  const white = phys(0xdde1e6, 0.36), dark = phys(0x14181f, 0.25, 0.2), steel = phys(0xc3c9d0, 0.28, 0.95, 0.2), grey = phys(0x5a626d, 0.45, 0.5), rub = mat(0x0c0d10, 0.75);
  const screen = (big, small, col) => (g, w, h) => { g.fillStyle = '#05080f'; g.fillRect(0, 0, w, h); g.fillStyle = col; g.font = '700 ' + h * 0.42 + 'px Arial'; g.textAlign = 'center'; g.fillText(big, w / 2, h * 0.52); g.fillStyle = '#b9c7dc'; g.font = '500 ' + h * 0.17 + 'px Arial'; g.fillText(small, w / 2, h * 0.8); };
  const build = [
    (g) => { // solar panel, leaning on a rail
      const p = new T.Group(); p.rotation.x = -0.32; p.position.set(0, 0.03, 0.18); g.add(p); const w = 1.13, h = 1.76;
      rbox(p, w, h, 0.035, 0.012, dark); const cell = tex(1024, 1595, (c, a, b) => { c.fillStyle = '#04060d'; c.fillRect(0, 0, a, b); const nx = 6, ny = 18, m = 22; for (let i = 0; i < nx; i++) for (let j = 0; j < ny; j++) { const x = m + i * (a - 2 * m) / nx, half = j >= ny / 2 ? 14 : 0, y = m + half + j * (b - 2 * m - 14) / ny, q = (a - 2 * m) / nx - 5, r = (b - 2 * m - 14) / ny - 4; const l = c.createLinearGradient(x, y, x + q, y + r); l.addColorStop(0, '#0d1738'); l.addColorStop(1, '#0a1028'); c.fillStyle = l; c.fillRect(x, y, q, r); c.fillStyle = 'rgba(170,186,220,.34)'; for (let k = 1; k < 12; k++) c.fillRect(x + q * k / 12, y, 1.4, r); } });
      const gl = new T.Mesh(new T.PlaneGeometry(w - 0.03, h - 0.03), new T.MeshPhysicalMaterial({ map: cell, color: 0x8a8f9c, roughness: 0.35, clearcoat: 1, clearcoatRoughness: 0.03, reflectivity: 0.35, envMapIntensity: 0.55 })); gl.position.set(0, h / 2, 0.0185); gl.receiveShadow = true; p.add(gl);
      for (const x of [-0.4, 0.4]) { const l = box(g, 0.035, 1.35, 0.035, steel, x, 0, -0.46); l.rotation.x = 0.16; }
    },
    (g) => { // hybrid inverter on a wall plate
      box(g, 1.1, 1.75, 0.06, phys(0xe9e4da, 0.85, 0, 0), 0, 0, -0.18); rbox(g, 0.52, 0.62, 0.2, 0.05, white, 0, 0.75, 0); rbox(g, 0.52, 0.1, 0.2, 0.03, dark, 0, 0.66, 0.002);
      face(g, 0.2, 0.1, screen('9.4 kW', 'Solar now', '#ffd34d'), 0, 1.17, 0.103, 0.9); for (let i = 0; i < 3; i++) put(g, new T.SphereGeometry(0.009, 16, 12), new T.MeshStandardMaterial({ color: 0x35e59a, emissive: 0x35e59a, emissiveIntensity: 1.6 }), -0.03 + i * 0.03, 1.08, 0.1);
      for (let i = 0; i < 22; i++) box(g, 0.006, 0.5, 0.05, grey, -0.24 + i * 0.0228, 0.8, -0.125); for (const x of [-0.16, -0.05, 0.06, 0.17]) cyl(g, 0.016, 0.016, 0.66, rub, x, 0, 0);
    },
    (g) => { // battery tower: 7 modules
      rbox(g, 0.62, 0.08, 0.4, 0.02, dark); for (let i = 0; i < 7; i++) { rbox(g, 0.6, 0.2, 0.37, 0.028, white, 0, 0.09 + i * 0.208, 0); box(g, 0.594, 0.006, 0.36, rub, 0, 0.288 + i * 0.208, 0, false); } rbox(g, 0.6, 0.22, 0.37, 0.03, dark, 0, 1.55, 0);
      face(g, 0.26, 0.12, screen('72%', 'Charging', '#4df0a8'), -0.12, 1.66, 0.187, 0.9); const l = box(g, 0.012, 1.3, 0.004, new T.MeshStandardMaterial({ color: 0x35e59a, emissive: 0x35e59a, emissiveIntensity: 1.7 }), 0.24, 0.16, 0.187, false); g.userData.tick = (t) => { l.material.emissiveIntensity = 1.4 + Math.sin(t * 2.2) * 0.6; };
    },
    (g) => { // EV charger with a coiled cable
      box(g, 0.9, 1.75, 0.06, phys(0x8b5a34, 0.7, 0, 0), 0, 0, -0.16); for (let i = 0; i < 9; i++) box(g, 0.006, 1.75, 0.064, rub, -0.4 + i * 0.1, 0, -0.16, false);
      rbox(g, 0.29, 0.44, 0.14, 0.05, white, 0, 0.98, -0.05); const l = new T.Mesh(new T.TorusGeometry(0.075, 0.008, 12, 60), new T.MeshStandardMaterial({ color: 0x35e59a, emissive: 0x35e59a, emissiveIntensity: 1.6 })); l.position.set(0, 1.28, 0.024); g.add(l); g.userData.tick = (t) => { l.material.emissiveIntensity = 1.3 + Math.sin(t * 3) * 0.8; };
      const pts = []; for (let i = 0; i <= 140; i++) { const a = i / 140 * Math.PI * 2 * 3.5; pts.push(new T.Vector3(Math.sin(a) * (0.2 + i * 0.0002), 0.72 + Math.cos(a) * 0.24, -0.02 + i * 0.0008)); } pts.unshift(new T.Vector3(0, 0.99, -0.03)); put(g, new T.TubeGeometry(new T.CatmullRomCurve3(pts), 420, 0.0125, 10), rub, 0, 0, 0);
      const h = new T.Group(); h.position.set(0.2, 0.62, 0.11); h.rotation.z = -0.5; g.add(h); put(h, new T.CylinderGeometry(0.03, 0.036, 0.16, 28), dark, 0, 0, 0); put(h, new T.CylinderGeometry(0.038, 0.038, 0.05, 28), steel, 0, 0.1, 0);
    },
    (g) => { // heat pump hot water
      cyl(g, 0.31, 0.31, 1.28, white, 0, 0.08, 0, 72); put(g, new T.SphereGeometry(0.31, 64, 24, 0, Math.PI * 2, 0, Math.PI / 2).scale(1, 0.24, 1), white, 0, 1.36, 0); cyl(g, 0.317, 0.317, 0.035, dark, 0, 0.62, 0, 72); cyl(g, 0.28, 0.3, 0.08, dark, 0, 0, 0, 48);
      face(g, 0.2, 0.1, screen('62°C', 'Heating on solar', '#ffd34d'), 0, 1.06, 0.316, 0.9);
      const f = new T.Group(); f.position.set(0.72, 0, 0); g.add(f); rbox(f, 0.62, 0.56, 0.28, 0.03, white, 0, 0.05, 0); const c = new T.Mesh(new T.CircleGeometry(0.215, 60), rub); c.position.set(-0.05, 0.33, 0.1405); f.add(c); const b = new T.Group(); b.position.set(-0.05, 0.33, 0.144); f.add(b); for (let i = 0; i < 5; i++) { const q = new T.Mesh(new T.CircleGeometry(0.2, 20, i * Math.PI * 0.4, 0.75), new T.MeshStandardMaterial({ color: 0x6a7380, roughness: 0.4, side: T.DoubleSide })); b.add(q); }
      for (let i = 1; i < 7; i++) { const q = new T.Mesh(new T.TorusGeometry(i * 0.034, 0.0032, 8, 60), steel); q.position.set(-0.05, 0.33, 0.156); f.add(q); } for (const y of [0.22, 0.4]) { const p = put(g, new T.CylinderGeometry(0.014, 0.014, 0.2, 14), steel, 0.38, y, -0.02); p.rotation.z = Math.PI / 2; } g.userData.tick = (t) => { b.rotation.z = -t * 7; };
    }
  ];
  build.forEach((f, i) => { const g = new T.Group(), spin = new T.Group(); g.add(spin); f(spin); const pl = put(g, new T.CylinderGeometry(1.0, 1.04, 0.1, 96), phys(0x10182a, 0.22, 0.5, 1), 0, -0.052, 0); pl.castShadow = false; put(g, new T.TorusGeometry(1.0, 0.012, 12, 120).rotateX(Math.PI / 2), mat(0xe2ae3a, 0.2, 1), 0, -0.004, 0, false); shade(g, 3.6, 3.2, -0.14); shop.add(g); items.push({ g, spin, x: 0, k: 0 }); });

  /* ---------- views, state and camera ---------- */
  // look: point in metres on the house; d: distance; az, el: angles; every view keeps the whole subject in the free area
  const V = {
    home: { l: [0, 0, 1.6], d: 17.5, az: 0.42, el: 0.5 }, roof: { l: [-0.5, -0.5, 1.8], d: 17.6, az: 0.25, el: 0.86 }, money: { l: [0.4, -2.5, 2.6], d: 16.8, az: -0.5, el: 0.42 },
    drive: { l: [4.6, -5.2, 1.2], d: 15.6, az: 0.62, el: 0.4 }, power: { l: [0.6, -3.4, 2.3], d: 16.6, az: 0.34, el: 0.4 }, door: { l: [-3.4, -4.8, 1.8], d: 15, az: -0.34, el: 0.3 },
    shop: { l: [0, 0, 4.1], d: 8.4, az: 0, el: 0.13 }
  };
  const st = { view: 'home', panels: 0, plan: 0, light: 1, item: 0, flow: {} };
  const cur = { l: P(0, 0, 1.6), d: 34, az: -0.9, el: 0.95, light: 1, ox: 0, oy: 0, sh: 0 }, tgt = new T.Vector3(), v = new T.Vector3();
  let dead = false, paused = false, W0 = 1, H0 = 1, now = 0, prev = 0, raf = 0, ratio = 2, mx = 0, my = 0, px = 0, py = 0, spinBy = 0, spin = 0, slow = 0, frames = 0;
  function size() { const w = root.clientWidth, h = root.clientHeight; if (!w || !h) return; W0 = w; H0 = h; R.setPixelRatio(Math.min(devicePixelRatio || 1, ratio, Math.sqrt(4.5e6 / (w * h)))); R.setSize(w, h, false); cam.aspect = w / h; dirty = true; }
  function frame(dt, calm) {
    const q = V[st.view], a = o.area(), e = calm ? 1 : 1 - Math.exp(-dt * 2.6), t = now;
    // make the subject fit the free part of the screen, whatever its shape
    const need = st.view === 'shop' ? 3.3 : 6.1 * q.d / 17.5, tall = st.view === 'shop' ? 2.5 : 4.4 * q.d / 17.5, half = Math.tan(cam.fov * Math.PI / 360) * 2;
    const d = Math.max(need / (half * a.w / H0), tall / (half * a.h / H0));
    tgt.set(q.l[0] * K, q.l[2] * K, -q.l[1] * K); cur.l.lerp(tgt, e); cur.d += (d - cur.d) * e; spin += (spinBy - spin) * (calm ? 1 : 0.12);
    const free = st.view === 'shop' ? 0 : spin; cur.az += (q.az - cur.az) * e; cur.el += (q.el - cur.el) * e; cur.light += (st.light - cur.light) * (calm ? 1 : Math.min(1, dt * 5));
    cur.ox += (a.x + a.w / 2 - W0 / 2 - cur.ox) * e; cur.oy += (a.y + a.h / 2 - H0 / 2 - cur.oy) * e; px += (mx - px) * 0.05; py += (my - py) * 0.05;
    const az = cur.az + free + px * 0.07 + (calm ? 0 : Math.sin(t * 0.22) * 0.07), el = clamp(cur.el - py * 0.05, 0.08, 1.4);
    cam.position.set(cur.l.x + Math.sin(az) * Math.cos(el) * cur.d, cur.l.y + Math.sin(el) * cur.d, cur.l.z + Math.cos(az) * Math.cos(el) * cur.d); cam.lookAt(cur.l); cam.setViewOffset(W0, H0, -cur.ox, -cur.oy, W0, H0); cam.updateMatrixWorld();
    cur.sh += ((st.view === 'shop' ? 1 : 0) - cur.sh) * (calm ? 1 : Math.min(1, dt * 6));
    home.visible = cur.sh < 0.97; home.scale.setScalar(Math.max(0.001, 1 - smooth(cur.sh))); home.position.y = calm ? 0 : Math.sin(t * 0.9) * 0.035; drop.visible = home.visible; drop.scale.setScalar(1 - smooth(cur.sh) * 0.99);
    shop.visible = cur.sh > 0.03;
    if (house) { house.light(cur.light); house.tick(t, 99, 1, calm ? 99 : dt); }
    rim.color.setRGB(1, 0.92 - 0.2 * (1 - cur.light), 0.62 + 0.2 * Math.sin(t * 1.5) * 0.4);
    for (const k in flows) { const f = flows[k].material.uniforms, w = st.flow[k] || 0; f.t.value = t; f.dir.value = w < 0 ? -1 : 1; f.on.value += ((w ? 1 : 0) - f.on.value) * e; flows[k].visible = f.on.value > 0.02; }
    if (shop.visible) { shop.position.set(0, 0, 0); shop.scale.setScalar(Math.max(0.001, smooth(cur.sh)) ); items.forEach((q, i) => { const w = i - st.item; q.x += (w * 2.9 - q.x) * e; q.g.position.set(q.x, 0, -Math.abs(q.x) * 0.55); q.g.visible = Math.abs(q.x) < 5; q.spin.rotation.y = (i === 4 ? -0.35 : 0.45) + (i === st.item ? spin + (calm ? 0 : Math.sin(t * 0.5) * 0.45) : 0); if (q.spin.userData.tick) q.spin.userData.tick(t); }); }
    R.render(S, cam);
    if (o.onFrame) o.onFrame(project, cur);
  }
  function project(p, scale = true) { v.set(p[0], p[1], p[2]); if (scale) v.set(p[0] * K, p[2] * K + home.position.y, -p[1] * K); v.project(cam); return [(v.x + 1) * W0 / 2, (1 - v.y) * H0 / 2]; }
  function loop(ms) {
    if (dead) return; raf = requestAnimationFrame(loop); const gap = ms - prev, dt = Math.min(0.08, gap / 1000 || 0); prev = ms; if (paused || document.hidden) return;
    if (gap < 1000 && ++frames > 20) { slow += gap; if (frames === 60) { if (slow / 40 > 30 && ratio > 0.7) { ratio = Math.min(ratio, R.getPixelRatio()) * 0.78; size(); } slow = 0; frames = 0; } }
    if (still.matches) { if (dirty) { dirty = false; now += 3; frame(1, true); } return; }
    now += dt; frame(dt, false);
  }
  // drag to look around; it swings back when you change page
  let grab = null; canvas.addEventListener('pointerdown', (e) => { grab = { x: e.clientX, s: spinBy }; });
  const move = (e) => { if (grab) { spinBy = grab.s - (e.clientX - grab.x) * (st.view === 'shop' ? -0.012 : 0.006); dirty = true; } if (e.pointerType !== 'touch') { mx = e.clientX / innerWidth * 2 - 1; my = e.clientY / innerHeight * 2 - 1; } }, up = () => { grab = null; };
  addEventListener('pointermove', move); addEventListener('pointerup', up); addEventListener('pointercancel', up);
  const wro = new ResizeObserver(size); wro.observe(root); size(); raf = requestAnimationFrame(loop);
  return {
    ready, project,
    pause(v) { paused = v; dirty = true; },
    destroy() { dead = true; cancelAnimationFrame(raf); wro.disconnect(); removeEventListener('pointermove', move); removeEventListener('pointerup', up); removeEventListener('pointercancel', up); S.traverse((m) => { if (m.geometry) m.geometry.dispose(); [].concat(m.material || []).forEach((q) => { for (const k in q.uniforms || {}) { const x = q.uniforms[k].value; if (x && x.isTexture) x.dispose(); } if (q.map) q.map.dispose(); q.dispose(); }); }); pm.dispose(); R.dispose(); R.forceContextLoss(); },
    set(p) { if (p.view && p.view !== st.view) spinBy = 0; if (p.item != null && p.item !== st.item) spinBy = 0; Object.assign(st, p); if (house) { house.roof(st.panels, st.plan, still.matches); } dirty = true; },
    /** Test helper: move the clock on without waiting. */
    step(s) { const r = R.render; R.render = () => {}; for (let i = 0; i < s * 30; i++) { now += 1 / 30; frame(1 / 30, false); } R.render = r; now += 1 / 30; frame(1 / 30, false); }
  };
}
