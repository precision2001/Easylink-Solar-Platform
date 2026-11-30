/* eslint-disable */
// @ts-nocheck
/**
 * Installer landing redesign (Nov 2026): hero AI core, six scope films, animated
 * coverage map and the reviews carousel. Ported from the approved prototype.
 * Runs once on mount inside the .elx root and returns a cleanup function.
 */
export function initInstallerRedesign(root: HTMLElement): () => void {
let alive=true,raf=0;
const $=(id)=>root.querySelector('#elx-'+id);

const RM = matchMedia('(prefers-reduced-motion: reduce)').matches;
const NAVY='#09234a', CY='#05afd1', CY2='#3fd3f0', YL='#ffde0b';
const clamp=(v,a=0,b=1)=>v<a?a:v>b?b:v;
const P=(t,a,b)=>clamp((t-a)/(b-a));
const E=x=>1-Math.pow(1-clamp(x),3);
const lerp=(a,b,k)=>a+(b-a)*k;
function rnd(s){return()=>{s=(s*16807)%2147483647;return(s-1)/2147483646}}
const esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));

/* ---------- shared drawing helpers (film space 1200 × 502, 2.39:1) ---------- */
const FW=1200, FH=502;
function rr(c,x,y,w,h,r){c.beginPath();c.moveTo(x+r,y);c.arcTo(x+w,y,x+w,y+h,r);c.arcTo(x+w,y+h,x,y+h,r);c.arcTo(x,y+h,x,y,r);c.arcTo(x,y,x+w,y,r);c.closePath()}
function T(c,s,x,y,o={}){c.font=`${o.w||500} ${o.s||16}px ${o.f||'"Source Sans 3"'},sans-serif`;c.fillStyle=o.c||'#fff';c.textAlign=o.a||'left';c.textBaseline=o.b||'alphabetic';c.globalAlpha=o.al??1;c.fillText(s,x,y);c.globalAlpha=1}
function poly(c,pts){c.beginPath();pts.forEach((p,i)=>i?c.lineTo(p[0],p[1]):c.moveTo(p[0],p[1]));c.closePath()}
function check(c,x,y,s,col,k=1){c.strokeStyle=col;c.lineWidth=s/5;c.lineCap='round';c.lineJoin='round';c.beginPath();c.moveTo(x,y);const a=E(k*2),b=E(k*2-1);c.lineTo(x+s*.35*a,y+s*.35*a);if(k>.5)c.lineTo(x+s*.35+s*.65*b,y+s*.35-s*.75*b);c.stroke()}
function bg(c,t,seed=1){
  const g=c.createRadialGradient(FW*.5,FH*.35,40,FW*.5,FH*.5,FW*.75);g.addColorStop(0,'#0e3266');g.addColorStop(1,'#030d1f');
  c.fillStyle=g;c.fillRect(0,0,FW,FH);
  c.strokeStyle='rgba(63,211,240,.06)';c.lineWidth=1;c.beginPath();
  for(let x=0;x<=FW;x+=40){c.moveTo(x,0);c.lineTo(x,FH)}for(let y=0;y<=FH;y+=40){c.moveTo(0,y);c.lineTo(FW,y)}c.stroke();
  const r=rnd(seed*97+3);
  for(let i=0;i<46;i++){const sp=4+r()*14,x=(r()*FW+t*sp)%FW,y=(r()*FH-t*sp*.4+FH*4)%FH;c.fillStyle=`rgba(${r()>.8?'255,222,11':'63,211,240'},${.15+r()*.35})`;c.beginPath();c.arc(x,y,r()*1.8+.4,0,7);c.fill()}
}
function label(c,s){T(c,'EasyLink AI',40,44,{w:700,s:15,f:'"Source Sans 3"',c:CY2});T(c,'· '+s,138,44,{w:500,s:15,f:'"Source Sans 3"',c:'#a9c0dc'})}
function card(c,x,y,w,h,a=1){c.globalAlpha=a;rr(c,x,y,w,h,14);c.fillStyle='rgba(10,36,72,.92)';c.fill();c.strokeStyle='rgba(63,211,240,.35)';c.lineWidth=1.2;c.stroke();c.globalAlpha=1}
function bookends(c,t,f){
  const a=1-P(t,1.1,1.9);
  if(a>0){c.fillStyle=`rgba(2,8,20,${a})`;c.fillRect(0,0,FW,FH);const k=E(P(t,0,.9));
    T(c,f.kicker,FW/2,FH/2-44,{a:'center',s:16,w:600,f:'"Source Sans 3"',c:CY2,al:a*k});
    T(c,f.title,FW/2,FH/2+12,{a:'center',s:46,w:700,f:'"Source Sans 3"',al:a*k});
    c.fillStyle=YL;c.globalAlpha=a;c.fillRect(FW/2-60*k,FH/2+40,120*k,3);c.globalAlpha=1}
  const b=P(t,f.dur-1.6,f.dur-.6);
  if(b>0){c.fillStyle=`rgba(2,8,20,${b*.94})`;c.fillRect(0,0,FW,FH);
    const g=c.createRadialGradient(FW/2,FH/2-50,2,FW/2,FH/2-50,34);g.addColorStop(0,'#fff7b0');g.addColorStop(.5,YL);g.addColorStop(1,'rgba(255,222,11,0)');
    c.globalAlpha=b;c.fillStyle=g;c.beginPath();c.arc(FW/2,FH/2-50,34,0,7);c.fill();c.globalAlpha=1;
    T(c,f.end,FW/2,FH/2+22,{a:'center',s:34,w:700,f:'"Source Sans 3"',al:b});
    T(c,'easylinksolar.com.au/installers',FW/2,FH/2+62,{a:'center',s:17,c:'#a9c0dc',al:b})}
}

/* ---------- Australia geometry (shared by film 2 and the coverage map) ---------- */
const COAST=[[-12.5,130.8],[-11.2,132.6],[-12.2,136.8],[-14.9,135.6],[-17.6,140.8],[-14,141.6],[-10.7,142.5],[-14.5,144],[-16.9,145.8],[-19.3,146.8],[-22,149.6],[-24.9,152.4],[-28.2,153.6],[-32.9,151.8],[-34.4,150.9],[-37.5,149.9],[-38,147.5],[-39.1,146.4],[-38.3,144.6],[-38.7,143],[-38,140.9],[-35.6,138.1],[-34.2,138.4],[-33,137.6],[-34.9,135.6],[-32,133.6],[-31.5,131],[-31.7,128.9],[-33.9,123.5],[-34.9,118],[-34.4,115.1],[-31.9,115.8],[-28.8,114.6],[-26,113.3],[-22,113.8],[-20.3,118.6],[-18,122.2],[-15,124.5],[-14,126.9],[-15,129.6]];
const TAS=[[-40.8,144.7],[-40.9,148.3],[-43.2,147.9],[-43.6,146.9],[-42.2,145.3]];
const HUBS=[['Darwin',-12.46,130.84],['Cairns',-16.92,145.77],['Noosa',-26.39,153.09],['Brisbane',-27.47,153.03],['Gold Coast',-28.02,153.4],['Tweed Heads',-28.18,153.54],['Byron Bay',-28.64,153.61],['Newcastle',-32.93,151.78],['Sydney',-33.87,151.21],['Wollongong',-34.42,150.89],['Melbourne',-37.81,144.96],['Geelong',-38.15,144.36],['Adelaide',-34.93,138.6],['Perth',-31.95,115.86]];
const proj=(x0,y0,w,h)=>(la,lo)=>[x0+(lo-112)/42*w, y0+(-la-10)/34*h];

/* ---------- film 1: roof designer ---------- */
const R={x0:340,x1:860,y0:110,y1:410,cy:260,d:150};
const FACES=[
  {n:'North · 22°',p:[[340,110],[860,110],[710,260],[490,260]],sh:'#5f6a7c',c:[600,170],best:1},
  {n:'East · 22°',p:[[860,110],[710,260],[860,410]],sh:'#535d6e',c:[808,260]},
  {n:'South · 22°',p:[[340,410],[860,410],[710,260],[490,260]],sh:'#3b4351',c:[600,350]},
  {n:'West · 22°',p:[[340,110],[490,260],[340,410]],sh:'#4a5363',c:[392,260]}];
const PTS=[[340,110],[860,110],[860,410],[340,410],[490,260],[710,260]];
const SEGS=[[0,1,CY],[1,2,CY],[2,3,CY],[3,0,CY],[0,4,YL],[1,5,YL],[2,5,YL],[3,4,YL],[4,5,YL]];
const PANELS=(()=>{const out=[],pw=36,ph=58,g=3,s=10;
  for(let row=0;row<2;row++){const ya=R.y0+s+row*(ph+g),yb=ya+ph;const inset=(yb-R.y0)/(R.cy-R.y0)*R.d+s;const L=R.x0+inset,Rt=R.x1-inset;const n=Math.floor((Rt-L+g)/(pw+g));const st=(L+Rt)/2-(n*(pw+g)-g)/2;for(let i=0;i<n;i++)out.push([st+i*(pw+g),ya,pw,ph])}return out})();
function film1(c,t){
  bg(c,t,1);
  c.fillStyle='#0f2a24';rr(c,280,70,640,380,18);c.fill();
  c.fillStyle='rgba(0,0,0,.45)';poly(c,[[352,124],[874,124],[874,424],[352,424]]);c.fill();
  FACES.forEach((f,i)=>{c.save();poly(c,f.p);c.fillStyle=f.sh;c.fill();c.clip();c.strokeStyle='rgba(255,255,255,.07)';c.lineWidth=1;c.beginPath();
    if(i%2===0)for(let y=100;y<420;y+=7){c.moveTo(330,y);c.lineTo(870,y)}else for(let x=330;x<870;x+=7){c.moveTo(x,100);c.lineTo(x,420)}c.stroke();c.restore()});
  const sc=P(t,.8,3.4);
  if(sc>0&&sc<1){const x=300+sc*620,g=c.createLinearGradient(x-90,0,x,0);g.addColorStop(0,'rgba(63,211,240,0)');g.addColorStop(1,'rgba(63,211,240,.35)');c.fillStyle=g;c.fillRect(x-90,80,90,360);c.fillStyle=CY2;c.fillRect(x,80,2,360)}
  const mt=P(t,3.4,6);
  if(mt>0){c.fillStyle=CY2;for(let x=356,i=0;x<846;x+=16,i++){if(i/31<mt){c.globalAlpha=.8*(1-P(t,8,9));c.fillRect(x,103,1.5,6);c.fillRect(x,411,1.5,6)}}c.globalAlpha=1}
  PTS.forEach((p,i)=>{const k=P(t,3.2+i*.42,3.7+i*.42);if(!k)return;const pul=(t*1.4+i*.3)%1;
    c.strokeStyle=`rgba(255,222,11,${.6*(1-pul)})`;c.lineWidth=1.5;c.beginPath();c.arc(p[0],p[1],6+pul*16,0,7);c.stroke();
    c.fillStyle=YL;c.beginPath();c.arc(p[0],p[1],5*E(k),0,7);c.fill();
    c.strokeStyle='rgba(255,222,11,.7)';c.lineWidth=1;c.beginPath();c.moveTo(p[0]-12,p[1]);c.lineTo(p[0]-7,p[1]);c.moveTo(p[0]+7,p[1]);c.lineTo(p[0]+12,p[1]);c.moveTo(p[0],p[1]-12);c.lineTo(p[0],p[1]-7);c.moveTo(p[0],p[1]+7);c.lineTo(p[0],p[1]+12);c.stroke()});
  if(t>3.8&&t<7.4){const a=P(t,3.8,4.3)*(1-P(t,6.8,7.4));card(c,500,58,200,34,a);T(c,'Corner fitted · ±100 mm',600,80,{a:'center',s:14,c:YL,al:a})}
  SEGS.forEach((s,i)=>{const k=E(P(t,6+i*.34,6.7+i*.34));if(!k)return;const a=PTS[s[0]],b=PTS[s[1]];c.strokeStyle=s[2];c.lineWidth=3;c.shadowColor=s[2];c.shadowBlur=10;c.beginPath();c.moveTo(a[0],a[1]);c.lineTo(lerp(a[0],b[0],k),lerp(a[1],b[1],k));c.stroke();c.shadowBlur=0});
  FACES.forEach((f,i)=>{const k=P(t,9.6+i*.4,10.4+i*.4);if(!k)return;poly(c,f.p);c.fillStyle=f.best?`rgba(255,222,11,${.16*k})`:`rgba(63,211,240,${.13*k})`;c.fill();
    if(!(f.best&&t>12))T(c,f.n,f.c[0],f.c[1],{a:'center',b:'middle',s:15,w:600,f:'"Source Sans 3"',c:f.best?YL:'#e0f2fe',al:k})});
  let placed=0;
  PANELS.forEach((p,i)=>{const k=P(t,12+i*.2,12.35+i*.2);if(!k)return;placed++;const dy=(1-E(k))*-26;
    c.globalAlpha=k;c.fillStyle='#0b1f45';c.fillRect(p[0],p[1]+dy,p[2],p[3]);c.strokeStyle='rgba(63,211,240,.85)';c.lineWidth=1.2;c.strokeRect(p[0]+.5,p[1]+dy+.5,p[2]-1,p[3]-1);
    c.strokeStyle='rgba(63,211,240,.25)';c.lineWidth=.8;c.beginPath();for(let j=1;j<4;j++){c.moveTo(p[0],p[1]+dy+p[3]*j/4);c.lineTo(p[0]+p[2],p[1]+dy+p[3]*j/4)}c.moveTo(p[0]+p[2]/2,p[1]+dy);c.lineTo(p[0]+p[2]/2,p[1]+dy+p[3]);c.stroke();c.globalAlpha=1});
  label(c,'Roof Designer');
  const lines=[[1,'Reading roof · building 1 of 1'],[3.4,'Intersection points: 6'],[6.2,'Roof lines traced: 9'],[9.8,'Faces: 4 · confirmed'],[12,'Setback: 100 mm'],[12.1,`Panels: ${placed} · ${(placed*.44).toFixed(1)} kW`]];
  const ra=P(t,.9,1.4);card(c,900,120,262,250,ra);
  T(c,'Live reading',920,152,{s:13,w:600,c:CY2,al:ra});
  lines.forEach((l,i)=>{const k=P(t,l[0],l[0]+.4);if(!k)return;T(c,l[1],920,186+i*30,{s:15,al:k,c:i===5?YL:'#e0f2fe'})});
  T(c,'Demo roof',1160,480,{a:'right',s:12,c:'#6f8db3'});
}

/* ---------- film 2: lead marketplace ---------- */
const P2=proj(70,22,570,462);
const C2=COAST.map(p=>P2(p[0],p[1])),T2=TAS.map(p=>P2(p[0],p[1])),H2=HUBS.map(h=>P2(h[1],h[2]));
const LEADS=(()=>{const r=rnd(42),o=[];for(let i=0;i<26;i++){const h=H2[(i*5)%H2.length];o.push([h[0]+(r()-.5)*60,h[1]+(r()-.5)*44])}return o})();
const SYD=H2[8],INST=[[SYD[0]-62,SYD[1]-30],[SYD[0]-40,SYD[1]+34],[SYD[0]-86,SYD[1]+8],[SYD[0]+4,SYD[1]-58]];
function film2(c,t){
  bg(c,t,2);label(c,'Lead marketplace');
  const k=P(t,.4,2.6),n=Math.max(2,Math.floor(C2.length*k));
  c.beginPath();C2.slice(0,n).forEach((p,i)=>i?c.lineTo(p[0],p[1]):c.moveTo(p[0],p[1]));if(k>=1)c.closePath();
  c.fillStyle=`rgba(13,44,88,${.8*P(t,2,3)})`;if(k>=1)c.fill();c.strokeStyle='rgba(63,211,240,.7)';c.lineWidth=1.6;c.stroke();
  if(k>=1){poly(c,T2);c.fill();c.stroke()}
  H2.forEach((h,i)=>{const a=P(t,1.5+i*.15,1.9+i*.15);if(!a)return;const pul=(t*.8+i*.17)%1;c.strokeStyle=`rgba(255,222,11,${.5*(1-pul)*a})`;c.lineWidth=1.2;c.beginPath();c.arc(h[0],h[1],4+pul*14,0,7);c.stroke();c.fillStyle=YL;c.globalAlpha=a;c.beginPath();c.arc(h[0],h[1],4,0,7);c.fill();c.globalAlpha=1});
  let cnt=0;LEADS.forEach((l,i)=>{const a=P(t,4+i*.19,4.4+i*.19);if(!a)return;cnt++;const pg=P(t,4+i*.19,5.2+i*.19);
    c.strokeStyle=`rgba(63,211,240,${1-pg})`;c.lineWidth=1.5;c.beginPath();c.arc(l[0],l[1],3+pg*18,0,7);c.stroke();c.fillStyle=CY2;c.beginPath();c.arc(l[0],l[1],2.6,0,7);c.fill()});
  if(t>4){const a=P(t,4,4.5);card(c,40,66,176,58,a);T(c,'New leads today',58,90,{s:13,c:'#a9c0dc',al:a});T(c,String(cnt),58,114,{s:22,w:700,f:'"Source Sans 3"',al:a})}
  const ca=E(P(t,7.6,8.4));
  if(ca>0){const x=lerp(1200,690,ca);card(c,x,70,470,360);
    T(c,'Ready Site',x+24,104,{s:13,w:600,c:YL});T(c,'Penrith NSW · deposit paid',x+24,134,{s:22,w:700,f:'"Source Sans 3"'});
    [['System','6.6 kW solar + 13.5 kWh battery'],['Roof design','Attached · 15 panels north face'],['Status','Ready to install']].forEach((r,i)=>{T(c,r[0],x+24,172+i*30,{s:14,c:'#a9c0dc'});T(c,r[1],x+140,172+i*30,{s:14})});
    c.fillStyle='rgba(63,211,240,.2)';c.fillRect(x+24,262,422,1);
    const ph=t<12.6?0:t<14.2?1:2;
    const modes=[['Standard','Open bids','Installers in the area bid on the job.'],['Pro','AI auto-assign','EasyLink AI picks the best-fit installer.'],['Elite','First right in your area','You see it first, before anyone else.']];
    T(c,'How it is allocated',x+24,290,{s:13,w:600,c:CY2,al:P(t,10.8,11.2)});
    modes.forEach((m,i)=>{const a=P(t,10.9+i*.2,11.3+i*.2);const on=i===ph&&t>11;rr(c,x+24+i*144,302,134,64,10);c.fillStyle=on?'rgba(255,222,11,.14)':'rgba(255,255,255,.03)';c.globalAlpha=a;c.fill();c.strokeStyle=on?YL:'rgba(63,211,240,.25)';c.stroke();
      T(c,m[0],x+36+i*144,326,{s:13,c:on?YL:'#a9c0dc',al:a});T(c,m[1],x+36+i*144,350,{s:13.5,w:600,al:a});c.globalAlpha=1});
    if(t>11)T(c,modes[ph][2],x+24,398,{s:14,c:'#cfe0f3',al:P(t,11,11.4)});
    const lp=[SYD[0]-30,SYD[1]+4];
    c.fillStyle=YL;c.beginPath();c.arc(lp[0],lp[1],6,0,7);c.fill();
    INST.forEach((p,i)=>{c.fillStyle='#e0f2fe';c.beginPath();c.arc(p[0],p[1],4,0,7);c.fill();
      const show=ph===0||(ph===1&&i===1)||(ph===2&&i===2);if(!show||t<11)return;const a=E(P(t,[11,12.6,14.2][ph],[11.7,13.3,14.9][ph]));
      c.strokeStyle=ph===0?'rgba(63,211,240,.8)':YL;c.lineWidth=ph?2.6:1.5;c.setLineDash(ph?[]:[5,4]);c.beginPath();c.moveTo(lp[0],lp[1]);c.lineTo(lerp(lp[0],p[0],a),lerp(lp[1],p[1],a));c.stroke();c.setLineDash([])});
    if(ph===2&&t>14.2){const a=P(t,14.2,14.8);c.strokeStyle=`rgba(255,222,11,${.6*a})`;c.lineWidth=1.5;c.beginPath();c.arc(INST[2][0],INST[2][1],52,0,7);c.stroke();c.fillStyle=`rgba(255,222,11,${.07*a})`;c.fill()}
  }
  T(c,'Demo data',1160,480,{a:'right',s:12,c:'#6f8db3'});
}

/* ---------- film 3: signal engine ---------- */
const SRC=['Design created','Proposal opened','Shared with family','Website revisit','Call answered','Email clicked'];
const EV=(()=>{const r=rnd(7),o=[];for(let i=0;i<22;i++)o.push([1.6+i*.42+r()*.2,[0,1,2,1,3,5,1,2,4,1,3,2,1,5,0,2,1,4,3,1,2,1][i]]);return o})();
function film3(c,t){
  bg(c,t,3);label(c,'Signal & Influencer Engine');
  const cx=600,cy=250,rot=t*.07;
  const pos=SRC.map((s,i)=>{const a=rot+i/6*Math.PI*2-Math.PI/2;return[cx+Math.cos(a)*240,cy+Math.sin(a)*150]});
  c.strokeStyle='rgba(63,211,240,.12)';c.lineWidth=1;c.beginPath();c.ellipse(cx,cy,240,150,0,0,7);c.stroke();c.beginPath();c.ellipse(cx,cy,140,102,0,0,7);c.stroke();
  pos.forEach((p,i)=>{const a=P(t,.6+i*.15,1+i*.15);c.strokeStyle=`rgba(63,211,240,${.18*a})`;c.beginPath();c.moveTo(cx,cy);c.lineTo(p[0],p[1]);c.stroke();
    c.globalAlpha=a;rr(c,p[0]-74,p[1]-17,148,34,17);c.fillStyle='rgba(10,36,72,.95)';c.fill();c.strokeStyle='rgba(63,211,240,.45)';c.stroke();c.globalAlpha=1;
    T(c,SRC[i],p[0],p[1]+1,{a:'center',b:'middle',s:13.5,w:500,al:a})});
  let intent=0,glow=0,last=[];
  EV.forEach(e=>{const k=P(t,e[0],e[0]+1.1);if(!k)return;const s=pos[e[1]];
    if(k<1){const x=lerp(s[0],cx,E(k)),y=lerp(s[1],cy,E(k));const g=c.createRadialGradient(x,y,0,x,y,12);g.addColorStop(0,e[1]===1||e[1]===2?YL:CY2);g.addColorStop(1,'rgba(0,0,0,0)');c.fillStyle=g;c.beginPath();c.arc(x,y,12,0,7);c.fill()}
    else{intent+=e[1]===1||e[1]===2?.06:.035;glow=Math.max(glow,1-P(t,e[0]+1.1,e[0]+2));last.unshift(SRC[e[1]])}});
  intent=Math.min(intent,.94);
  c.strokeStyle='rgba(255,255,255,.08)';c.lineWidth=10;c.beginPath();c.arc(cx,cy,62,0,7);c.stroke();
  const ig=c.createLinearGradient(cx-62,0,cx+62,0);ig.addColorStop(0,CY);ig.addColorStop(1,YL);c.strokeStyle=ig;c.lineCap='round';c.beginPath();c.arc(cx,cy,62,-Math.PI/2,-Math.PI/2+intent*Math.PI*2);c.stroke();c.lineCap='butt';
  c.fillStyle='#0b2a55';c.beginPath();c.arc(cx,cy,48,0,7);c.fill();
  T(c,Math.round(intent*100)+'%',cx,cy-2,{a:'center',b:'middle',s:26,w:700,f:'"Source Sans 3"'});T(c,'ready to buy',cx,cy+22,{a:'center',b:'middle',s:11.5,c:'#a9c0dc'});
  const chx=cx-46,chy=cy+78;c.shadowColor=YL;c.shadowBlur=24*glow;rr(c,chx,chy,92,28,14);c.fillStyle=glow>.05?'rgba(255,222,11,.22)':'rgba(10,36,72,.95)';c.fill();c.strokeStyle=YL;c.globalAlpha=.4+glow*.6;c.stroke();c.globalAlpha=1;c.shadowBlur=0;
  T(c,'Signals '+last.length,cx,chy+15,{a:'center',b:'middle',s:13,w:600,c:YL});
  const la=P(t,2,2.6);card(c,40,80,230,250,la);T(c,'Lead · Sarah M.',58,110,{s:16,w:700,f:'"Source Sans 3"',al:la});T(c,'Parramatta NSW',58,132,{s:13,c:'#a9c0dc',al:la});
  T(c,'Latest signals',58,166,{s:12.5,w:600,c:CY2,al:la});last.slice(0,5).forEach((s,i)=>T(c,s,58,192+i*26,{s:13.5,al:la*(1-i*.15)}));
  const na=E(P(t,11.2,12));if(na>0){const x=lerp(1200,900,na);card(c,x,140,262,180);T(c,'Next best action',x+20,172,{s:13,w:600,c:YL});
    T(c,'Call this afternoon',x+20,204,{s:20,w:700,f:'"Source Sans 3"'});['Proposal opened 3 times','Shared with family today','Best time: 4 to 6 pm'].forEach((s,i)=>T(c,s,x+20,236+i*24,{s:13.5,c:'#cfe0f3'}))}
  T(c,'Demo data',1160,480,{a:'right',s:12,c:'#6f8db3'});
}

/* ---------- film 4: voice agent ---------- */
const SAY=[[1.6,'Jay','Hi, it’s Jay from EasyLink Solar. You designed a system on our site last night?'],[4.6,'Customer','Yes, the 6.6 kW with a battery. Will it fit my roof?'],[7,'Jay','It will. Your north face takes all 15 panels. Can an installer visit Thursday?'],[10.2,'Customer','Thursday morning works.'],[11.6,'Jay','Booked for 10 am. I’ve sent the details to your mobile.']];
function film4(c,t){
  bg(c,t,4);label(c,'Voice agent');
  let sp=null;SAY.forEach((s,i)=>{const end=s[0]+s[2].length*.035;if(t>=s[0]&&t<end)sp=s[1]});
  const cx=300,cy=262,amp=sp==='Jay'?1:sp?0.45:.12;
  const g=c.createRadialGradient(cx,cy,10,cx,cy,170);g.addColorStop(0,'rgba(5,175,209,.35)');g.addColorStop(1,'rgba(5,175,209,0)');c.fillStyle=g;c.beginPath();c.arc(cx,cy,170,0,7);c.fill();
  for(let i=0;i<72;i++){const a=i/72*Math.PI*2,n=Math.sin(t*9+i*.7)*.5+Math.sin(t*5.3+i*1.9)*.5,h=8+Math.abs(n)*46*amp;
    c.strokeStyle=sp==='Customer'?'rgba(224,242,254,.85)':i%9===0?YL:CY2;c.lineWidth=3;c.lineCap='round';c.beginPath();c.moveTo(cx+Math.cos(a)*86,cy+Math.sin(a)*86);c.lineTo(cx+Math.cos(a)*(86+h),cy+Math.sin(a)*(86+h));c.stroke()}
  c.lineCap='butt';c.fillStyle='#0b2a55';c.beginPath();c.arc(cx,cy,74,0,7);c.fill();c.strokeStyle='rgba(63,211,240,.5)';c.lineWidth=1.5;c.stroke();
  T(c,'Jay',cx,cy-4,{a:'center',b:'middle',s:30,w:700,f:'"Source Sans 3"'});T(c,sp==='Customer'?'listening':sp?'speaking':'on call',cx,cy+24,{a:'center',b:'middle',s:13,c:CY2});
  const shown=SAY.filter(s=>t>=s[0]);let y=420;const vis=shown.slice(-4).reverse();
  c.font='500 15px "Source Sans 3",sans-serif';
  vis.forEach((s,idx)=>{const n=Math.floor((t-s[0])/.035),txt=s[2].slice(0,n);const jay=s[1]==='Jay';const words=s[2].split(' ');const lines=[];let ln='';words.forEach(w=>{if(c.measureText(ln+w).width>420){lines.push(ln);ln=''}ln+=w+' '});lines.push(ln);
    const h=24+lines.length*22,x=jay?560:700;y-=h+14;const a=1-idx*.18;
    c.globalAlpha=a;rr(c,x,y,440,h,12);c.fillStyle=jay?'rgba(5,175,209,.16)':'rgba(255,255,255,.06)';c.fill();c.strokeStyle=jay?'rgba(63,211,240,.4)':'rgba(255,255,255,.12)';c.stroke();c.globalAlpha=1;
    T(c,jay?'Jay · EasyLink AI':'Customer',x+14,y-6,{s:12,w:600,c:jay?CY2:'#a9c0dc',al:a});
    let used=0;lines.forEach((l,j)=>{const part=txt.slice(used,used+l.length);used+=l.length;T(c,part,x+14,y+28+j*22,{s:15,al:a})})});
  const ba=E(P(t,13.6,14.3));if(ba>0){const x=lerp(1200,840,ba);card(c,x,60,320,104);check(c,x+22,100,22,YL,P(t,14,14.8));
    T(c,'Site visit booked · Thu 10:00',x+56,98,{s:16,w:700,f:'"Source Sans 3"'});T(c,'Installer notified · lead updated',x+56,124,{s:13.5,c:'#cfe0f3'});T(c,'SMS confirmation sent',x+56,146,{s:13.5,c:'#cfe0f3'})}
  T(c,'Demo call',1160,480,{a:'right',s:12,c:'#6f8db3'});
}

/* ---------- film 5: pricing engine and kit ---------- */
const BOM=['15 × 440 W solar panels','5 kW hybrid inverter','13.5 kWh battery','Rails, clamps and mounts','Isolators, cable and conduit'];
const WH=[['Warehouse A',.58,[1,1,0,1,1]],['Warehouse B',.66,[1,1,1,1,1]],['Warehouse C',.82,[1,1,1,1,1]]];
const STEPS5=['Bill of materials built','Cheapest in-stock warehouse chosen','STC eligibility checked','Proposal generated','Kit added to the job cart'];
function film5(c,t){
  bg(c,t,5);label(c,'Pricing engine and kit ordering');
  const a0=P(t,.8,1.3);card(c,40,80,360,330,a0);T(c,'Bill of materials',60,112,{s:13,w:600,c:CY2,al:a0});
  BOM.forEach((b,i)=>{const k=P(t,1.4+i*.5,1.8+i*.5);if(!k)return;const y=150+i*50;c.globalAlpha=k;rr(c,60+(1-E(k))*30,y-22,320,38,8);c.fillStyle='rgba(255,255,255,.04)';c.fill();c.globalAlpha=1;T(c,b,76+(1-E(k))*30,y+3,{s:14.5,al:k})});
  const a1=P(t,4.4,4.9);card(c,430,80,380,330,a1);T(c,'Live warehouse prices',450,112,{s:13,w:600,c:CY2,al:a1});
  WH.forEach((w,i)=>{const k=E(P(t,4.8+i*.4,5.8+i*.4));if(!k)return;const y=150+i*86;const pick=i===1&&t>9;const out=i===0&&t>7.4;
    T(c,w[0],450,y+4,{s:15,w:600,f:'"Source Sans 3"',c:pick?YL:out?'#8aa2c2':'#fff'});
    rr(c,450,y+16,330,10,5);c.fillStyle='rgba(255,255,255,.07)';c.fill();rr(c,450,y+16,330*w[1]*k,10,5);c.fillStyle=pick?YL:out?'#46607f':CY;c.fill();
    w[2].forEach((s,j)=>{c.fillStyle=s?'rgba(63,211,240,.9)':'#ff7a59';c.beginPath();c.arc(456+j*18,y+44,5,0,7);c.fill()});
    T(c,i===0?'Lowest total':i===1?'Next lowest':'Highest',770,y+4,{a:'right',s:12.5,c:'#a9c0dc'});
    if(out){const a=P(t,7.4,7.9);T(c,'Battery out of stock',552,y+48,{s:13,c:'#ff9b80',al:a})}
    if(pick){const a=P(t,9,9.5);T(c,'Cheapest with full stock',552,y+48,{s:13,w:600,c:YL,al:a});c.strokeStyle=`rgba(255,222,11,${a})`;c.lineWidth=1.5;rr(c,440,y-20,360,80,10);c.stroke()}});
  const a2=P(t,10,10.5);card(c,840,80,320,330,a2);T(c,'EasyLink AI checks',860,112,{s:13,w:600,c:CY2,al:a2});
  STEPS5.forEach((s,i)=>{const k=P(t,10.6+i*.6,11.2+i*.6);if(!k)return;const y=152+i*50;c.fillStyle='rgba(255,222,11,.14)';c.beginPath();c.arc(874,y-5,13,0,7);c.fill();check(c,866,y-5,15,YL,k);T(c,s,898,y,{s:14.5,al:k})});
  T(c,'Demo data',1160,480,{a:'right',s:12,c:'#6f8db3'});
}

/* ---------- film 6: your brand ---------- */
const THEMES=[['Brightside Solar','#ff8a3d'],['Coastline Energy','#2dd4bf'],['Your brand here','#ffde0b']];
function film6(c,t){
  bg(c,t,6);label(c,'Your brand, your proposals');
  const ti=Math.min(2,Math.floor(Math.max(0,t-2)/3.6)),th=THEMES[ti],flash=1-P(t-2-ti*3.6,0,.5);
  const a=P(t,1.6,2.2);c.globalAlpha=a;rr(c,60,70,500,360,14);c.fillStyle='#f3f7fb';c.fill();
  rr(c,60,70,500,30,14);c.fillStyle='#dfe6ee';c.fill();c.fillRect(60,86,500,14);[0,1,2].forEach(i=>{c.fillStyle=['#ff6b6b','#ffd166','#06d6a0'][i];c.beginPath();c.arc(80+i*16,85,4.5,0,7);c.fill()});
  c.fillStyle=th[1];c.fillRect(60,100,500,52);T(c,th[0],84,132,{s:18,w:700,f:'"Source Sans 3"',c:'#09234a'});
  T(c,'Design your solar system',84,186,{s:20,w:700,f:'"Source Sans 3"',c:'#09234a'});T(c,'Enter your address and see your roof in seconds',84,210,{s:13,c:'#475569'});
  c.fillStyle='#cbd5e1';poly(c,[[110,240],[330,240],[290,300],[150,300]]);c.fill();c.fillStyle='#94a3b8';poly(c,[[110,360],[330,360],[290,300],[150,300]]);c.fill();
  for(let r=0;r<2;r++)for(let i=0;i<6-r*2;i++){c.fillStyle='#0b1f45';c.fillRect(140+r*24+i*24,248+r*26,20,22)}
  rr(c,370,330,160,44,22);c.fillStyle=th[1];c.fill();T(c,'Get my proposal',450,357,{a:'center',s:14,w:700,c:'#09234a'});
  c.globalAlpha=1;
  if(flash>0&&t>2){c.fillStyle=`rgba(255,255,255,${.25*flash})`;rr(c,60,70,500,360,14);c.fill()}
  const fl=(t*1.2)%1;c.fillStyle=CY2;for(let i=0;i<4;i++){const x=575+((fl+i/4)%1)*50;c.globalAlpha=a*.8;c.beginPath();c.moveTo(x,250);c.lineTo(x+8,256);c.lineTo(x,262);c.fill()}c.globalAlpha=1;
  const pa=P(t,2.6,3.2);const pg=Math.floor(Math.max(0,t-3)/2.4)%3;
  [2,1,0].forEach(j=>{const o=(j-0)*14;c.globalAlpha=pa*(j?0.55:1);c.save();c.translate(680+o,64+o);c.rotate(j*.035);rr(c,0,0,420,330,12);c.fillStyle=j?'#dfe7f0':'#fff';c.fill();c.restore();c.globalAlpha=1});
  c.globalAlpha=pa;const X=680,Y=64;c.fillStyle=th[1];c.fillRect(X,Y+16,8,40);T(c,th[0],X+22,Y+40,{s:13,w:700,c:'#09234a'});T(c,['Your solar proposal','Your savings','Your system'][pg],X+22,Y+70,{s:22,w:700,f:'"Source Sans 3"',c:'#09234a'});
  if(pg===0){T(c,'Prepared for Sarah M. · Parramatta NSW',X+22,Y+96,{s:13,c:'#475569'});c.fillStyle='#e2e8f0';rr(c,X+22,Y+116,376,150,10);c.fill();
    const gs=c.createRadialGradient(X+330,Y+150,4,X+330,Y+150,46);gs.addColorStop(0,'#fff7b0');gs.addColorStop(1,'rgba(255,222,11,0)');c.fillStyle=gs;c.beginPath();c.arc(X+330,Y+150,46,0,7);c.fill();
    c.fillStyle='#0b1f45';for(let i=0;i<7;i++)c.fillRect(X+60+i*30,Y+210,26,40);T(c,'Free solar energy for your home',X+22,Y+298,{s:13.5,w:700,c:'#09234a'})}
  if(pg===1){const bars=[['Bills before',.92,'#94a3b8'],['Bills after',.18,th[1]],['Export income',.42,'#05afd1']];const k=E(P((t-3)%7.2,2.4,3.6));
    bars.forEach((b,i)=>{T(c,b[0],X+22,Y+118+i*62,{s:13,c:'#475569'});rr(c,X+22,Y+128+i*62,376,22,6);c.fillStyle='#eef2f7';c.fill();rr(c,X+22,Y+128+i*62,Math.max(8,376*b[1]*k),22,6);c.fillStyle=b[2];c.fill()});
    T(c,'Exports paid as credits, even beyond the bill',X+22,Y+306,{s:13,c:'#475569'})}
  if(pg===2){[['Panels','15 × 440 W'],['Inverter','5 kW hybrid'],['Battery','13.5 kWh'],['Installer',th[0]]].forEach((r,i)=>{T(c,r[0],X+22,Y+120+i*44,{s:13,c:'#64748b'});T(c,r[1],X+170,Y+120+i*44,{s:15,w:700,c:'#09234a'});c.fillStyle='#e2e8f0';c.fillRect(X+22,Y+134+i*44,376,1)})}
  c.globalAlpha=1;
  T(c,'Demo brands',1160,480,{a:'right',s:12,c:'#6f8db3'});
}

const FILMS=[
  {kicker:'Film 1 · Roof Designer',title:'Roof to design in seconds',end:'Every face. Every border. Every panel inside.',short:'AI reads every roof face and packs panels inside the borders.',dur:18,draw:film1,
   caps:[[0,''],[1.6,'EasyLink AI reads the roof from the aerial image, one building at a time.'],[3.3,'Intersection points first: each corner is measured and fitted, never guessed.'],[6,'Eaves, hips and the ridge are traced as straight roof lines.'],[9.6,'Four faces confirmed. North gets the priority.'],[12,'Panels are packed inside the face with a 100 mm setback. Never on a roof line.']]},
  {kicker:'Film 2 · Lead marketplace',title:'Leads that arrive ready',end:'Pre-designed. Pre-qualified. Ready to install.',short:'Ready Sites with designs attached, allocated by your level.',dur:17,draw:film2,
   caps:[[0,''],[1.6,'Fourteen solar hubs, and leads flowing in from across Australia.'],[4.2,'Every customer who designs a system becomes a lead, roof design attached.'],[7.8,'Ready Sites come with an agreed system and a confirmed payment.'],[11,'Standard installers bid. Pro installers are matched by AI.'],[14.2,'Elite installers get first right to jobs in their area.']]},
  {kicker:'Film 3 · Signal & Influencer Engine',title:'Know who is ready to buy',end:'See intent before your competitors do.',short:'Every signal from every channel turned into a next best action.',dur:16,draw:film3,
   caps:[[0,''],[1.6,'Every action a customer takes is a signal: designs, opens, shares, calls.'],[5,'EasyLink AI weighs each signal and keeps a live readiness score.'],[8.4,'The Signals chip glows the moment something new happens.'],[11.2,'Then it tells you exactly what to do next, and when.']]},
  {kicker:'Film 4 · Voice agent',title:'Meet Jay, your AI voice agent',end:'Every lead called. Every call logged.',short:'Jay calls your leads, answers questions and books site visits.',dur:17,draw:film4,
   caps:[[0,''],[1.6,'Jay follows up within minutes of a design, day or night.'],[7,'He knows the customer’s roof, system and quote before he speaks.'],[11.6,'Bookings land in your calendar with an SMS sent to the customer.'],[14,'The lead, the transcript and the next step are saved automatically.']]},
  {kicker:'Film 5 · Pricing engine',title:'Quote, kit and cart. Done.',end:'Better margins on every job.',short:'Live warehouse pricing, STC checks and automatic kit ordering.',dur:16,draw:film5,
   caps:[[0,''],[1.4,'The design becomes a complete bill of materials.'],[4.6,'EasyLink AI checks live prices and stock across partner warehouses.'],[7.4,'The cheapest is out of a battery, so it moves on.'],[9,'It chooses the cheapest warehouse with everything in stock.'],[10.6,'STCs checked, proposal generated and the kit added to the job cart.']]},
  {kicker:'Film 6 · Your brand',title:'Your brand on every proposal',end:'Your logo. Your colours. EasyLink AI underneath.',short:'Branded design pages and proposals in your colours.',dur:16,draw:film6,
   caps:[[0,''],[1.6,'Your customers design their system on a page in your brand.'],[5.6,'Proposals pick up your logo and colour theme automatically.'],[9.6,'Savings, bills and export income are shown the way customers understand.'],[12.6,'One platform underneath, your brand on top.']]}
];
FILMS.forEach(f=>{const d=f.draw;f.draw=(c,t)=>{d(c,t);bookends(c,t,f)}});


/* ---------- canvas sizing ---------- */
function fit(cv){const r=cv.getBoundingClientRect(),dpr=Math.min(2,devicePixelRatio||1);const w=Math.max(1,Math.round(r.width*dpr)),h=Math.max(1,Math.round(r.height*dpr));if(cv.width!==w||cv.height!==h){cv.width=w;cv.height=h}return{w,h}}
function frame(cv,f,t){const {w,h}=fit(cv),c=cv.getContext('2d');c.setTransform(w/FW,0,0,h/FH,0,0);c.clearRect(0,0,FW,FH);try{f.draw(c,t)}catch(e){console.error(e)}}

/* ---------- player ---------- */
const cv=$('filmCv'),sub=$('sub'),progB=$('progB'),prog=$('prog'),tm=$('tm'),now=$('now'),gal=$('gal'),playBtn=$('play'),playIc=$('playIc');
let cur=0,ft=0,playing=!RM,visible=false,lastSub=null;
const fmt=s=>`${Math.floor(s/60)}:${String(Math.floor(s%60)).padStart(2,'0')}`;
gal.innerHTML=FILMS.map((f,i)=>`<button type="button" class="fcard" role="listitem" data-i="${i}" aria-label="Play film ${i+1}: ${f.title}"><span class="fglare" aria-hidden="true"></span><span class="fthumb"><canvas aria-hidden="true"></canvas></span><span class="gt"><small>Film ${i+1} · ${fmt(f.dur)}</small><strong>${f.title}</strong></span></button>`).join('');
const thumbs=[...gal.querySelectorAll('button')];let hover=-1;
function drawThumb(i,t){frame(thumbs[i].querySelector('canvas'),FILMS[i],t??FILMS[i].dur*.68)}
function marks(){prog.querySelectorAll('em').forEach(e=>e.remove());FILMS[cur].caps.slice(1).forEach(cp=>{const e=document.createElement('em');e.style.left=(cp[0]/FILMS[cur].dur*100)+'%';prog.appendChild(e)})}
function setPlay(p){playing=p;playBtn.setAttribute('aria-label',p?'Pause':'Play');playIc.innerHTML=p?'<path d="M7 5h4v14H7zM13 5h4v14h-4z"/>':'<path d="M8 5v14l11-7z"/>'}
function render(){const f=FILMS[cur];frame(cv,f,ft);const pct=ft/f.dur*100;progB.style.width=pct+'%';prog.setAttribute('aria-valuenow',Math.round(pct));tm.textContent=`${fmt(ft)} / ${fmt(f.dur)}`;
  let s='';f.caps.forEach(cp=>{if(ft>=cp[0])s=cp[1]});if(ft>f.dur-1.7)s='';if(s!==lastSub){lastSub=s;sub.style.opacity=s?1:0;if(s)sub.textContent=s}}
function select(i,play=true){const sc=$('screen');if(sc&&cur!==((i+FILMS.length)%FILMS.length)){sc.classList.remove('switch');void sc.offsetWidth;sc.classList.add('switch')}cur=(i+FILMS.length)%FILMS.length;ft=0;lastSub=null;thumbs.forEach((b,j)=>b.setAttribute('aria-current',j===cur));now.textContent=`${cur+1}. ${FILMS[cur].title}`;marks();if(play)setPlay(true);render()}
thumbs.forEach((b,i)=>{b.addEventListener('click',()=>{select(i);$('screen').scrollIntoView({behavior:RM?'auto':'smooth',block:'center'})});b.addEventListener('mouseenter',()=>hover=i);b.addEventListener('mouseleave',()=>{hover=-1;drawThumb(i)})});
playBtn.onclick=()=>{if(!playing&&ft>=FILMS[cur].dur-.05)ft=0;setPlay(!playing)};
$('prev').onclick=()=>select(cur-1);
$('next').onclick=()=>select(cur+1);
function seek(e){const r=prog.getBoundingClientRect();ft=clamp((e.clientX-r.left)/r.width)*FILMS[cur].dur;render()}
prog.addEventListener('pointerdown',e=>{seek(e);prog.setPointerCapture(e.pointerId);prog.onpointermove=seek});prog.addEventListener('pointerup',()=>prog.onpointermove=null);
prog.addEventListener('keydown',e=>{if(e.key==='ArrowRight'||e.key==='ArrowLeft'){e.preventDefault();ft=clamp(ft+(e.key==='ArrowRight'?2:-2),0,FILMS[cur].dur);render()}});
const stage=$('stage');
stage.addEventListener('click',()=>playBtn.click());
stage.addEventListener('keydown',e=>{if(e.key===' '||e.key==='Enter'){e.preventDefault();playBtn.click()}else if(e.key==='ArrowRight'){e.preventDefault();select(cur+1)}else if(e.key==='ArrowLeft'){e.preventDefault();select(cur-1)}});
$('fs').onclick=()=>{const s=$('screen');try{(document.fullscreenElement?document.exitFullscreen():s.requestFullscreen()).catch(()=>{})}catch(e){}};
const lights=$('lights');lights.onclick=()=>{const on=document.body.classList.toggle('lights-off');lights.setAttribute('aria-pressed',on);lights.textContent=on?'Lights up':'Dim the lights'};
const gscroll=d=>{const w=thumbs[0].getBoundingClientRect().width+18;gal.scrollBy({left:d*w,behavior:RM?'auto':'smooth'})};
$('gl').onclick=()=>gscroll(-1);$('gr').onclick=()=>gscroll(1);
gal.addEventListener('keydown',e=>{if(e.key==='ArrowRight'||e.key==='ArrowLeft'){e.preventDefault();const i=thumbs.indexOf(document.activeElement);const n=clamp(i+(e.key==='ArrowRight'?1:-1),0,thumbs.length-1);thumbs[n].focus();thumbs[n].scrollIntoView({block:'nearest',inline:'nearest'})}});
/* ---------- theatre: card tilt with a light glare ---------- */
if(!RM&&matchMedia('(hover:hover)').matches){
  gal.addEventListener('pointermove',e=>{const b=e.target.closest('.fcard');if(!b)return;const r=b.getBoundingClientRect(),x=(e.clientX-r.left)/r.width,y=(e.clientY-r.top)/r.height;
    b.style.transform=`perspective(700px) rotateX(${((.5-y)*10).toFixed(2)}deg) rotateY(${((x-.5)*12).toFixed(2)}deg) translateY(-6px)`;b.style.setProperty('--gx',(x*100).toFixed(1)+'%');b.style.setProperty('--gy',(y*100).toFixed(1)+'%')});
  gal.addEventListener('pointerout',e=>{const b=e.target.closest('.fcard');if(b&&!b.contains(e.relatedTarget))b.style.transform=''});
}
/* ---------- theatre: still gold circuit board (no moving lights, owner's request) ---------- */
/* ---------- gold circuit board backgrounds (still; theatre and hero) ---------- */
function makeCircuit(cv,seed){let st=null;
  function build(){const {w,h}=fit(cv),d=Math.min(2,devicePixelRatio||1),W=w/d,H=h/d,r=rnd(seed);const tr=[];
    for(const side of[-1,1])for(let i=0;i<26;i++){const y0=H*(.04+.92*r()),x0=side<0?-10:W+10,reach=W*(.16+.22*r()),pts=[[x0,y0]];
      let x=x0,y=y0;const a=reach*(.3+.4*r());x+=-side*a;pts.push([x,y]);const dv=(r()<.5?-1:1)*Math.min(H*.18,reach*(.15+.3*r()));x+=-side*Math.abs(dv);y+=dv;pts.push([x,y]);x+=-side*(reach-a);pts.push([x,y]);tr.push({pts,w:r()<.25?2:1.1})}
    st=document.createElement('canvas');st.width=w;st.height=h;const c=st.getContext('2d');c.setTransform(d,0,0,d,0,0);
    tr.forEach(t=>{c.strokeStyle=`rgba(232,170,60,${t.w>1.5?.28:.16})`;c.lineWidth=t.w;c.beginPath();t.pts.forEach((p,k)=>k?c.lineTo(p[0],p[1]):c.moveTo(p[0],p[1]));c.stroke();
      const e=t.pts[t.pts.length-1];c.strokeStyle='rgba(255,200,90,.55)';c.lineWidth=1.2;c.beginPath();c.arc(e[0],e[1],3.2,0,7);c.stroke()});
    for(let i=0;i<120;i++){const x=r()*W,y=r()*H;if(Math.abs(x-W/2)<W*.22)continue;c.fillStyle=`rgba(255,196,80,${.08+r()*.2})`;c.fillRect(Math.round(x/14)*14,Math.round(y/14)*14,2,2)}}
  return{draw(){const r=cv.getBoundingClientRect(),d=Math.min(2,devicePixelRatio||1);if(st&&st.width===Math.max(1,Math.round(r.width*d))&&st.height===Math.max(1,Math.round(r.height*d)))return;build();const c=cv.getContext('2d');c.setTransform(1,0,0,1,0,0);c.clearRect(0,0,cv.width,cv.height);c.drawImage(st,0,0)}}}
const thBg=$('thBg'),thCirc=makeCircuit(thBg,2026),heroBg=$('heroBg'),heroCirc=heroBg?makeCircuit(heroBg,1999):null;let thVis=false;
const circRO=new ResizeObserver(()=>{thCirc.draw();heroCirc&&heroCirc.draw()});circRO.observe(thBg);heroBg&&circRO.observe(heroBg);
const heroCv=$('heroCv');let heroVis=true;
const io=new IntersectionObserver(es=>es.forEach(en=>{if(en.target===thBg)thVis=en.isIntersecting;if(en.target===stage)visible=en.isIntersecting;if(en.target===heroCv)heroVis=en.isIntersecting}),{threshold:.15});
io.observe(stage);io.observe(heroCv);io.observe(thBg);

/* ---------- hero: EasyLink AI core on the design-platform screen ---------- */
/* ---------- hero: EasyLink AI universe (rotating sphere of entities) ---------- */
const ENT=[
 {n:"Design",lat:24,lon:0,moons:["Roof Designer", "3D roof twin"],say:"Design \u00b7 tracing every roof face and border\u2026"},
 {n:"Leads",lat:-20,lon:36,moons:["Quotes", "AI bookings"],say:"Leads \u00b7 a new lead arrived with its roof design attached"},
 {n:"Marketplace",lat:34,lon:72,moons:["Ready Sites", "Ready Deals"],say:"Marketplace \u00b7 matching a Ready Site to your service area\u2026"},
 {n:"Signals",lat:-30,lon:108,moons:["Influencer Engine", "Next best action"],say:"Signals \u00b7 proposal opened 3 times, call this afternoon"},
 {n:"Pricing",lat:10,lon:144,moons:["Price book", "STC checks"],say:"Pricing \u00b7 live warehouse prices with STCs checked"},
 {n:"Proposals",lat:-8,lon:180,moons:["Proposal Studio", "Animated proposal"],say:"Proposals \u00b7 your branded proposal is ready to send"},
 {n:"Jobs",lat:30,lon:216,moons:["Installs", "SLD Editor"],say:"Jobs \u00b7 install booked, wiring diagram attached"},
 {n:"Orders",lat:-26,lon:252,moons:["Kit ordering", "Warehouses"],say:"Orders \u00b7 kit sent to the cheapest warehouse in stock"},
 {n:"Voice",lat:16,lon:288,moons:["Jay", "Call Review"],say:"Voice \u00b7 Jay is calling a new lead\u2026"},
 {n:"Payments",lat:-12,lon:324,moons:["Deposits", "Zip and Afterpay"],say:"Payments \u00b7 deposit paid in the customer portal"}];
const CORE_FN=['Makes and receives calls','Books appointments','Reads every roof','Writes proposals','Follows up leads'];
const CORE_SAY='EasyLink AI \u00b7 makes and receives calls, books appointments, reads roofs, writes proposals and follows up every lead';
const heroStatus=$('heroStatus'),uniTabs=$('uniTabs');
const SPH=(()=>{const n=320,o=[],g=Math.PI*(3-Math.sqrt(5));for(let i=0;i<n;i++){const y=1-2*(i+.5)/n,r=Math.sqrt(1-y*y),a=i*g;o.push([Math.cos(a)*r,y,Math.sin(a)*r])}return o})();
const STARS=(()=>{const r=rnd(77);return Array.from({length:140},()=>[r(),r(),r()*1.4+.2,r()*6])})();
const toV=(lat,lon)=>{const la=lat*Math.PI/180,lo=lon*Math.PI/180;return[Math.cos(la)*Math.sin(lo),Math.sin(la),Math.cos(la)*Math.cos(lo)]};
ENT.forEach(e=>e.v=toV(e.lat,e.lon));
// entities that work together (index pairs): Design-Proposals, Design-Pricing, Leads-Signals, Leads-Marketplace, Leads-Voice, Signals-Voice, Pricing-Orders, Pricing-Proposals, Proposals-Payments, Jobs-Orders, Jobs-Payments, Marketplace-Jobs
const LINKS=[[0,5],[0,4],[1,3],[1,2],[1,8],[3,8],[4,7],[4,5],[5,9],[6,7],[6,9],[2,6]];
const SYN=(()=>{const r=rnd(31),o=[];for(let n=0;n<90;n++){const i=Math.floor(r()*SPH.length);let best=-1,bd=9;for(let k=0;k<SPH.length;k++){if(k===i)continue;const d=(SPH[i][0]-SPH[k][0])**2+(SPH[i][1]-SPH[k][1])**2+(SPH[i][2]-SPH[k][2])**2;if(d<bd&&r()<.5){bd=d;best=k}}if(best>=0)o.push([i,best,.6+r()*1.6,r()*6])}return o})();
let uni={ay:0,ax:-.32,target:null,hold:0,drag:null,active:-1,lastAuto:-1};
function rot(v){const [x,y,z]=v,cy=Math.cos(uni.ay),sy=Math.sin(uni.ay),x1=x*cy+z*sy,z1=-x*sy+z*cy,cx=Math.cos(uni.ax),sx=Math.sin(uni.ax);return[x1,y*cx-z1*sx,y*sx+z1*cx]}
function slerp(a,b,k){const d=Math.max(-1,Math.min(1,a[0]*b[0]+a[1]*b[1]+a[2]*b[2])),w=Math.acos(d);if(w<1e-4)return a;const s1=Math.sin((1-k)*w)/Math.sin(w),s2=Math.sin(k*w)/Math.sin(w);return[a[0]*s1+b[0]*s2,a[1]*s1+b[1]*s2,a[2]*s1+b[2]*s2]}
function setActive(i,fromUser){uni.active=i;uniTabs&&uniTabs.querySelectorAll('button').forEach(b=>{const on=+b.dataset.e===i;b.classList.toggle('on',on);b.setAttribute('aria-pressed',on)});
  heroStatus.textContent=i<0?CORE_SAY:ENT[i].say;spawnFly(i);
  if(fromUser){uni.hold=performance.now()/1000+7;if(i>=0){let t=-ENT[i].lon*Math.PI/180;const cur=uni.ay;t+=Math.round((cur-t)/(2*Math.PI))*2*Math.PI;uni.target=t}else uni.target=null}}
uniTabs&&uniTabs.addEventListener('click',e=>{const b=e.target.closest('button');if(b)setActive(+b.dataset.e,true)});
heroCv.style.touchAction='pan-y';heroCv.style.cursor='grab';
heroCv.addEventListener('pointerdown',e=>{uni.drag={x:e.clientX,y:e.clientY,ay:uni.ay,ax:uni.ax};uni.target=null;heroCv.setPointerCapture(e.pointerId);heroCv.style.cursor='grabbing'});
heroCv.addEventListener('pointermove',e=>{if(!uni.drag)return;uni.ay=uni.drag.ay+(e.clientX-uni.drag.x)*.008;uni.ax=Math.max(-1.1,Math.min(1.1,uni.drag.ax+(e.clientY-uni.drag.y)*.006));uni.hold=performance.now()/1000+5});
const endDrag=()=>{uni.drag=null;heroCv.style.cursor='grab'};heroCv.addEventListener('pointerup',endDrag);heroCv.addEventListener('pointercancel',endDrag);
function spawnFly(i){const b=uniTabs&&uniTabs.querySelector('button[data-e="'+i+'"]');if(!b||RM)return;const br=b.getBoundingClientRect(),cr=heroCv.getBoundingClientRect();if(!cr.width)return;uni.fly={i,t0:performance.now()/1000,x:br.left+br.width/2-cr.left,y:br.top+br.height/2-cr.top}}
let heroPrev=0;
function hero(t){const {w,h}=fit(heroCv),c=heroCv.getContext('2d'),d=Math.min(2,devicePixelRatio||1);c.setTransform(d,0,0,d,0,0);const W=w/d,H=h/d;c.clearRect(0,0,W,H);
  const dt=Math.min(.05,Math.max(0,t-heroPrev));heroPrev=t;
  if(!uni.drag){if(uni.target!=null){uni.ay+=(uni.target-uni.ay)*Math.min(1,dt*3.2);if(Math.abs(uni.target-uni.ay)<.002)uni.target=null}else if(t>uni.hold)uni.ay+=dt*.16;uni.ax+=(-.32-uni.ax)*Math.min(1,dt*.6)}
  if(t>uni.hold&&!uni.drag){const k=Math.floor(t/3.2)%(ENT.length+1);if(k!==uni.lastAuto){uni.lastAuto=k;setActive(k===ENT.length?-1:k,false)}}
  const side=uniTabs&&W>700?Math.max(...[...uniTabs.querySelectorAll('button')].map(b=>b.offsetWidth))+26:0;
  const coreChip=side&&uniTabs&&uniTabs.querySelector('button.core');const cx=W/2,cy=H*(coreChip?.5:.46),R=Math.max(80,Math.min((W-2*side)*.47,H*(coreChip?.335:.37))),F=3.2;
  const P=v=>{const [x,y,z]=rot(v),s=F/(F-z);return[cx+x*R*s,cy-y*R*s,z,s]};
  STARS.forEach(s=>{const a=.25+.35*Math.sin(t*1.5+s[3]);c.fillStyle=`rgba(200,225,255,${a})`;c.fillRect(s[0]*W,s[1]*H,s[2],s[2])});
  const halo=c.createRadialGradient(cx,cy,R*.2,cx,cy,R*1.35);halo.addColorStop(0,'rgba(5,175,209,.16)');halo.addColorStop(.7,'rgba(5,175,209,.05)');halo.addColorStop(1,'rgba(5,175,209,0)');c.fillStyle=halo;c.beginPath();c.arc(cx,cy,R*1.35,0,7);c.fill();
  // lattice of the sphere, back to front
  const pts=SPH.map(v=>P(v)).sort((a,b)=>a[2]-b[2]);
  pts.forEach(p=>{const k=(p[2]+1)/2;c.fillStyle=k>.5?`rgba(120,220,245,${.15+.55*k})`:`rgba(80,140,200,${.08+.2*k})`;c.beginPath();c.arc(p[0],p[1],(0.6+1.4*k)*p[3],0,7);c.fill()});
  // orbit rings (equator and two meridians)
  [[0,1,0],[1,0,0],[0,0,1]].forEach((ax,ri)=>{c.lineWidth=1;for(let i=0;i<120;i++){const a1=i/120*Math.PI*2,a2=(i+1)/120*Math.PI*2;const pt=a=>ri===0?[Math.cos(a),0,Math.sin(a)]:ri===1?[0,Math.cos(a),Math.sin(a)]:[Math.cos(a),Math.sin(a),0];const p1=P(pt(a1)),p2=P(pt(a2)),k=(p1[2]+1)/2;c.strokeStyle=`rgba(${ri?'63,211,240':'255,222,11'},${ri?.05+.18*k:.08+.3*k})`;c.beginPath();c.moveTo(p1[0],p1[1]);c.lineTo(p2[0],p2[1]);c.stroke()}});
  // great-circle links between neighbouring entities
  ENT.forEach((e,i)=>{const f=ENT[(i+1)%ENT.length];let prev=null;for(let s=0;s<=40;s++){const v=slerp(e.v,f.v,s/40),p=P(v);if(prev){const k=(p[2]+1)/2;c.strokeStyle=`rgba(255,214,90,${.06+.4*k})`;c.lineWidth=.8+1.2*k;c.beginPath();c.moveTo(prev[0],prev[1]);c.lineTo(p[0],p[1]);c.stroke()}prev=p}
    const k=((t*.22+i*.2)%1),pv=P(slerp(e.v,f.v,k)),g=c.createRadialGradient(pv[0],pv[1],0,pv[0],pv[1],7*pv[3]);g.addColorStop(0,'rgba(255,240,170,.95)');g.addColorStop(1,'rgba(255,190,40,0)');c.fillStyle=g;c.beginPath();c.arc(pv[0],pv[1],7*pv[3],0,7);c.fill()});
  // AI activity inside the sphere: flickering synapses between nearby lattice points
  SYN.forEach(sp=>{const a=Math.pow(Math.max(0,Math.sin(t*sp[2]+sp[3])),6);if(a<.03)return;const p1=P(SPH[sp[0]]),p2=P(SPH[sp[1]]),k=((p1[2]+p2[2])/2+1)/2;c.strokeStyle=`rgba(127,227,247,${a*.7*k})`;c.lineWidth=1;c.beginPath();c.moveTo(p1[0],p1[1]);c.lineTo(p2[0],p2[1]);c.stroke()});
  // chords through the inside of the sphere between entities that work together, with data packets both ways
  LINKS.forEach((lk,li)=>{const a=P(ENT[lk[0]].v),b=P(ENT[lk[1]].v),mx=(a[0]+b[0])/2,my=(a[1]+b[1])/2,qx=mx+(cx-mx)*.55,qy=my+(cy-my)*.55,dz=((a[2]+b[2])/2+1)/2,hot=uni.active===lk[0]||uni.active===lk[1];
    const bz=u=>[(1-u)*(1-u)*a[0]+2*(1-u)*u*qx+u*u*b[0],(1-u)*(1-u)*a[1]+2*(1-u)*u*qy+u*u*b[1]];
    c.strokeStyle=hot?`rgba(255,214,90,${.35+.4*dz})`:`rgba(63,211,240,${.08+.22*dz})`;c.lineWidth=hot?1.8:1;c.beginPath();c.moveTo(a[0],a[1]);c.quadraticCurveTo(qx,qy,b[0],b[1]);c.stroke();
    for(const dir of[0,1]){const u0=((t*(.18+li%3*.05)+li*.137+dir*.5)%1),u=dir?1-u0:u0,[x,y]=bz(u),rad=hot?5.5:4;const g=c.createRadialGradient(x,y,0,x,y,rad*2);g.addColorStop(0,hot?'rgba(255,236,170,.95)':'rgba(170,240,255,.85)');g.addColorStop(1,'rgba(0,0,0,0)');c.fillStyle=g;c.beginPath();c.arc(x,y,rad*2,0,7);c.fill()}});
  // leader lines from each chip to its entity on the sphere
  if(side&&uniTabs){const cr=heroCv.getBoundingClientRect();uniTabs.querySelectorAll('button').forEach(bt=>{const i=+bt.dataset.e;if(i<0){const br=bt.getBoundingClientRect(),sx=br.left+br.width/2-cr.left,sy=br.bottom-cr.top,on=uni.active<0,ey=cy-R*.15;c.strokeStyle=on?'rgba(255,214,90,.9)':'rgba(255,214,90,.4)';c.lineWidth=on?2.2:1.2;c.setLineDash(on?[]:[4,5]);c.beginPath();c.moveTo(sx,sy);c.lineTo(cx,ey);c.stroke();c.setLineDash([]);const u=(t*.45)%1,x=lerp(sx,cx,u),y=lerp(sy,ey,u),g=c.createRadialGradient(x,y,0,x,y,on?8:5);g.addColorStop(0,'#FFE866');g.addColorStop(1,'rgba(0,0,0,0)');c.fillStyle=g;c.beginPath();c.arc(x,y,on?8:5,0,7);c.fill();return}const br=bt.getBoundingClientRect(),left=br.left+br.width/2-cr.left<W/2,sx=(left?br.right:br.left)-cr.left,sy=br.top+br.height/2-cr.top,p=P(ENT[i].v),on=uni.active===i,k=(p[2]+1)/2;
    const mx=sx+(left?1:-1)*Math.min(60,Math.abs(p[0]-sx)*.5);c.strokeStyle=on?'rgba(255,214,90,.9)':`rgba(63,211,240,${.22+.35*k})`;c.lineWidth=on?2.2:1.2;c.setLineDash(on?[]:[4,5]);c.beginPath();c.moveTo(sx,sy);c.bezierCurveTo(mx,sy,mx,p[1],p[0],p[1]);c.stroke();c.setLineDash([]);
    const u=(t*.35+i*.1)%1,x=Math.pow(1-u,3)*sx+3*Math.pow(1-u,2)*u*mx+3*(1-u)*u*u*mx+u*u*u*p[0],y=Math.pow(1-u,3)*sy+3*Math.pow(1-u,2)*u*sy+3*(1-u)*u*u*p[1]+u*u*u*p[1];const g=c.createRadialGradient(x,y,0,x,y,on?8:5);g.addColorStop(0,on?'#FFE866':'rgba(127,227,247,.8)');g.addColorStop(1,'rgba(0,0,0,0)');c.fillStyle=g;c.beginPath();c.arc(x,y,on?8:5,0,7);c.fill()})}
  // core
  const pl=1+Math.sin(t*2)*.05,gr=c.createRadialGradient(cx,cy,0,cx,cy,R*.42*pl);gr.addColorStop(0,'rgba(255,250,210,1)');gr.addColorStop(.3,'rgba(255,222,90,.9)');gr.addColorStop(.62,'rgba(246,138,10,.4)');gr.addColorStop(1,'rgba(246,138,10,0)');
  // entities + moons, depth sorted (core drawn in the middle of the stack)
  const items=[];ENT.forEach((e,i)=>{const p=P(e.v);items.push({z:p[2],draw:()=>drawEnt(e,i,p)});
    e.moons.forEach((mn,j)=>{const a=t*.9+j*Math.PI+i,tan1=[Math.cos(e.lon*Math.PI/180),0,-Math.sin(e.lon*Math.PI/180)],tan2=[0,1,0],off=.4;const v=[e.v[0]*1.08+(tan1[0]*Math.cos(a)+tan2[0]*Math.sin(a))*off,e.v[1]*1.08+(tan1[1]*Math.cos(a)+tan2[1]*Math.sin(a))*off,e.v[2]*1.08+(tan1[2]*Math.cos(a)+tan2[2]*Math.sin(a))*off];const q=P(v);items.push({z:q[2],draw:()=>drawMoon(mn,q,i)})})});
  items.push({z:0,draw:()=>{ENT.forEach((e,i)=>{const p=P(e.v),on=uni.active===i;c.strokeStyle=on?'rgba(255,222,11,.85)':`rgba(63,211,240,${.12+.25*((p[2]+1)/2)})`;c.lineWidth=on?2.2:1;c.beginPath();c.moveTo(cx,cy);c.lineTo(p[0],p[1]);c.stroke();
      const k=((t*.5+i*.2)%1),x=lerp(p[0],cx,k),y=lerp(p[1],cy,k),g=c.createRadialGradient(x,y,0,x,y,8);g.addColorStop(0,on?'#FFE866':'#7fe3f7');g.addColorStop(1,'rgba(0,0,0,0)');c.fillStyle=g;c.beginPath();c.arc(x,y,8,0,7);c.fill()});
    c.fillStyle=gr;c.beginPath();c.arc(cx,cy,R*.42*pl,0,7);c.fill();
    c.save();c.translate(cx,cy);c.rotate(t*.25);c.strokeStyle='rgba(255,232,102,.7)';c.lineWidth=2;for(let i=0;i<14;i++){c.rotate(Math.PI/7);c.beginPath();c.moveTo(R*.17,0);c.lineTo(R*.23+Math.sin(t*3+i)*4,0);c.stroke()}c.restore();
    {const on=uni.active<0,rx=R*.36,ry=R*.15;c.strokeStyle=on?'rgba(255,214,90,.55)':'rgba(255,214,90,.22)';c.lineWidth=on?1.6:1;c.beginPath();c.ellipse(cx,cy,rx,ry,-.18,0,7);c.stroke();
      CORE_FN.forEach((fn,j)=>{const a=t*.45+j*Math.PI*2/CORE_FN.length,ca=Math.cos(-.18),sa=Math.sin(-.18),ex=Math.cos(a)*rx,ey=Math.sin(a)*ry,x=cx+ex*ca-ey*sa,y=cy+ex*sa+ey*ca,front=Math.sin(a)>0,rad=(on?5.5:4)*(front?1.15:.85);
        const g=c.createRadialGradient(x,y,0,x,y,rad*2.6);g.addColorStop(0,on?'rgba(255,240,170,.95)':'rgba(255,226,140,.7)');g.addColorStop(1,'rgba(246,138,10,0)');c.fillStyle=g;c.beginPath();c.arc(x,y,rad*2.6,0,7);c.fill();
        c.fillStyle=on?'#FFE866':'#ffd76a';c.beginPath();c.arc(x,y,rad,0,7);c.fill();
        if(on){labels.push([10+(front?1:0),()=>{c.font=`700 ${Math.max(11,R*.052)}px "Source Sans 3",sans-serif`;const tw=c.measureText(fn).width+14,bx=x-tw/2,by=y+(front?9:-9-20);c.globalAlpha=front?1:.8;rr(c,bx,by,tw,20,10);c.fillStyle='rgba(8,31,67,.88)';c.fill();c.strokeStyle='rgba(255,214,90,.8)';c.lineWidth=1;c.stroke();c.fillStyle='#ffe9a8';c.textAlign='center';c.textBaseline='middle';c.fillText(fn,x,by+10.5);c.globalAlpha=1}])}})}
    c.fillStyle='#081f43';c.beginPath();c.arc(cx,cy,R*.14,0,7);c.fill();c.strokeStyle='#00b0f0';c.lineWidth=2;c.stroke();
    c.textAlign='center';c.textBaseline='middle';c.font=`800 ${Math.max(11,R*.07)}px "Source Sans 3",sans-serif`;c.fillStyle='#fff';c.fillText('EasyLink',cx,cy-R*.035);c.fillStyle='#FFE866';c.fillText('AI',cx,cy+R*.055)}});
  const labels=[];items.sort((a,b)=>a.z-b.z).forEach(it=>it.draw());labels.sort((a,b)=>a[0]-b[0]).forEach(l=>l[1]());
  // the entity token flies from its button into its place on the sphere, then opens an orbit ring
  if(uni.fly){const f=uni.fly,k=(t-f.t0)/.95,to=f.i<0?[cx,cy,1,1]:P(ENT[f.i].v);
    if(k<1){const e=1-Math.pow(1-Math.max(0,k),3),mx=(f.x+to[0])/2,my=Math.min(f.y,to[1])-Math.max(40,H*.12);
      const bz=u=>{const a=(1-u)*(1-u),b2=2*(1-u)*u,c2=u*u;return[a*f.x+b2*mx+c2*to[0],a*f.y+b2*my+c2*to[1]]};
      for(let q=14;q>=0;q--){const u=Math.max(0,e-q*.022),[x,y]=bz(u),rad=q?3.6-q*.2:8.5;const g=c.createRadialGradient(x,y,0,x,y,rad*2.4);g.addColorStop(0,q?`rgba(255,226,140,${Math.max(0,.55-q*.035)})`:'rgba(255,252,225,1)');g.addColorStop(1,'rgba(246,138,10,0)');c.fillStyle=g;c.beginPath();c.arc(x,y,rad*2.4,0,7);c.fill()}
      const [x,y]=bz(e);c.fillStyle='#FFE866';c.beginPath();c.arc(x,y,6.5,0,7);c.fill();c.strokeStyle='#fff';c.lineWidth=1.5;c.stroke()}
    else if(k<1.9){const bb=(k-1)/.9;for(let r=0;r<3;r++){c.strokeStyle=`rgba(255,214,90,${Math.max(0,(1-bb)*(.95-r*.28))})`;c.lineWidth=2.6-r*.7;c.beginPath();c.ellipse(to[0],to[1],16+64*bb+r*16,7+26*bb+r*7,-.28,0,7);c.stroke()}
      const g=c.createRadialGradient(to[0],to[1],0,to[0],to[1],40*(1-bb)+6);g.addColorStop(0,`rgba(255,240,180,${.8*(1-bb)})`);g.addColorStop(1,'rgba(255,200,80,0)');c.fillStyle=g;c.beginPath();c.arc(to[0],to[1],40*(1-bb)+6,0,7);c.fill()}
    else uni.fly=null}
  // countdown ring on the active chip
  const cdEl=uniTabs&&uniTabs.querySelector('button.on .cd');if(cdEl){const ph=t>uni.hold?(t%3.2)/3.2:0;cdEl.setAttribute('stroke-dashoffset',(88*(1-ph)).toFixed(1))}
  function drawEnt(e,i,p){const k=(p[2]+1)/2,on=uni.active===i,s=(.62+.38*k)*(on?1.25:1);c.globalAlpha=.35+.65*k;
    const g=c.createRadialGradient(p[0],p[1],0,p[0],p[1],26*s);g.addColorStop(0,on?'rgba(255,222,11,.55)':'rgba(63,211,240,.4)');g.addColorStop(1,'rgba(0,0,0,0)');c.fillStyle=g;c.beginPath();c.arc(p[0],p[1],26*s,0,7);c.fill();
    c.fillStyle=on?'#ffd21f':'#3fd3f0';c.beginPath();c.arc(p[0],p[1],7*s,0,7);c.fill();c.strokeStyle='#fff';c.lineWidth=1.5;c.stroke();
    c.globalAlpha=1;labels.push([p[2]+(on?5:2),()=>{c.globalAlpha=(.45+.55*k)*(uni.active<0?(Math.hypot(p[0]-cx,p[1]-cy)<R*.5?.12:.85):1);c.font=`800 ${15*s}px "Source Sans 3",sans-serif`;const tw=c.measureText(e.n).width+24,bx=p[0]-tw/2,by=p[1]+12*s;rr(c,bx,by,tw,26*s,13*s);
    if(on){const lg=c.createLinearGradient(bx,0,bx+tw,0);lg.addColorStop(0,'#FFE866');lg.addColorStop(1,'#F68A0A');c.fillStyle=lg}else c.fillStyle='rgba(255,255,255,.95)';c.fill();
    c.fillStyle=on?'#3d2a0a':'#1c6fd1';c.textAlign='center';c.textBaseline='middle';c.fillText(e.n,p[0],by+13*s+1);c.globalAlpha=1}])}
  function drawMoon(n,q,i){const k=(q[2]+1)/2,on=uni.active===i;c.globalAlpha=.25+.75*k;c.fillStyle=on?'#FFE866':'#bfefff';c.beginPath();c.arc(q[0],q[1],(2.2+2*k)*q[3],0,7);c.fill();
    c.globalAlpha=1;if(on&&k>.3)labels.push([q[2]+3,()=>{c.globalAlpha=Math.min(1,(k-.55)*3);c.font=`600 ${11*q[3]}px "Source Sans 3",sans-serif`;c.fillStyle=on?'#ffe9a8':'rgba(220,240,255,.85)';c.textAlign='left';c.textBaseline='middle';c.fillText(n,q[0]+7,q[1]);c.globalAlpha=1}])}
}

/* ---------- loop ---------- */
let prev=performance.now();
function loop(n){if(!alive)return;const dt=Math.min(.05,(n-prev)/1000);prev=n;const t=n/1000;
  if(heroVis)hero(t);
  if(visible){if(playing){ft+=dt;if(ft>=FILMS[cur].dur)select(cur+1,true)}render()}
  if(hover>=0)drawThumb(hover,(t*1.1)%FILMS[hover].dur);
  raf=requestAnimationFrame(loop)}
if(RM){hero(4);select(0,false);ft=FILMS[0].dur*.7;setPlay(false);render();
  playBtn.addEventListener('click',()=>{if(playing){prev=performance.now();const tick=n=>{if(!playing||!alive)return;const dt=Math.min(.05,(n-prev)/1000);prev=n;ft+=dt;if(ft>=FILMS[cur].dur)select(cur+1,true);render();requestAnimationFrame(tick)};requestAnimationFrame(tick)}})}
else{select(0,true);setPlay(true);raf=requestAnimationFrame(loop)}
const thumbRO=new ResizeObserver(()=>{thumbs.forEach((b,i)=>drawThumb(i));render()});thumbRO.observe(gal);
document.fonts&&document.fonts.ready.then(()=>{thumbs.forEach((b,i)=>drawThumb(i));render()});

/* ---------- marquee and features ---------- */
const MQ=['AI roof designs','Ready Sites','Ready Deals','Signal & Influencer Engine','AI voice agent','Live pricing engine','Automatic kit ordering','STC checks','Branded proposals','AS/NZS wiring diagrams','Customer portal payments','Two-way SMS','Lead auto-assign'];
$('mq').innerHTML=[...MQ,...MQ].map(s=>`<span>${s}</span>`).join('');
const I=(b)=>`<svg viewBox="0 0 56 56" fill="none" aria-hidden="true"><defs><linearGradient id="sg" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#FFE866"/><stop offset="1" stop-color="#F68A0A"/></linearGradient></defs><rect x="0" y="0" width="56" height="56" rx="16" fill="url(#sg)"/>${b}</svg>`;
const FEAT=[
 ['AI roof designs',I('<path d="M12 37 28 16l16 21Z" stroke="#081f43" stroke-width="2.4" stroke-linejoin="round"/><rect class="an-scan" x="11" y="14" width="34" height="3" rx="1.5" fill="#0b8fd0"/>'),'Every face traced, every border drawn, panels packed inside with a 100 mm setback. Designs go straight into quotes.',['30 to 5,000 designs a month by level','Obstructions and roof steps avoided']],
 ['Ready Sites and Ready Deals',I('<rect x="14" y="16" width="28" height="24" rx="4" stroke="#081f43" stroke-width="2.4"/><path class="an-draw" d="m20 28 5 5 11-11" stroke="#0b8fd0" stroke-width="3" stroke-linecap="round"/>'),'Buy jobs with the system agreed and the payment confirmed, or publish your own deals that customers buy online.',['Design attached to every site','EasyLink approves every deal']],
 ['Leads allocated by level',I('<circle cx="28" cy="28" r="5.5" fill="#081f43"/><circle class="an-pulse" cx="28" cy="28" r="12" stroke="#0b8fd0" stroke-width="2.4"/><circle cx="14" cy="16" r="3.5" fill="#081f43"/><circle cx="42" cy="40" r="3.5" fill="#081f43"/>'),'Open bids on Standard, AI auto-assign on Pro, and first right to jobs in your service areas on Elite.',['Leads in one card with next best action','Set your own service areas']],
 ['Signal & Influencer Engine',I('<path d="M11 36c6-14 10-14 16 0s10 14 17 0" stroke="#081f43" stroke-width="2.4" class="an-draw"/><circle cx="41" cy="16" r="4.5" fill="#0b8fd0" class="an-blink"/>'),'Tracks every signal a customer gives, inside and outside the platform, and tells you who to call and when.',['Glowing chip when something new happens','Full engine on Elite, demo on Standard and Pro']],
 ['AI voice agent',I('<g class="an-wave" fill="#081f43"><rect x="14" y="20" width="4.5" height="16" rx="2"/><rect x="21.5" y="15" width="4.5" height="26" rx="2"/><rect x="29" y="18" width="4.5" height="20" rx="2" fill="#0b8fd0"/><rect x="36.5" y="14" width="4.5" height="28" rx="2"/><rect x="44" y="21" width="4" height="14" rx="2"/></g>'),'Jay calls new leads, answers questions about their roof and system, and books site visits into your calendar.',['Recordings and transcripts saved','Part of the Elite communication centre']],
 ['Pricing engine and kit ordering',I('<path d="M13 18h4l4 16h17l4-12H19" stroke="#081f43" stroke-width="2.4" stroke-linejoin="round"/><circle cx="23" cy="40" r="3" fill="#0b8fd0"/><circle cx="36" cy="40" r="3" fill="#0b8fd0"/>'),'Live prices from partner warehouses. Accepted jobs send their bill of materials to the cart from the cheapest warehouse with stock.',['STC eligibility checked on every quote','Choose your own warehouse on Elite']],
 ['Branded proposals',I('<rect x="16" y="11" width="24" height="34" rx="3" stroke="#081f43" stroke-width="2.4"/><rect x="20" y="31" width="4" height="9" fill="#081f43"/><rect x="26" y="26" width="4" height="14" fill="#0b8fd0"/><rect x="32" y="20" width="4" height="20" fill="#081f43" class="an-blink"/>'),'PDF and animated proposals with your logo and colours, built around free energy, lower bills and export income.',['Pick sections from a content library','Customers accept and pay in their portal']],
 ['Technical section',I('<path d="M12 28h8l3-8 6 16 3-8h12" stroke="#081f43" stroke-width="2.4" class="an-draw"/><circle cx="28" cy="28" r="19" stroke="#0b8fd0" stroke-width="1.6" stroke-dasharray="3 5" class="an-spin"/>'),'Wiring diagrams, device installation diagrams, circuit protection and CT routing to Australian and New Zealand standards.',['On every sale lead','Shared with your crew on site']],
 ['Customer-ready payments',I('<rect x="11" y="17" width="34" height="23" rx="4" stroke="#081f43" stroke-width="2.4"/><path d="M11 24h34" stroke="#081f43" stroke-width="2.4"/><rect x="16" y="31" width="11" height="4" rx="2" fill="#0b8fd0" class="an-blink"/>'),'Deposits on acceptance, payment links from staff, Zip and Afterpay, and automatic reminders by SMS and email.',['Two-way SMS with customers','Payment status on every job']]];
const featCard=f=>`<article class="card">${f[1]}<h3>${f[0]}</h3><p>${f[2]}</p><ul>${f[3].map(x=>`<li>${x}</li>`).join('')}</ul></article>`;
/* screen 1: win the work · screen 2: close and deliver */
$('grid').innerHTML=[0,2,1,3].map(i=>featCard(FEAT[i])).join('');
$('grid2').innerHTML=[4,6,5,7,8].map(i=>featCard(FEAT[i])).join('');

/* ---------- animated map (positions measured on the EasyLink map image) ---------- */
const MH=[['Darwin',539,169],['Cairns',932,324],['Noosa',1073,492],['Brisbane',1101,548],['Gold Coast',1091,595],['Tweed Heads',1080,649],['Byron Bay',1114,703],['Newcastle',1063,780],['Sydney',1041,831],['Wollongong',1033,883],['Melbourne',963,934],['Geelong',916,941],['Adelaide',763,857],['Perth',145,770]];
const MI=[[605,170],[514,277],[895,326],[970,450],[1040,712],[161,794],[817,886],[989,924],[881,931]];
const near=p=>MH.reduce((b,h)=>Math.hypot(h[1]-p[0],h[2]-p[1])<Math.hypot(b[1]-p[0],b[2]-p[1])?h:b);
const tour=['Perth','Adelaide','Geelong','Melbourne','Wollongong','Sydney','Newcastle','Byron Bay','Tweed Heads','Gold Coast','Brisbane','Noosa','Cairns','Darwin'].map(n=>MH.find(h=>h[0]===n));
let loopD=`M${tour[0][1]} ${tour[0][2]}`;for(let i=1;i<=tour.length;i++){const a=tour[i-1],b=tour[i%tour.length];const mx=(a[1]+b[1])/2,my=(a[2]+b[2])/2,dx=b[1]-a[1],dy=b[2]-a[2],k=.18;loopD+=` Q${(mx-dy*k).toFixed(0)} ${(my+dx*k).toFixed(0)} ${b[1]} ${b[2]}`}
const mapSv=$('mapSv');
mapSv.innerHTML=`<defs><radialGradient id="cm"><stop offset="0" stop-color="#fff"/><stop offset=".35" stop-color="#FFE866"/><stop offset="1" stop-color="#F68A0A" stop-opacity="0"/></radialGradient><linearGradient id="ln" x1="0" x2="1"><stop offset="0" stop-color="#F68A0A"/><stop offset="1" stop-color="#05afd1"/></linearGradient></defs>
<path id="tourP" d="${loopD}" fill="none" stroke="url(#ln)" stroke-width="5" stroke-linecap="round" class="net" opacity=".75"/>
${MI.map(p=>{const h=near(p);return`<path d="M${p[0]} ${p[1]} L${h[1]} ${h[2]}" stroke="#05afd1" stroke-width="3.5" class="net" opacity=".9"/><circle class="inst" cx="${p[0]}" cy="${p[1]}" r="12" fill="#05afd1" opacity=".55"/>`}).join('')}
${MH.map((h,i)=>`<g data-hub="${i}"><circle class="hubp" cx="${h[1]}" cy="${h[2]}" r="14" fill="none" stroke="#ff3c3c" stroke-width="5" style="animation-delay:${(i*.19).toFixed(2)}s"/><circle class="sel" cx="${h[1]}" cy="${h[2]}" r="34" fill="none" stroke="#F68A0A" stroke-width="6" opacity="0"/></g>`).join('')}
${[0,1,2].map(k=>`<circle r="${k?11:16}" fill="url(#cm)"><animateMotion dur="${16+k*3}s" begin="${k*-5.5}s" repeatCount="indefinite" rotate="auto"><mpath href="#tourP"/></animateMotion></circle>`).join('')}`;
const hubsEl=$('hubs');
hubsEl.innerHTML=MH.map((h,i)=>`<button type="button" data-i="${i}" aria-pressed="false">${h[0]}</button>`).join('');
let hubSel=-1;
hubsEl.addEventListener('click',e=>{const b=e.target.closest('button');if(!b)return;const i=+b.dataset.i;hubSel=hubSel===i?-1:i;
  hubsEl.querySelectorAll('button').forEach((x,j)=>{x.classList.toggle('on',j===hubSel);x.setAttribute('aria-pressed',j===hubSel)});
  mapSv.querySelectorAll('.sel').forEach((c,j)=>c.setAttribute('opacity',j===hubSel?1:0))});
const mapbox=$('mapbox');
const mio=new IntersectionObserver(es=>es.forEach(en=>{if(en.isIntersecting){mapbox.classList.add('in');
  root.querySelectorAll('[data-count]').forEach(el=>{const to=+el.dataset.count,t0=performance.now();const st=n=>{const k=Math.min(1,(n-t0)/1400);el.textContent=Math.round(to*E(k));if(k<1)requestAnimationFrame(st)};RM?el.textContent=to:requestAnimationFrame(st)});mio.disconnect()}}),{threshold:.25});
mio.observe(mapbox);

/* ---------- reviews: live site data, editable in the portal UI ---------- */
const PHOTOS=['/images/feedback/1.jpg','/images/feedback/2.jpg','/images/feedback/3.jpg','/images/feedback/4.png','/images/feedback/5.png'];
const PAGES=['Home','Installers','Customers'];
const SEED=[
 {name:'Dalton Tolentino Sandico',rating:5,quote:"I'm happy with the service that i have received from Easylink Solar. Highly Recommended!!",img:PHOTOS[0]},
 {name:'Joy-cris Tan',rating:5,quote:'Hi Sujay and team, thank you for helping me save power cost thru a proper and professional way of solar system installation. I highly recommend this company if you want to save and earn power credits. The after sales program is awesome! Give them a call now! Thanks again.',img:PHOTOS[1]},
 {name:'Cha Chie',rating:5,quote:"Sales representative Sujay is very transparent, a man of his words and will help you all the way, doesn't miss a call and messages. Very optimistic and professional. I've got a single phase main switch but the inverter I've chosen is a 3 phase inverter, they actually convert my single phase main switch to 3 phase free of charge! As for the team of installers led by David, exceptional as well. Very professional and installs the system neatly! Very happy with the experience! Thank you Easylink Solar!",img:PHOTOS[2]},
 {name:'Verified Customer',rating:5,quote:'Another successful installation at Kariong, for Ms. Kim and Mr. Robert - 13.3kW and 15kW inverter with future system upgrade capacity and battery.',img:PHOTOS[3]},
 {name:'Saad Abood',rating:5,quote:'Very accurate. Good panels and inverters. Professional installation.',img:PHOTOS[4]}
].map((r,i)=>({...r,id:'r'+(i+1),live:true,on:['Home','Installers']}));
const reviews=SEED;
const STAR='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"><path d="m12 3 2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.9 1-6.1-4.4-4.3 6.1-.9z"/></svg>';
const STARF='<svg viewBox="0 0 24 24" fill="currentColor"><path d="m12 3 2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.9 1-6.1-4.4-4.3 6.1-.9z"/></svg>';
let rc=0,rTimer;
const shown=()=>reviews.filter(r=>r.live&&r.on.includes('Installers'));
function drawCarousel(){const list=shown(),card=$('rcard'),dots=$('rDots');
  if(!list.length){card.innerHTML='<p class="empty">Reviews are loading.</p>';dots.innerHTML='';return}
  rc=(rc+list.length)%list.length;const r=list[rc];
  card.innerHTML=`<div class="rphoto"><img src="${esc(r.img)}" alt="Solar installation for ${esc(r.name)}"></div><div class="rbody"><div><div class="stars" role="img" aria-label="Rated ${r.rating} out of 5">${STAR.repeat(r.rating)}</div><p class="rq${r.quote.length>260?" long":""}" style="margin-top:clamp(12px,2.4vh,26px)">“${esc(r.quote)}”</p></div><p class="rname">${esc(r.name)}</p></div>`;
  dots.innerHTML=list.map((x,i)=>`<button type="button" aria-label="Show review ${i+1} of ${list.length}" aria-current="${i===rc}" data-i="${i}"></button>`).join('')}
function auto(){clearInterval(rTimer);if(!RM)rTimer=setInterval(()=>{rc++;drawCarousel()},6000)}
$('rPrev').onclick=()=>{rc--;drawCarousel();auto()};
$('rNext').onclick=()=>{rc++;drawCarousel();auto()};
$('rDots').addEventListener('click',e=>{const b=e.target.closest('button');if(b){rc=+b.dataset.i;drawCarousel();auto()}});

drawCarousel();auto();


return()=>{alive=false;cancelAnimationFrame(raf);try{circRO.disconnect();io.disconnect();mio.disconnect();thumbRO.disconnect()}catch(e){}clearInterval(rTimer);document.body.classList.remove('lights-off')};
}
