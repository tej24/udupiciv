<script>
(async()=>{
const insp=document.getElementById('insp');
let D;try{D=await(await fetch('data.json')).json()}catch(e){insp.innerHTML='<p>The map data could not be loaded. Reload the page to try again.</p>';return}
const LAT0=14.07,LON0=74.40,KX=Math.cos(13.45*Math.PI/180)*111.32,KY=110.57;
const P=([lon,lat])=>[(lon-LON0)*KX,(LAT0-lat)*KY];
const INV=(x,y)=>[x/KX+LON0,LAT0-y/KY];
const fmt=n=>Math.round(n).toLocaleString('en-IN');
const pct=(a,b)=>b?100*a/b:0;
function esc(s){return String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]))}
function inPoly(x,y,poly){let c=false;for(let i=0,j=poly.length-1;i<poly.length;j=i++){const[xi,yi]=poly[i],[xj,yj]=poly[j];if((yi>y)!=(yj>y)&&x<(xj-xi)*(y-yi)/(yj-yi)+xi)c=!c}return c}
const inAny=(x,y,rings)=>rings.some(r=>inPoly(x,y,r));
function bbOf(rings){let a=1e9,b=1e9,c=-1e9,d=-1e9;for(const r of rings)for(const[x,y]of r){if(x<a)a=x;if(y<b)b=y;if(x>c)c=x;if(y>d)d=y}return[a,b,c,d]}
const inBB=(x,y,bb)=>x>=bb[0]&&x<=bb[2]&&y>=bb[1]&&y<=bb[3];
const prep=list=>list.map(o=>{const rings=o.rings.map(r=>r.map(P));return{...o,rings,bb:bbOf(rings)}});
const findIn=(list,x,y)=>list.find(o=>inBB(x,y,o.bb)&&inAny(x,y,o.rings));
const ringArea=r=>{let a=0;for(let i=0,j=r.length-1;i<r.length;j=i++)a+=(r[j][0]+r[i][0])*(r[j][1]-r[i][1]);return Math.abs(a/2)};
const minD=(x,y,pts)=>{let m=1e18;for(const p of pts){const d=(p[0]-x)**2+(p[1]-y)**2;if(d<m)m=d}return Math.sqrt(m)};
function segD(px,py,ax,ay,bx,by){const dx=bx-ax,dy=by-ay,l=dx*dx+dy*dy;let t=l?((px-ax)*dx+(py-ay)*dy)/l:0;t=Math.max(0,Math.min(1,t));return Math.hypot(ax+t*dx-px,ay+t*dy-py)}
function lineD(x,y,L){let m=1e9;for(let i=1;i<L.length;i++)m=Math.min(m,segD(x,y,L[i-1][0],L[i-1][1],L[i][0],L[i][1]));return m}
function hash(x,y){let h=Math.sin(x*127.1+y*311.7)*43758.5453;return h-Math.floor(h)}
function noise(x,y){const xi=Math.floor(x),yi=Math.floor(y),xf=x-xi,yf=y-yi,s=t=>t*t*(3-2*t);const a=hash(xi,yi),b=hash(xi+1,yi),c=hash(xi,yi+1),d=hash(xi+1,yi+1);return a+(b-a)*s(xf)+(c-a)*s(yf)+(a-b-c+d)*s(xf)*s(yf)}
const fbm=(x,y)=>.55*noise(x/9,y/9)+.3*noise(x/4,y/4)+.15*noise(x/1.7,y/1.7);

// ---- KGIS layers ----
const distR=D.district.map(r=>r.map(P));
const tal=prep(D.taluks),nbr=prep(D.neighbors),gps=prep(D.gps),hob=prep(D.hobli),acs=prep(D.ac),wards=prep(D.wards),vill=prep(D.vill);
const coastP=D.coastPts.map(P),crestP=D.crestPts.map(P);
const PCN=Object.fromEntries(D.pc.map(p=>[p.c,p.n.replace('Chikmaglur','Chikmagalur')]));
const GPN=Object.fromEntries(D.gps.map(g=>[g.c,g.n]));
const T2B={Kundapura:'Kundapura',Bainduru:'Kundapura',Udupi:'Udupi',Brahmavara:'Udupi',Kapu:'Udupi',Karkala:'Karkal',Hebri:'Karkal'};
const TCOL={Bainduru:'#d97ab0',Kundapura:'#e8c35a',Brahmavara:'#7fbf5a',Udupi:'#3d9e8c',Kapu:'#5fb0d8',Hebri:'#a77fd0',Karkala:'#c45c3a'};
const ACOL={Baindur:'#d97ab0',Kundapur:'#e8c35a',Udupi:'#3d9e8c',Kapu:'#5fb0d8',Karkala:'#c45c3a'};
const BN={Kundapura:'Kundapura',Udupi:'Udupi',Karkal:'Karkala'};

// ---- census units (villages, census towns, towns, CMC outgrowths) ----
const UNITS=D.units;
UNITS.forEach((u,i)=>{u.i=i;u.lit_n=u.lit/100*(u.p-u.k);u.farm_n=u.cl+u.al;u.farm=pct(u.farm_n,u.tw);u.sr=u.m?1000*u.f/u.m:0;u.polys=[];u.gpn=GPN[u.gp]||'';u.n=u.n.replace(/ \((CT|TMC|TP)\)$/,'');u.sn=u.kind==='City (CMC)'?'Udupi city':u.n.replace(' (Udupi CMC outgrowth)','')});
vill.forEach(v=>UNITS[v.u].polys.push(v));
UNITS.forEach(u=>{let A=0,cx=0,cy=0;for(const v of u.polys)for(const r of v.rings){const a=ringArea(r);A+=a;const m=r.reduce((s,p)=>[s[0]+p[0],s[1]+p[1]],[0,0]);cx+=m[0]/r.length*a;cy+=m[1]/r.length*a}u.ak=A;u.xy=[cx/A,cy/A];u.area=u.a>0?u.a:A});

// rivers & roads (approximate courses), protected areas (approximate)
const rivers={'Udyavara (Pangala)':[[74.86,13.25],[74.80,13.28],[74.76,13.30],[74.728,13.31]],'Swarna':[[75.06,13.30],[74.96,13.30],[74.87,13.33],[74.80,13.355],[74.74,13.38],[74.705,13.42],[74.69,13.43]],'Sita':[[75.07,13.47],[74.98,13.46],[74.88,13.45],[74.80,13.46],[74.73,13.45],[74.69,13.43]],'Haladi':[[74.96,13.58],[74.86,13.57],[74.76,13.60],[74.685,13.625]],'Varahi':[[74.99,13.72],[74.92,13.69],[74.86,13.66],[74.77,13.63],[74.685,13.63]],'Chakra':[[74.93,13.80],[74.84,13.73],[74.74,13.67],[74.67,13.635]],'Souparnika':[[74.82,13.865],[74.76,13.81],[74.70,13.74],[74.67,13.64]]};
const riverK=Object.fromEntries(Object.entries(rivers).map(([k,v])=>[k,v.map(P)]));
const NH66=[[74.59,13.95],[74.63,13.87],[74.65,13.79],[74.655,13.70],[74.69,13.62],[74.71,13.52],[74.745,13.43],[74.76,13.37],[74.75,13.30],[74.76,13.21],[74.775,13.10],[74.79,13.04]].map(P);
const protectedA=[{n:'Mookambika Wildlife Sanctuary',c:P([74.86,13.83]),r:9},{n:'Someshwara Wildlife Sanctuary',c:P([75.03,13.47]),r:5},{n:'Kudremukh National Park (edge)',c:P([75.11,13.20]),r:7}];

// game cities (positions approximate, populations from the census)
const cities=[
 {n:'Udupi',lab:'b',ll:[74.7451,13.3389],cap:1,pop:144960,t:'District HQ · Sri Krishna Matha · birthplace of Syndicate & Corporation banks',y:{f:2,p:2,g:5,s:2,c:5}},
 {n:'Manipal',lab:'r',ll:[74.7865,13.3525],t:'Inside Udupi CMC · university & medical town (MAHE, KMC)',y:{g:3,s:6}},
 {n:'Malpe',lab:'l',ll:[74.7041,13.3500],t:'Main fishing harbour · shipyard in the harbour complex',y:{f:5,p:3,g:3}},
 {n:'Kundapura',ll:[74.6896,13.6269],pop:30444,t:'Town municipal council · estuary of the Varahi, Haladi, Chakra and Souparnika',y:{f:3,p:2,g:3}},
 {n:'Karkala',ll:[74.9918,13.2131],pop:25800,t:'Gommateshwara monolith, Chaturmukha Basadi · granite country',y:{p:4,g:2,c:4}},
 {n:'Padubidri',ll:[74.770,13.140],pop:11611,t:'Nadsal census town · UPCL thermal plant (2×600 MW) · Suzlon blade factory',y:{p:6,g:2,f:1}},
 {n:'Saligrama',ll:[74.705,13.493],pop:15123,t:'Town panchayat · Kota–Saligrama temple towns',y:{f:2,g:2,c:2}},
 {n:'Brahmavar',lab:'l',ll:[74.740,13.435],pop:6809,t:'Varamballi census town · taluk HQ since 2018 · paddy delta',y:{f:4,g:1}},
 {n:'Kaup',lab:'l',ll:[74.747,13.227],t:'Taluk HQ (Kapu) since 2018 · lighthouse & beach',y:{f:2,g:2,c:1}},
 {n:'Byndoor',ll:[74.633,13.866],pop:5245,t:'Village in 2011 · taluk HQ since 2018',y:{f:3,g:1}},
 {n:'Gangolli',lab:'l',ll:[74.668,13.650],pop:13014,t:'Fishing port on the Kundapura estuary · 4th-largest village',y:{f:4,g:2}},
 {n:'Kollur',ll:[74.814,13.864],pop:3265,t:'Mookambika temple · foot of Kodachadri',y:{c:6,g:2}},
 {n:'Hebri',ll:[74.985,13.463],pop:6006,t:'Taluk HQ since 2018 · gateway to the Agumbe ghat',y:{f:1,p:1,c:1}},
 {n:'Hosangadi',ll:[74.920,13.693],pop:4872,t:'Varahi hydroelectric project (KPCL)',y:{p:5}},
 {n:'Shiroor',ll:[74.600,13.925],pop:17432,t:'Largest village in the district · northern border',y:{f:3,g:2}},
 {n:'Nitte',ll:[74.937,13.188],pop:12354,t:'Engineering-college village near Karkala',y:{s:3,f:1}},
 {n:'Barkur',ll:[74.748,13.470],t:'Old Alupa capital · temple ruins',y:{c:3,f:1}},
 {n:'Shankarapura',lab:'b',ll:[74.800,13.262],t:'Udupi mallige jasmine · GI-tagged flower trade',y:{g:3,f:1}},
 {n:'St Mary’s Islands',lab:'l',ll:[74.673,13.378],wonder:1,t:'Natural wonder · columnar basalt, a National Geological Monument',y:{c:3,g:1}}];
cities.forEach(c=>c.k=P(c.ll));

// ---- hex grid ----
const R=0.9,HW=Math.sqrt(3)*R,HH=1.5*R,AREA=2.598*R*R;
const W=(75.50-LON0)*KX,H=(LAT0-12.96)*KY;
const hexes=[];
for(let j=0;j*HH<H;j++)for(let i=0;i*HW<W;i++){
 const x=i*HW+(j%2?HW/2:0),y=j*HH,[lon,lat]=INV(x,y);const h={x,y,lon,lat,i,j};
 if(inAny(x,y,distR)){
  h.inside=1;const dC=minD(x,y,coastP),dE=minD(x,y,crestP),t=dC/(dC+dE+.01);h.t=t;
  let e=10+880*Math.pow(t,2.3)+(fbm(x,y)-.5)*(30+380*t);
  let rv=null,rd=9;for(const k in riverK){const d=lineD(x,y,riverK[k]);if(d<rd){rd=d;rv=k}}
  if(rd<.75){h.river=rv;e*=.65}
  h.elev=Math.max(3,Math.round(e));
  h.prot=protectedA.find(p=>Math.hypot(x-p.c[0],y-p.c[1])<p.r)?.n||null;
  h.ter=dC<1.2?'coast':h.elev<38?'paddy':h.elev<160?'laterite':h.elev<520?'hills':'ghats';
  h.forest=!!h.prot||(h.ter==='hills'&&fbm(x+40,y)>.38)||h.ter==='ghats';
  h.rain=Math.round(3900+2600*Math.pow(t,1.4)+(fbm(x+9,y+3)-.5)*400);
  h.tk=findIn(tal,x,y)?.n||null;h.hob=findIn(hob,x,y)?.n||null;h.ac=findIn(acs,x,y)||null;h.gp=findIn(gps,x,y)?.c||null;
  const v=findIn(vill,x,y);h.u=v?v.u:-1;
 } else {const nb=findIn(nbr,x,y);if(nb)h.foreign=nb.n;else h.ocean=1}
 hexes.push(h);
}
const land=hexes.filter(h=>h.inside);
function nearestHex(x,y,pool){let b=null,m=1e9;for(const h of pool){const d=(h.x-x)**2+(h.y-y)**2;if(d<m){m=d;b=h}}return b}
// fill tiny gaps left by simplified polygons from the nearest assigned hex
const assigned=land.filter(h=>h.u>=0);
land.forEach(h=>{if(h.u<0){const n=nearestHex(h.x,h.y,assigned);h.u=n.u;h.gap=1}
 for(const k of['tk','hob','ac','gp'])if(!h[k]){const n=nearestHex(h.x,h.y,land.filter(o=>o[k]));if(n)h[k]=n[k]}});
// share each unit's count evenly across its hexes; units too small for a hex go to the hex at their centre
const cnt=new Map();land.forEach(h=>cnt.set(h.u,(cnt.get(h.u)||0)+1));
land.forEach(h=>h.sh=[[h.u,1/cnt.get(h.u)]]);
UNITS.forEach(u=>{if(!cnt.get(u.i)){const h=nearestHex(u.xy[0],u.xy[1],land);h.sh.push([u.i,1]);u.tiny=1}});
const F=['p','k','lit_n','tw','farm_n','hh','m','f'];
land.forEach(h=>{F.forEach(f=>h[f]=0);for(const[u,s]of h.sh)F.forEach(f=>h[f]+=UNITS[u][f]*s);h.dens=h.p/AREA;h.litr=pct(h.lit_n,h.p-h.k);h.farm=pct(h.farm_n,h.tw)});

// resources
const RES={fish:['Fish','#5fc4e0'],cashew:['Cashew','#e0b070'],coconut:['Coconut','#8fd070'],areca:['Arecanut','#c8d060'],rubber:['Rubber','#a0a0a0'],paddy:['Paddy','#e6d36a'],granite:['Granite','#c9c3d6'],jasmine:['Jasmine','#ffffff'],power:['Power','#ffd23f'],tiles:['Clay tiles','#d9653b']};
const oceanH=hexes.filter(h=>h.ocean);
[['granite',[74.99,13.23]],['granite',[74.96,13.20]],['jasmine',[74.80,13.262]],['power',[74.770,13.155]],['power',[74.920,13.693]],['tiles',[74.75,13.33]],['tiles',[74.70,13.62]],['fish',[74.68,13.35]],['fish',[74.655,13.65]],['fish',[74.64,13.50]],['fish',[74.72,13.22]],['fish',[74.61,13.80]]].forEach(([r,ll])=>{const[x,y]=P(ll);const h=nearestHex(x,y,r==='fish'?oceanH:land);if(h){h.res=r;h.resNamed=1}});
land.forEach(h=>{if(h.res||hash(h.i*1.7,h.j*2.3)>.06)return;h.res={coast:'coconut',paddy:'paddy',laterite:hash(h.i,h.j)>.5?'cashew':'coconut',hills:h.forest?'rubber':'areca',ghats:null}[h.ter]});

// ---- lenses ----
const TER={coast:['#e3d28f','Beach & coconut belt'],paddy:['#8fbf4f','Paddy plains & estuaries'],laterite:['#b5683f','Laterite plateau'],hills:['#4f8a3c','Midland hills'],ghats:['#6f6a5c','Western Ghats']};
const bins=(B,unit,first)=>{let p=first;return B.map(([v,c])=>{const s=v>1e8?`over ${fmt(p)}`:`${fmt(p)}–${fmt(v)}`;p=v;return row(c,s+unit)}).join('')};
const DB=[[50,'#13312f'],[150,'#1f5a4a'],[300,'#3f8a52'],[600,'#9bb84a'],[1500,'#e8c35a'],[4000,'#f08a3c'],[1e9,'#ff5a4a']];
const RB=[[4200,'#9fd2e6'],[4600,'#5fb0d8'],[5000,'#3a86c0'],[5500,'#2a5ea6'],[1e9,'#2b3a86']];
const LB=[[75,'#5a2030'],[80,'#7a2e3a'],[84,'#b0584a'],[87,'#d9a053'],[90,'#b9cf6a'],[93,'#5fb07a'],[1e9,'#2f8f8a']];
const FB=[[5,'#2a3d5a'],[15,'#3f6e7a'],[25,'#6f9a5a'],[35,'#b5b04a'],[45,'#d98a3a'],[1e9,'#c4502a']];
const pickB=(B,v)=>B.find(b=>v<b[0])[1];
const GPPAL=['#3d7d6e','#6e8f3f','#9a7a3a','#5a6f9a','#8a5a7a','#4f8a8a','#a0683f','#6a7f55'];
const gpCol=c=>c?GPPAL[Math.floor(hash(+c%997,+c%61)*GPPAL.length)]:'#3a4a48';
const LENS={
 terrain:{n:'Terrain',chip:'model',col:h=>TER[h.ter][0],legend:()=>Object.values(TER).map(([c,l])=>row(c,l)).join('')+row('#2f6b3a','Forest (darker hex)')+row('#5fd0c0','Protected area (dashed ring)')},
 density:{n:'Density',chip:'real',lines:'vill',col:h=>pickB(DB,h.dens),legend:()=>bins(DB,' people/km²',0)+note('Each village’s 2011 count, shared across the hexes inside its KGIS boundary.')},
 literacy:{n:'Literacy',chip:'real',lines:'vill',col:h=>pickB(LB,h.litr),legend:()=>bins(LB,'% literate (age 7+)',70)+note('Village-level rates from the 2011 census.')},
 farm:{n:'Farm work',chip:'real',lines:'vill',col:h=>pickB(FB,h.farm),legend:()=>bins(FB,'% of workers in farming',0)+note('Cultivators + agricultural labourers, main and marginal, by village.')},
 panchayats:{n:'Panchayats',chip:'real',lines:'gp',col:h=>UNITS[h.u].kind.startsWith('Village')||UNITS[h.u].kind==='Census town'?gpCol(h.gp):'#3a4a48',legend:()=>row(GPPAL[0],`${new Set(gps.map(g=>g.c)).size} gram panchayats (colours only tell neighbours apart)`)+row('#3a4a48','Statutory towns and Udupi city (urban local bodies)')+note('KGIS gram-panchayat boundaries. Click a hex for the panchayat’s villages and population.')},
 seats:{n:'Constituencies',chip:'real',lines:'ac',col:h=>h.ac?ACOL[h.ac.n]||'#555':'#555',legend:()=>acs.map(a=>row(ACOL[a.n],`${a.n} · ${PCN[a.pc]} Lok Sabha`)).join('')+note('KGIS assembly constituency boundaries.')},
 taluks:{n:'Taluks',chip:'real',lines:'tal',col:h=>TCOL[h.tk],legend:()=>tal.map(t=>row(TCOL[t.n],`${t.n} · ${fmt(t.area)} km²`)).join('')+note('KGIS boundaries of the seven taluks (since 2018).')},
 rainfall:{n:'Rainfall',chip:'model',col:h=>pickB(RB,h.rain),legend:()=>bins(RB,' mm/yr',3800)+note('Coast-to-Ghats gradient, anchored to the 4,285 mm district normal.')},
 relief:{n:'Relief',chip:'model',col:h=>relc(h.elev),legend:()=>[[10,'0'],[150,'150'],[400,'400'],[900,'900+']].map(([e,l])=>row(relc(e),l+' m (estimated)')).join('')}
};
function relc(e){const t=Math.min(1,e/900);return`hsl(${95-70*t},${35+10*t}%,${28+42*t}%)`}
function row(c,l){return`<div class="row"><i style="background:${c}"></i>${l}</div>`}
function note(s){return`<div class="note" style="margin:4px 0 0">${s}</div>`}

// ---- canvas ----
const cv=document.getElementById('map'),ctx=cv.getContext('2d'),wrap=document.getElementById('mapwrap');
let view={s:8,ox:0,oy:0},lens='terrain',showRes=true,sel=null,selU=null,dpr=1;
const corners=[...Array(6)].map((_,k)=>{const a=Math.PI/180*(60*k-30);return[Math.cos(a)*R,Math.sin(a)*R]});
const sx=x=>x*view.s+view.ox,sy=y=>y*view.s+view.oy;
function fit(){const w=wrap.clientWidth,h=wrap.clientHeight;const xs=distR[0].map(p=>p[0]),ys=distR[0].map(p=>p[1]);const x0=Math.min(...xs)-6,x1=Math.max(...xs)+3,y0=Math.min(...ys)-2,y1=Math.max(...ys)+2;view.s=Math.min(w/(x1-x0),h/(y1-y0));view.ox=w/2-(x0+x1)/2*view.s;view.oy=h/2-(y0+y1)/2*view.s;draw()}
function resize(){dpr=window.devicePixelRatio||1;cv.width=wrap.clientWidth*dpr;cv.height=wrap.clientHeight*dpr;draw()}
function hexPath(h,k=1){ctx.beginPath();corners.forEach(([cx,cy],n)=>{const X=sx(h.x+cx*k),Y=sy(h.y+cy*k);n?ctx.lineTo(X,Y):ctx.moveTo(X,Y)});ctx.closePath()}
function ring(L){L.forEach(([x,y],k)=>k?ctx.lineTo(sx(x),sy(y)):ctx.moveTo(sx(x),sy(y)));ctx.closePath()}
function strokeSet(list,style,w){ctx.strokeStyle=style;ctx.lineWidth=w;ctx.beginPath();list.forEach(o=>o.rings.forEach(ring));ctx.stroke()}
function polyline(L){ctx.beginPath();L.forEach(([x,y],k)=>k?ctx.lineTo(sx(x),sy(y)):ctx.moveTo(sx(x),sy(y)))}
function centroid(o){let A=0,cx=0,cy=0;for(const r of o.rings){const a=ringArea(r);A+=a;cx+=r.reduce((s,p)=>s+p[0],0)/r.length*a;cy+=r.reduce((s,p)=>s+p[1],0)/r.length*a}return[cx/A,cy/A]}
tal.forEach(t=>t.c=centroid(t));acs.forEach(a=>a.c=centroid(a));wards.forEach(w=>w.c=centroid(w));
let raf=0;function draw(){if(!raf)raf=requestAnimationFrame(render)}
function label(t,x,y,f){ctx.font=f;ctx.textAlign='center';ctx.lineWidth=3;ctx.strokeStyle='rgba(0,0,0,.65)';ctx.strokeText(t,x,y);ctx.fillStyle='#fff';ctx.fillText(t,x,y)}
function render(){raf=0;const w=cv.width/dpr,h=cv.height/dpr;ctx.setTransform(dpr,0,0,dpr,0,0);ctx.fillStyle='#0a3a44';ctx.fillRect(0,0,w,h);
 const L=LENS[lens],z=view.s,m=R*z;
 for(const hx of hexes){const X=sx(hx.x),Y=sy(hx.y);if(X<-m||Y<-m||X>w+m||Y>h+m)continue;
  hexPath(hx,.985);
  if(hx.ocean){ctx.fillStyle='#0f4f5a';ctx.fill();if(z>14&&hash(hx.i,hx.j)>.55){ctx.strokeStyle='rgba(180,230,235,.22)';ctx.lineWidth=1;ctx.beginPath();ctx.arc(X-m*.2,Y,m*.25,Math.PI*1.1,Math.PI*1.9);ctx.stroke()}continue}
  if(hx.foreign){ctx.fillStyle='#1d2f2a';ctx.fill();continue}
  ctx.fillStyle=L.col(hx);ctx.fill();
  if(lens==='terrain'){if(hx.forest){ctx.fillStyle='rgba(15,50,25,.38)';ctx.fill();if(z>11)tree(X,Y,m)}if(hx.ter==='ghats'&&z>9)mount(X,Y,m)}
  if(z>7){ctx.strokeStyle='rgba(0,0,0,.16)';ctx.lineWidth=1;ctx.stroke()}
 }
 nbr.forEach(n=>strokeSet([n],'rgba(200,220,200,.25)',1));
 if(lens==='terrain'){ctx.setLineDash([5,4]);ctx.strokeStyle='#5fd0c0';ctx.lineWidth=1.5;protectedA.forEach(p=>{ctx.beginPath();ctx.arc(sx(p.c[0]),sy(p.c[1]),p.r*z,0,7);ctx.stroke()});ctx.setLineDash([])}
 ctx.lineCap='round';ctx.lineJoin='round';
 for(const k in riverK){polyline(riverK[k]);ctx.strokeStyle='rgba(8,40,60,.5)';ctx.lineWidth=Math.min(9,Math.max(2,z*.42));ctx.stroke();ctx.strokeStyle='#58b8e0';ctx.lineWidth=Math.min(6,Math.max(1.2,z*.26));ctx.stroke()}
 if(z>5){polyline(NH66);ctx.strokeStyle='rgba(255,240,210,.55)';ctx.lineWidth=Math.min(3,Math.max(1,z*.12));ctx.setLineDash([Math.min(14,z*.7),Math.min(10,z*.5)]);ctx.stroke();ctx.setLineDash([])}
 // boundary overlays by lens
 if(L.lines==='vill'&&z>11)strokeSet(vill,'rgba(255,255,255,.28)',.8);
 if(L.lines==='gp')strokeSet(gps,'rgba(255,255,255,.55)',z>11?1.1:.7);
 if(L.lines==='ac')strokeSet(acs,'rgba(255,255,255,.9)',1.6);
 strokeSet(tal,L.lines==='tal'?'rgba(255,255,255,.85)':'rgba(243,227,176,.3)',L.lines==='tal'?1.6:1);
 if(z>30)strokeSet(wards,'rgba(255,240,200,.6)',1);
 ctx.beginPath();distR.forEach(ring);ctx.strokeStyle='#f3e3b0';ctx.lineWidth=2;ctx.stroke();
 if(selU){strokeSet(selU.polys,'#ffd23f',2.5)}
 if(L.lines==='tal'&&z>5)tal.forEach(t=>label(t.n,sx(t.c[0]),sy(t.c[1]),'15px Marcellus'));
 if(L.lines==='ac'&&z>5)acs.forEach(a=>label(a.n,sx(a.c[0]),sy(a.c[1]),'15px Marcellus'));
 if(L.lines==='vill'&&z>22)UNITS.forEach(u=>{if(z>30&&u.b==='Udupi'&&(u.kind==='City (CMC)'||u.kind==='CMC outgrowth'))return;if(!u.tiny||z>34)label(u.sn,sx(u.xy[0]),sy(u.xy[1]),'11px Inter')});
 if(z>30)wards.forEach(wd=>label(`${wd.no} ${wd.n}`,sx(wd.c[0]),sy(wd.c[1]),'11px Inter'));
 if(showRes&&z>9)for(const hx of hexes)if(hx.res&&(hx.resNamed||z>13))resIcon(hx.res,sx(hx.x)+m*.38,sy(hx.y)+m*.38,Math.max(5,m*.26));
 if(sel){hexPath(sel,1);ctx.strokeStyle='#fff';ctx.lineWidth=2.5;ctx.stroke()}
 ctx.font='italic 13px Inter';ctx.fillStyle='rgba(220,235,225,.6)';ctx.textAlign='center';
 [['Arabian Sea',[74.55,13.45]],['Uttara Kannada',[74.70,14.0]],['Shivamogga',[75.08,13.80]],['Chikkamagaluru',[75.22,13.40]],['Dakshina Kannada',[74.93,13.05]]].forEach(([n,ll])=>{const[x,y]=P(ll);ctx.fillText(n,sx(x),sy(y))});
 if(!(L.lines==='vill'&&z>22))cities.filter((c,i)=>c.cap||z>9||i<7).forEach(banner);
}
__DRAWHELPERS__
// ---- picking & inspector ----
const byIJ=new Map(hexes.map(h=>[h.i+','+h.j,h]));
function pickHex(px,py){const x=(px-view.ox)/view.s,y=(py-view.oy)/view.s;let b=null,m=1e9;const j0=Math.round(y/HH);for(let j=j0-1;j<=j0+1;j++){const off=j%2?HW/2:0,i0=Math.round((x-off)/HW);for(let i=i0-1;i<=i0+1;i++){const hx=byIJ.get(i+','+j);if(!hx)continue;const d=(hx.x-x)**2+(hx.y-y)**2;if(d<m){m=d;b=hx}}}return b}
const WK=[['cl','Cultivators','#b8dd6a'],['al','Farm labourers','#e6d36a'],['hi','Household industry','#f0a052'],['ot','Other work','#7cc3f0']];
function workBar(d){const t=d.cl+d.al+d.hi+d.ot||1;return`<div class="bar">${WK.map(([k,,c])=>`<span style="width:${100*d[k]/t}%;background:${c}"></span>`).join('')}</div><div class="keys">${WK.map(([k,l,c])=>`<span><i style="background:${c}"></i>${l} ${(100*d[k]/t).toFixed(0)}%</span>`).join('')}</div>`}
const gpUnits={};UNITS.forEach(u=>{if(u.gp&&(u.kind==='Village'||u.kind==='Census town'))(gpUnits[u.gp]=gpUnits[u.gp]||[]).push(u)});
function unitHTML(u,h){const rural=u.kind==='Village'||u.kind==='Census town';const g=rural?(h?h.gp:u.gp):null,gl=gpUnits[g]||[];const gp=g&&GPN[g]?`${esc(GPN[g])} <span class="note">(${gl.length} village${gl.length===1?'':'s'}, ${fmt(gl.reduce((a,x)=>a+x.p,0))} people)</span>`:'— (urban local body)';
 return`<h3>${esc(u.n)}</h3><dl>
 <dt>Type</dt><dd>${esc(u.kind)}</dd>
 <dt>Gram panchayat</dt><dd>${gp}</dd>
 ${h?`<dt>Hobli · taluk</dt><dd>${esc(h.hob||'')} · ${esc(h.tk)}</dd><dt>Assembly · Lok Sabha</dt><dd>${esc(h.ac?h.ac.n:'')} · ${esc(h.ac?PCN[h.ac.pc]:'')}</dd>`:''}
 <dt>Population (2011)</dt><dd>${fmt(u.p)}</dd><dt>Households</dt><dd>${fmt(u.hh)}</dd>
 <dt>Area</dt><dd>${u.area.toFixed(2)} km²</dd><dt>Density</dt><dd>${fmt(u.p/Math.max(u.area,.01))} /km²</dd>
 <dt>Sex ratio</dt><dd>${fmt(u.sr)} F per 1,000 M</dd><dt>Literacy (7+)</dt><dd>${u.lit.toFixed(1)}%</dd>
 <dt>SC / ST</dt><dd>${pct(u.sc,u.p).toFixed(1)}% / ${pct(u.st,u.p).toFixed(1)}%</dd>
 <dt>Workers</dt><dd>${fmt(u.tw)} (${pct(u.tw,u.p).toFixed(0)}%)</dd></dl>${workBar(u)}
 <p class="note">Census code ${esc(u.c)} · KGIS polygon: ${esc(u.shp)}</p>`}
function inspect(h){sel=h;const ll=`${h.lat.toFixed(3)}°N, ${h.lon.toFixed(3)}°E`;
 if(!h.inside){selU=null;draw();insp.innerHTML=`<p><b style="color:var(--ink)">${h.ocean?'Arabian Sea':esc(h.foreign)+' district'}</b><br>${ll}${h.res==='fish'?'<br>Fishing grounds off the harbours':''}</p>`;return}
 const u=UNITS[h.u];selU=u;draw();
 insp.innerHTML=unitHTML(u,h)+`<dl style="margin-top:10px;padding-top:8px;border-top:1px solid var(--line)">
 <dt>This hex</dt><dd>${ll}</dd><dt>People in hex</dt><dd>~${fmt(h.p)} in ${AREA.toFixed(1)} km²</dd>
 <dt>Terrain</dt><dd>${TER[h.ter][1]}${h.forest?', forested':''}</dd>
 <dt>Elevation · rain</dt><dd>~${fmt(h.elev)} m · ~${fmt(h.rain)} mm <span class="chip model">model</span></dd>
 ${h.river?`<dt>River</dt><dd>${esc(h.river)}</dd>`:''}${h.prot?`<dt>Protected</dt><dd>${esc(h.prot)}</dd>`:''}
 ${h.res?`<dt>Resource</dt><dd>${RES[h.res][0]}${h.resNamed?' (known site)':' (typical here)'}</dd>`:''}</dl>`}
function showUnit(u){selU=u;sel=null;flyK(u.xy);const h=nearestHex(u.xy[0],u.xy[1],land);insp.innerHTML=unitHTML(u,h);draw();document.querySelector('aside').scrollTo({top:0,behavior:'smooth'})}

// ---- interaction ----
const ptrs=new Map();let moved=0,last=null,pinch=null;const tip=document.getElementById('tip');
cv.addEventListener('pointerdown',e=>{cv.setPointerCapture(e.pointerId);ptrs.set(e.pointerId,[e.offsetX,e.offsetY]);moved=0;last=[e.offsetX,e.offsetY];if(ptrs.size===2){const[a,b]=[...ptrs.values()];pinch={d:Math.hypot(a[0]-b[0],a[1]-b[1]),s:view.s,cx:(a[0]+b[0])/2,cy:(a[1]+b[1])/2}}cv.classList.add('drag')});
cv.addEventListener('pointermove',e=>{
 if(!ptrs.has(e.pointerId)){const h=pickHex(e.offsetX,e.offsetY);if(h&&h.inside){const u=UNITS[h.u];tip.style.display='block';tip.style.left=Math.min(e.offsetX+14,wrap.clientWidth-240)+'px';tip.style.top=(e.offsetY+14)+'px';tip.textContent=`${u.n} · ${fmt(h.dens)}/km² · ${u.lit.toFixed(0)}% literate`}else tip.style.display='none';return}
 ptrs.set(e.pointerId,[e.offsetX,e.offsetY]);
 if(ptrs.size===2&&pinch){const[a,b]=[...ptrs.values()];const d=Math.hypot(a[0]-b[0],a[1]-b[1]);zoomAt(pinch.cx,pinch.cy,pinch.s*d/pinch.d/view.s);moved=99;return}
 const dx=e.offsetX-last[0],dy=e.offsetY-last[1];moved+=Math.abs(dx)+Math.abs(dy);view.ox+=dx;view.oy+=dy;last=[e.offsetX,e.offsetY];draw()});
function up(e){if(ptrs.size===1&&moved<6){const h=pickHex(e.offsetX,e.offsetY);if(h)inspect(h)}ptrs.delete(e.pointerId);if(ptrs.size<2)pinch=null;if(ptrs.size===1)last=[...ptrs.values()][0];cv.classList.remove('drag')}
cv.addEventListener('pointerup',up);cv.addEventListener('pointercancel',e=>{ptrs.delete(e.pointerId);pinch=null});
cv.addEventListener('pointerleave',()=>tip.style.display='none');
function zoomAt(px,py,f){const ns=Math.max(3,Math.min(80,view.s*f));f=ns/view.s;view.ox=px-(px-view.ox)*f;view.oy=py-(py-view.oy)*f;view.s=ns;draw()}
cv.addEventListener('wheel',e=>{e.preventDefault();zoomAt(e.offsetX,e.offsetY,Math.exp(-e.deltaY*.0015))},{passive:false});
document.getElementById('zin').onclick=()=>zoomAt(wrap.clientWidth/2,wrap.clientHeight/2,1.5);
document.getElementById('zout').onclick=()=>zoomAt(wrap.clientWidth/2,wrap.clientHeight/2,1/1.5);
document.getElementById('zfit').onclick=fit;
document.getElementById('res').onclick=e=>{showRes=!showRes;e.currentTarget.setAttribute('aria-pressed',showRes);draw()};
function flyK(k){view.s=Math.max(view.s,18);view.ox=wrap.clientWidth/2-k[0]*view.s;view.oy=wrap.clientHeight/2-k[1]*view.s;draw()}

// ---- panels ----
const lb=document.getElementById('lenses');
lb.innerHTML=Object.entries(LENS).map(([k,l])=>`<button data-l="${k}" aria-pressed="false">${l.n}</button>`).join('');
lb.onclick=e=>{const b=e.target.closest('button');if(b)location.hash=b.dataset.l};
function setLens(){const k=location.hash.slice(1);lens=LENS[k]?k:'terrain';lb.querySelectorAll('button').forEach(b=>b.setAttribute('aria-pressed',b.dataset.l===lens));const L=LENS[lens];document.getElementById('lsum').innerHTML=`<b>${L.n} lens <span class="chip ${L.chip}">${L.chip==='real'?'census / KGIS':'modeled'}</span></b>`;document.getElementById('lbody').innerHTML=L.legend();draw()}
window.addEventListener('hashchange',setLens);
const sum=(L,f)=>L.reduce((a,d)=>a+d[f],0);
const T={};['p','m','f','k','hh','sc','st','tw','cl','al','hi','ot','lit_n'].forEach(f=>T[f]=sum(UNITS,f));
const urban=sum(UNITS.filter(u=>u.kind!=='Village'),'p');
document.getElementById('glance').innerHTML=[['Population',fmt(T.p)],['Households',fmt(T.hh)],['Urban share',`${pct(urban,T.p).toFixed(1)}% (${fmt(urban)})`],['Area (KGIS)','3,571 km²'],['Density',`${fmt(T.p/3571)} /km²`],['Sex ratio',`${fmt(1000*T.f/T.m)} F per 1,000 M`],['Literacy (7+)',`${pct(T.lit_n,T.p-T.k).toFixed(2)}%`],['Scheduled Castes',`${pct(T.sc,T.p).toFixed(2)}%`],['Scheduled Tribes',`${pct(T.st,T.p).toFixed(2)}%`],['Workers',`${fmt(T.tw)} (${pct(T.tw,T.p).toFixed(1)}%)`],['Villages · towns',`${UNITS.filter(u=>u.kind==='Village').length} · 20`],['Gram panchayats',String(new Set(gps.map(g=>g.c)).size)],['Hoblis',String(new Set(hob.map(h=>h.n)).size)],['Coastline','98 km'],['Normal rainfall','4,285 mm/yr']].map(([a,b])=>`<dt>${a}</dt><dd>${b}</dd>`).join('');
const wt=T.cl+T.al+T.hi+T.ot;
document.getElementById('workbar').innerHTML=WK.map(([k,,c])=>`<span style="width:${pct(T[k],wt)}%;background:${c}"></span>`).join('');
document.getElementById('workkeys').innerHTML=WK.map(([k,l,c])=>`<span><i style="background:${c}"></i>${l} ${pct(T[k],wt).toFixed(1)}%</span>`).join('');
document.getElementById('blocks').innerHTML=Object.keys(BN).map(b=>{const L=UNITS.filter(d=>d.b===b);return`<tr><td>${BN[b]}</td><td>${fmt(sum(L,'p'))}</td><td>${fmt(sum(L,'area'))}</td><td>${pct(sum(L,'lit_n'),sum(L,'p')-sum(L,'k')).toFixed(1)}%</td><td>${pct(sum(L,'farm_n'),sum(L,'tw')).toFixed(0)}%</td></tr>`}).join('');
const agg=key=>{const o={};land.forEach(h=>{const k=key(h);if(!k)return;const a=o[k]=o[k]||{p:0,k:0,lit_n:0,n:0};a.p+=h.p;a.k+=h.k;a.lit_n+=h.lit_n;a.n++});return o};
const TA=agg(h=>h.tk);
document.getElementById('taluks').innerHTML=tal.map(t=>{const a=TA[t.n];return`<tr><td><i style="display:inline-block;width:10px;height:10px;border-radius:2px;background:${TCOL[t.n]};margin-right:6px"></i>${esc(t.n)}</td><td>${fmt(a.p)}</td><td>${fmt(t.area)}</td><td>${fmt(a.p/t.area)}</td><td>${pct(a.lit_n,a.p-a.k).toFixed(1)}%</td></tr>`}).join('');
const AA=agg(h=>h.ac&&h.ac.n);
document.getElementById('acs').innerHTML=acs.map(a=>{const s=AA[a.n];return`<tr><td><i style="display:inline-block;width:10px;height:10px;border-radius:2px;background:${ACOL[a.n]};margin-right:6px"></i>${esc(a.n)}</td><td>${esc(PCN[a.pc])}</td><td>${fmt(s.p)}</td><td>${fmt(s.n*AREA)}</td></tr>`}).join('');
const yhtml=y=>'<span class="y">'+['f','p','g','s','c'].filter(k=>y[k]).map(k=>`<span style="background:${YC[k]}">${y[k]}</span>`).join('')+'</span>';
const cl=document.getElementById('cities');
cl.innerHTML=cities.map((c,i)=>`<li><button data-i="${i}"><span>${esc(c.n)}${c.cap?' ★':''}${c.pop?' · '+fmt(c.pop):''}<em>${esc(c.t)}</em></span>${yhtml(c.y)}</button></li>`).join('');
cl.onclick=e=>{const b=e.target.closest('button');if(!b)return;const c=cities[+b.dataset.i];flyK(c.k);inspect(nearestHex(c.k[0],c.k[1],land))};
const q=document.getElementById('q'),so=document.getElementById('sort'),ex=document.getElementById('explorer');
function renderEx(){const s=q.value.trim().toLowerCase(),k=so.value;let L=UNITS.filter(d=>!s||d.n.toLowerCase().includes(s)||d.gpn.toLowerCase().includes(s)||(d.shp||'').toLowerCase().includes(s));
 L.sort(k==='n'?(a,b)=>a.n.localeCompare(b.n):(a,b)=>(b[k]||0)-(a[k]||0));
 document.getElementById('excount').textContent=`${L.length} of ${UNITS.length} places${L.length>60?', showing the first 60':''}. Tap one to fly there.`;
 ex.innerHTML=L.slice(0,60).map(d=>`<li><button data-i="${d.i}"><span>${esc(d.n)}<em>${esc(d.kind)}${d.gpn?' · '+esc(d.gpn)+' GP':''} · ${d.lit.toFixed(1)}% literate · ${d.farm.toFixed(0)}% farm work</em></span><b>${fmt(d.p)}</b></button></li>`).join('')}
q.addEventListener('input',renderEx);so.addEventListener('change',renderEx);
ex.onclick=e=>{const b=e.target.closest('button');if(b)showUnit(UNITS[+b.dataset.i])};
renderEx();
insp.innerHTML='<p>Tap or click a hex to survey it: you’ll get the village under it, its panchayat, hobli, taluk and constituencies, and its full census record. Drag to pan, scroll or pinch to zoom.</p>';
new ResizeObserver(()=>{resize();if(!view.init){view.init=1;fit()}}).observe(wrap);
if(innerWidth<600)document.getElementById('legend').open=false;
setLens();
if(document.fonts)document.fonts.ready.then(draw);
})();
</script>
</body>
</html>
