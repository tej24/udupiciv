// Canvas renderer: hexes, overlays, banners, resources. Owns the view transform.
import { P, hash, minD, compact } from './util.js';
import { TER } from './lenses.js';
import { FGROUPS } from './facilities.js';

export const RES = { fish: ['Fish', '#5fc4e0'], cashew: ['Cashew', '#e0b070'], coconut: ['Coconut', '#8fd070'], areca: ['Arecanut', '#c8d060'], rubber: ['Rubber', '#a0a0a0'], paddy: ['Paddy', '#e6d36a'], granite: ['Granite', '#c9c3d6'], jasmine: ['Jasmine', '#ffffff'], power: ['Power', '#ffd23f'], tiles: ['Clay tiles', '#d9653b'] };
export const YC = { f: '#b8dd6a', p: '#f0a052', g: '#e8c35a', s: '#7cc3f0', c: '#c49cf0' };
export const LAYERS = [
  ['rivers', 'Rivers & streams', 1], ['water', 'Lakes & estuaries', 1], ['roads', 'Roads', 1], ['rail', 'Konkan Railway & stations', 1], ['protected', 'Protected areas', 1],
  ['cities', 'City banners', 1], ['resources', 'Resources', 1], ['facilities', 'Schools, health, banks, police (K-GIS)', 1], ['busstops', 'Bus stops (K-GIS)', 0],
  ['villages', 'Village borders (zoomed in)', 1], ['taluks', 'Taluk borders', 1], ['wards', 'Udupi city wards (street zoom)', 1], ['grid', 'Hex outlines', 1]
];
const ROADS = { trunk: [5, '#f5e2b0', 6], motorway: [5, '#f5e2b0', 6], primary: [3.5, '#efe0c0', 7], secondary: [2.5, '#e6dccb', 10], tertiary: [1.5, '#d9d2c5', 16] };

export function createRenderer(cv, wrap, W, S, LENS) {
  const ctx = cv.getContext('2d');
  let dpr = 1, raf = 0;
  const v = S.view;
  const R = W.R, corners = [...Array(6)].map((_, k) => { const a = Math.PI / 180 * (60 * k - 30); return [Math.cos(a) * R, Math.sin(a) * R]; });
  const sx = x => x * v.s + v.ox, sy = y => y * v.s + v.oy;
  const nearCoast = new Set(W.hexes.filter(h => h.ocean && minD(h.x, h.y, W.coastP) < 2.5));

  function hexPath(h, k = 1) { ctx.beginPath(); corners.forEach(([cx, cy], n) => { const X = sx(h.x + cx * k), Y = sy(h.y + cy * k); n ? ctx.lineTo(X, Y) : ctx.moveTo(X, Y); }); ctx.closePath(); }
  const ring = L => { L.forEach(([x, y], k) => k ? ctx.lineTo(sx(x), sy(y)) : ctx.moveTo(sx(x), sy(y))); ctx.closePath(); };
  const strokeSet = (list, style, w) => { ctx.strokeStyle = style; ctx.lineWidth = w; ctx.beginPath(); list.forEach(o => o.rings.forEach(ring)); ctx.stroke(); };
  const polyline = L => { ctx.beginPath(); L.forEach(([x, y], k) => k ? ctx.lineTo(sx(x), sy(y)) : ctx.moveTo(sx(x), sy(y))); };
  function label(t, x, y, f) { ctx.font = f; ctx.textAlign = 'center'; ctx.lineWidth = 3; ctx.strokeStyle = 'rgba(0,0,0,.65)'; ctx.strokeText(t, x, y); ctx.fillStyle = '#fff'; ctx.fillText(t, x, y); }

  function render() {
    raf = 0;
    const w = cv.width / dpr, h = cv.height / dpr, L = LENS[S.lens], z = v.s, m = R * z, Ly = S.layers;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0); ctx.fillStyle = '#0a3a44'; ctx.fillRect(0, 0, w, h);
    for (const hx of W.hexes) {
      const X = sx(hx.x), Y = sy(hx.y); if (X < -m || Y < -m || X > w + m || Y > h + m) continue;
      hexPath(hx, .985);
      if (hx.ocean) { ctx.fillStyle = hx.depth != null ? (hx.depth < 8 ? '#1b7480' : hx.depth < 20 ? '#16656f' : hx.depth < 40 ? '#115662' : '#0c4753') : nearCoast.has(hx) ? '#14606a' : '#0f4f5a'; ctx.fill(); if (z > 14 && hash(hx.i, hx.j) > .55) { ctx.strokeStyle = 'rgba(180,230,235,.22)'; ctx.lineWidth = 1; ctx.beginPath(); ctx.arc(X - m * .2, Y, m * .25, Math.PI * 1.1, Math.PI * 1.9); ctx.stroke(); } continue; }
      if (hx.foreign) { ctx.fillStyle = '#1d2f2a'; ctx.fill(); continue; }
      ctx.fillStyle = L.col(hx); ctx.fill();
      if (S.lens === 'terrain') { if (hx.forest) { ctx.fillStyle = 'rgba(15,50,25,.38)'; ctx.fill(); if (z > 11) tree(X, Y, m); } if (hx.ter === 'ghats' && z > 9) mount(X, Y, m); }
      if (Ly.grid && z > 7) { ctx.strokeStyle = 'rgba(0,0,0,.16)'; ctx.lineWidth = 1; ctx.stroke(); }
    }
    W.nbr.forEach(n => strokeSet([n], 'rgba(200,220,200,.25)', 1));
    const landLens = ['terrain', 'cover', 'trees', 'relief'].includes(S.lens);
    if (Ly.protected && landLens) {
      ctx.setLineDash([5, 4]); ctx.strokeStyle = '#5fd0c0'; ctx.lineWidth = 1.5;
      W.protectedA.forEach(p => { ctx.beginPath(); ctx.arc(sx(p.c[0]), sy(p.c[1]), p.r * z, 0, 7); ctx.stroke(); });
      if (W.protectedP.length) { ctx.beginPath(); W.protectedP.forEach(p => p.rings.forEach(ring)); ctx.stroke(); }
      ctx.setLineDash([]);
    }
    ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    const O = W.osm;
    if (O && Ly.water && z > 8) { ctx.fillStyle = 'rgba(70,150,185,.85)'; ctx.beginPath(); O.water.forEach(o => o.rings.forEach(ring)); ctx.fill(); }
    if (O && Ly.rivers) {
      for (const rv of O.rivers) {
        const big = rv.k === 'river' && rv.n, w = big ? Math.min(7, Math.max(1.4, z * .28)) : rv.k === 'river' ? Math.min(3, z * .12) : rv.k === 'canal' ? 1.2 : Math.min(1.6, z * .06);
        if (!big && z < (rv.k === 'stream' ? 14 : 10)) continue;
        polyline(rv.pts); ctx.globalAlpha = rv.out ? .35 : 1; if (big) { ctx.strokeStyle = 'rgba(8,40,60,.45)'; ctx.lineWidth = w + 2; ctx.stroke(); }
        ctx.strokeStyle = big ? '#58b8e0' : 'rgba(110,190,225,.8)'; ctx.lineWidth = w; ctx.stroke(); ctx.globalAlpha = 1;
      }
    } else if (!O && Ly.rivers) for (const k in W.rivers) { polyline(W.rivers[k]); ctx.strokeStyle = 'rgba(8,40,60,.5)'; ctx.lineWidth = Math.min(9, Math.max(2, z * .42)); ctx.stroke(); ctx.strokeStyle = '#58b8e0'; ctx.lineWidth = Math.min(6, Math.max(1.2, z * .26)); ctx.stroke(); }
    if (O && Ly.roads) {
      for (const cls of ['tertiary', 'secondary', 'primary', 'trunk', 'motorway']) {
        const [w0, col, zmin] = ROADS[cls]; if (z < zmin) continue;
        const w = Math.min(w0, Math.max(1, z * w0 / 28));
        for (const out of [true, false]) { const list = O.roads.filter(r => r.k === cls && r.out === out); ctx.globalAlpha = out ? .35 : 1;
        if (cls === 'trunk' || cls === 'primary') { ctx.strokeStyle = 'rgba(40,30,20,.55)'; ctx.lineWidth = w + 2; ctx.beginPath(); list.forEach(r => r.pts.forEach(([x, y], k) => k ? ctx.lineTo(sx(x), sy(y)) : ctx.moveTo(sx(x), sy(y)))); ctx.stroke(); }
        ctx.strokeStyle = col; ctx.lineWidth = w; ctx.beginPath(); list.forEach(r => r.pts.forEach(([x, y], k) => k ? ctx.lineTo(sx(x), sy(y)) : ctx.moveTo(sx(x), sy(y)))); ctx.stroke();
        } ctx.globalAlpha = 1;
      }
    } else if (!O && Ly.roads && z > 5) for (const k in W.highways) { polyline(W.highways[k]); ctx.strokeStyle = 'rgba(255,240,210,.55)'; ctx.lineWidth = Math.min(3, Math.max(1, z * .12)); ctx.setLineDash([Math.min(14, z * .7), Math.min(10, z * .5)]); ctx.stroke(); ctx.setLineDash([]); }
    if (O && Ly.rail && z > 5) {
      ctx.beginPath(); O.rail.forEach(r => r.pts.forEach(([x, y], k) => k ? ctx.lineTo(sx(x), sy(y)) : ctx.moveTo(sx(x), sy(y))));
      ctx.strokeStyle = '#1d1d22'; ctx.lineWidth = 3.5; ctx.stroke(); ctx.strokeStyle = '#f2f2f2'; ctx.lineWidth = 1.5; ctx.setLineDash([6, 6]); ctx.stroke(); ctx.setLineDash([]);
      if (z > 10) for (const st of O.stations) { const X = sx(st.k2[0]), Y = sy(st.k2[1]); ctx.fillStyle = '#f2f2f2'; ctx.strokeStyle = '#1d1d22'; ctx.lineWidth = 2; ctx.fillRect(X - 4, Y - 4, 8, 8); ctx.strokeRect(X - 4, Y - 4, 8, 8); if (z > 15 && st.n) label(st.n + ' stn', X, Y - 9, '11px Inter'); }
    }
    if (O && z > 12) for (const lh of O.lighthouses) { const X = sx(lh.k2[0]), Y = sy(lh.k2[1]); ctx.fillStyle = '#ffd23f'; ctx.beginPath(); ctx.moveTo(X, Y - 9); ctx.lineTo(X - 4, Y + 5); ctx.lineTo(X + 4, Y + 5); ctx.closePath(); ctx.fill(); ctx.strokeStyle = '#1d1d22'; ctx.lineWidth = 1.5; ctx.stroke(); }
    if (Ly.villages && (L.lines === 'vill' ? z > 11 : z > 16)) strokeSet(W.vill, 'rgba(255,255,255,.28)', .8);
    if (L.lines === 'gp') strokeSet(W.gps, 'rgba(255,255,255,.55)', z > 11 ? 1.1 : .7);
    if (L.lines === 'ac') strokeSet(W.acs, 'rgba(255,255,255,.9)', 1.6);
    if (Ly.taluks || L.lines === 'tal') strokeSet(W.tal, L.lines === 'tal' ? 'rgba(255,255,255,.85)' : 'rgba(243,227,176,.3)', L.lines === 'tal' ? 1.6 : 1);
    if (Ly.wards && z > 30) strokeSet(W.wards, 'rgba(255,240,200,.6)', 1);
    ctx.beginPath(); W.distR.forEach(ring); ctx.strokeStyle = '#f3e3b0'; ctx.lineWidth = 2; ctx.stroke();
    if (S.selU) strokeSet(S.selU.polys, '#ffd23f', 2.5);
    if (S.selArea) strokeSet([S.selArea], '#ffd23f', 2.5);
    if (L.lines === 'tal' && z > 5) W.tal.forEach(t => label(t.n, sx(t.c2[0]), sy(t.c2[1]), '15px Marcellus'));
    if (L.lines === 'ac' && z > 5) W.acs.forEach(a => label(a.n, sx(a.c2[0]), sy(a.c2[1]), '15px Marcellus'));
    if (L.lines === 'gp' && z > 16) W.gpList.forEach(g => label(g.n, sx(g.c2[0]), sy(g.c2[1]), '11px Inter'));
    const villLabels = Ly.villages && L.lines === 'vill' && z > 22;
    if (villLabels) W.units.forEach(u => { if (z > 30 && (u.kind === 'City (CMC)' || u.kind === 'CMC outgrowth')) return; if (!u.tiny || z > 34) label(u.sn, sx(u.xy[0]), sy(u.xy[1]), '11px Inter'); });
    if (Ly.wards && z > 30) W.wards.forEach(wd => label(`${wd.no} ${wd.n}`, sx(wd.c2[0]), sy(wd.c2[1]), '11px Inter'));
    if (Ly.resources && z > 9) for (const hx of W.hexes) if (hx.res && (hx.resNamed || z > 13)) resIcon(hx.res, sx(hx.x) + m * .38, sy(hx.y) + m * .38, Math.max(5, m * .26));
    if (W.facOn && (Ly.facilities || Ly.busstops) && z > 10) {
      const show = f => f.g === 'transport' ? Ly.busstops && (f.k !== 'busstop' || z > 16) : Ly.facilities && f.g !== 'areas' && f.g !== 'water' && (z > 16 || !['anganwadi', 'subc', 'atm', 'school'].includes(f.k));
      const r = Math.max(2, Math.min(5, z / 6));
      for (const f of W.fac) { if (!show(f)) continue; const X = sx(f.x), Y = sy(f.y); if (X < -10 || Y < -10 || X > cv.width || Y > cv.height) continue;
        ctx.beginPath(); ctx.arc(X, Y, f.k === 'busstop' ? r * .6 : r, 0, 7); ctx.fillStyle = FGROUPS[f.g][0]; ctx.fill(); ctx.strokeStyle = 'rgba(10,20,20,.9)'; ctx.lineWidth = 1; ctx.stroke(); }
      if (z > 40 && Ly.facilities) {
        const boxes = [], big = ['dh', 'th', 'chc', 'phc', 'tertiary', 'medcollege', 'police', 'fire', 'coastal', 'fishland', 'tourist', 'monument2', 'heritage2', 'engineering', 'degree', 'degree_govt', 'polytechnic'];
        ctx.font = '10px Inter';
        for (const pass of [0, 1]) for (const f of W.fac) {
          if (pass === 0 ? !big.includes(f.k) : big.includes(f.k) || z < 60 || !['school', 'bank', 'subc'].includes(f.k)) continue;
          const X = sx(f.x), Y = sy(f.y) - 8; if (X < 0 || Y < 0 || X > wrap.clientWidth || Y > wrap.clientHeight) continue;
          const t = f.n.replace(/^(Primary Health Center|SubCenter|Community Health Center|Tourism Sites), /, '').replace(/, Udupi$/, ''), w = ctx.measureText(t).width / 2 + 3;
          if (boxes.some(([x0, y0, x1, y1]) => X - w < x1 && X + w > x0 && Y - 9 < y1 && Y + 3 > y0)) continue;
          boxes.push([X - w, Y - 9, X + w, Y + 3]); label(t, X, Y, '10px Inter');
        }
      }
    }
    if (S.sel) { hexPath(S.sel, 1); ctx.strokeStyle = '#fff'; ctx.lineWidth = 2.5; ctx.stroke(); }
    ctx.font = 'italic 13px Inter'; ctx.fillStyle = 'rgba(220,235,225,.6)'; ctx.textAlign = 'center';
    [['Arabian Sea', [74.55, 13.45]], ['Uttara Kannada', [74.70, 14.0]], ['Shivamogga', [75.08, 13.80]], ['Chikkamagaluru', [75.22, 13.40]], ['Dakshina Kannada', [74.93, 13.05]]].forEach(([n, ll]) => { const [x, y] = P(ll); ctx.fillText(n, sx(x), sy(y)); });
    W.cities.forEach(c => c.box = null);
    if (Ly.cities && !villLabels) W.cities.filter((c, i) => c.cap || z > 9 || i < 7).forEach(banner);
    S.onRender && S.onRender();
  }
  function tree(X, Y, m) { ctx.fillStyle = 'rgba(20,70,30,.85)'; for (const [dx, dy] of [[-.3, .1], [.2, -.15], [.05, .35]]) { ctx.beginPath(); ctx.moveTo(X + dx * m, Y + dy * m - m * .28); ctx.lineTo(X + dx * m - m * .16, Y + dy * m + m * .1); ctx.lineTo(X + dx * m + m * .16, Y + dy * m + m * .1); ctx.fill(); } }
  function mount(X, Y, m) { ctx.fillStyle = '#8b8574'; ctx.beginPath(); ctx.moveTo(X - m * .5, Y + m * .3); ctx.lineTo(X - m * .1, Y - m * .4); ctx.lineTo(X + m * .3, Y + m * .3); ctx.fill(); ctx.fillStyle = '#e9e4d4'; ctx.beginPath(); ctx.moveTo(X - m * .1, Y - m * .4); ctx.lineTo(X - m * .22, Y - m * .18); ctx.lineTo(X + m * .02, Y - m * .2); ctx.fill(); }
  function resIcon(r, X, Y, s) {
    const c = RES[r][1]; ctx.beginPath(); ctx.arc(X, Y, s, 0, 7); ctx.fillStyle = 'rgba(10,25,25,.85)'; ctx.fill(); ctx.strokeStyle = c; ctx.lineWidth = 1.5; ctx.stroke(); ctx.fillStyle = c; ctx.strokeStyle = c; const q = s * .55; ctx.beginPath();
    switch (r) {
      case 'fish': ctx.ellipse(X - q * .15, Y, q * .7, q * .38, 0, 0, 7); ctx.moveTo(X + q * .5, Y); ctx.lineTo(X + q, Y - q * .4); ctx.lineTo(X + q, Y + q * .4); ctx.fill(); break;
      case 'cashew': ctx.arc(X, Y, q * .7, Math.PI * .2, Math.PI * 1.5); ctx.lineWidth = q * .5; ctx.stroke(); break;
      case 'coconut': case 'areca': for (let a = 0; a < 5; a++) { const t = Math.PI * (1.05 + a * .22); ctx.moveTo(X, Y - q * .2); ctx.lineTo(X + Math.cos(t) * q, Y - q * .2 + Math.sin(t) * q * .8); } ctx.moveTo(X, Y - q * .2); ctx.lineTo(X + q * .1, Y + q); ctx.lineWidth = 1.4; ctx.stroke(); break;
      case 'rubber': ctx.ellipse(X, Y, q * .45, q * .8, .5, 0, 7); ctx.fill(); break;
      case 'paddy': for (let a = -1; a <= 1; a++) { ctx.moveTo(X + a * q * .4, Y + q * .8); ctx.quadraticCurveTo(X + a * q * .4, Y - q * .3, X + a * q * .8, Y - q * .7); } ctx.lineWidth = 1.4; ctx.stroke(); break;
      case 'granite': ctx.moveTo(X, Y - q); ctx.lineTo(X + q * .8, Y); ctx.lineTo(X, Y + q); ctx.lineTo(X - q * .8, Y); ctx.fill(); break;
      case 'jasmine': for (let a = 0; a < 5; a++) { const t = a * Math.PI * .4; ctx.moveTo(X, Y); ctx.arc(X + Math.cos(t) * q * .5, Y + Math.sin(t) * q * .5, q * .32, 0, 7); } ctx.fill(); break;
      case 'power': ctx.moveTo(X + q * .2, Y - q); ctx.lineTo(X - q * .5, Y + q * .1); ctx.lineTo(X, Y + q * .1); ctx.lineTo(X - q * .2, Y + q); ctx.lineTo(X + q * .5, Y - q * .1); ctx.lineTo(X, Y - q * .1); ctx.fill(); break;
      case 'tiles': ctx.rect(X - q * .7, Y - q * .4, q * 1.4, q * .8); ctx.fill(); break;
    }
  }
  function rr(x, y, w, h, r) { ctx.beginPath(); ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r); ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath(); }
  function star(X, Y, r) { ctx.beginPath(); for (let k = 0; k < 10; k++) { const a = -Math.PI / 2 + k * Math.PI / 5, q = k % 2 ? r * .45 : r; ctx.lineTo(X + Math.cos(a) * q, Y + Math.sin(a) * q); } ctx.fill(); }
  function banner(c) {
    const X = sx(c.k[0]), Y = sy(c.k[1]), big = c.cap || (c.pop || 0) > 20000;
    ctx.beginPath(); ctx.arc(X, Y, c.cap ? 6 : 4, 0, 7); ctx.fillStyle = c.wonder ? '#5fd0c0' : '#fff'; ctx.fill(); ctx.strokeStyle = '#0a1a1a'; ctx.lineWidth = 2; ctx.stroke();
    if (c.cap) { ctx.fillStyle = '#e8c35a'; star(X, Y - 14, 6); }
    ctx.font = `${big ? 15 : 13}px Marcellus`; const label = c.n + (c.pop ? '  ' + compact(c.pop) : '');
    const tw = ctx.measureText(label).width, pad = 7, bw = tw + pad * 2, bh = big ? 22 : 19;
    const bx = c.lab === 'l' ? X - 9 - bw : c.lab === 'b' ? X - bw / 2 : X + 9, by = c.lab === 'b' ? Y + (c.cap ? 10 : 8) : Y - bh / 2;
    c.box = [bx, by, bw, bh];
    ctx.fillStyle = c.wonder ? 'rgba(20,70,70,.92)' : 'rgba(10,28,30,.9)'; rr(bx, by, bw, bh, 5); ctx.fill(); ctx.strokeStyle = c.cap ? '#e8c35a' : 'rgba(217,101,59,.9)'; ctx.lineWidth = 1.3; ctx.stroke();
    ctx.fillStyle = '#f4efe2'; ctx.textAlign = 'left'; ctx.textBaseline = 'middle'; ctx.fillText(label, bx + pad, by + bh / 2 + 1);
    if (v.s > 11) { let x = bx; const yy = by + bh + 3; ctx.font = '600 11px Inter'; for (const k of ['f', 'p', 'g', 's', 'c']) if (c.y[k]) { const t = String(c.y[k]); const ww = ctx.measureText(t).width + 12; ctx.fillStyle = YC[k]; rr(x, yy, ww, 15, 3); ctx.fill(); ctx.fillStyle = '#10201c'; ctx.fillText(t, x + 6, yy + 8); x += ww + 3; } }
    ctx.textBaseline = 'alphabetic';
  }

  const api = {
    draw() { if (!raf) raf = requestAnimationFrame(render); },
    resize() { dpr = window.devicePixelRatio || 1; cv.width = wrap.clientWidth * dpr; cv.height = wrap.clientHeight * dpr; api.draw(); },
    fit() {
      const w = wrap.clientWidth, h = wrap.clientHeight, xs = W.distR[0].map(p => p[0]), ys = W.distR[0].map(p => p[1]);
      const x0 = Math.min(...xs) - 6, x1 = Math.max(...xs) + 3, y0 = Math.min(...ys) - 2, y1 = Math.max(...ys) + 2;
      v.s = Math.min(w / (x1 - x0), h / (y1 - y0)); v.ox = w / 2 - (x0 + x1) / 2 * v.s; v.oy = h / 2 - (y0 + y1) / 2 * v.s; api.draw();
    },
    zoomAt(px, py, f) { const ns = Math.max(3, Math.min(80, v.s * f)); f = ns / v.s; v.ox = px - (px - v.ox) * f; v.oy = py - (py - v.oy) * f; v.s = ns; api.draw(); },
    centerOn(x, y, s) { if (s) v.s = s; v.ox = wrap.clientWidth / 2 - x * v.s; v.oy = wrap.clientHeight / 2 - y * v.s; api.draw(); },
    scale() { return v.s; },
    pickAt([x, y]) { let b = null, m = 1e18; for (const h of W.hexes) { const d = (h.x - x) ** 2 + (h.y - y) ** 2; if (d < m) { m = d; b = h; } } return b; },
    center() { return [(wrap.clientWidth / 2 - v.ox) / v.s, (wrap.clientHeight / 2 - v.oy) / v.s]; },
    toWorld(px, py) { return [(px - v.ox) / v.s, (py - v.oy) / v.s]; },
    pickHex(px, py) {
      const [x, y] = api.toWorld(px, py); let b = null, m = 1e9; const j0 = Math.round(y / W.HH);
      for (let j = j0 - 1; j <= j0 + 1; j++) { const off = j % 2 ? W.HW / 2 : 0, i0 = Math.round((x - off) / W.HW); for (let i = i0 - 1; i <= i0 + 1; i++) { const hx = W.byIJ.get(i + ',' + j); if (!hx) continue; const d = (hx.x - x) ** 2 + (hx.y - y) ** 2; if (d < m) { m = d; b = hx; } } }
      return b;
    },
    pickBanner(px, py) { if (!S.layers.cities) return null; return W.cities.find(c => c.box && px >= c.box[0] && px <= c.box[0] + c.box[2] && py >= c.box[1] && py <= c.box[1] + c.box[3]) || null; }
  };
  return api;
}
