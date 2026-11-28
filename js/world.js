// Builds the hex world: KGIS geometry + census units → hexes with people, terrain and admin lookups.
import { P, INV, prep, findIn, inAny, inBB, ringArea, centroid, minD, lineD, hash, fbm, nearest, pct } from './util.js';

export const COVER = ['tree', 'shrub', 'grass', 'crop', 'built', 'bare', 'water', 'wetland', 'mangrove'];

export const R = 0.9, HW = Math.sqrt(3) * R, HH = 1.5 * R, AREA = 2.598 * R * R;
export const T2B = { Kundapura: 'Kundapura', Bainduru: 'Kundapura', Udupi: 'Udupi', Brahmavara: 'Udupi', Kapu: 'Udupi', Karkala: 'Karkal', Hebri: 'Karkal' };
export const BN = { Kundapura: 'Kundapura', Udupi: 'Udupi', Karkal: 'Karkala' };
const F = ['p', 'k', 'lit_n', 'tw', 'farm_n', 'hh', 'm', 'f', 'sc', 'st', 'cl', 'al', 'hi', 'ot'];

export function buildWorld(G, units, cur, L = null, O = null, X = {}) {
  const W = { R, HW, HH, AREA };
  W.distR = G.district.map(r => r.map(P));
  W.tal = prep(G.taluks); W.nbr = prep(G.neighbors); W.gps = prep(G.gps); W.hob = prep(G.hobli);
  W.acs = prep(G.ac); W.wards = prep(G.wards); W.vill = prep(G.vill);
  W.coastP = G.coastPts.map(P); W.crestP = G.crestPts.map(P);
  W.PCN = Object.fromEntries(G.pc.map(p => [p.c, p.n.replace('Chikmaglur', 'Chikmagalur')]));
  W.GPN = Object.fromEntries(G.gps.map(g => [g.c, g.n]));
  for (const t of [...W.tal, ...W.acs, ...W.wards, ...W.hob]) t.c2 = centroid(t.rings);
  const gpByCode = {}; for (const g of W.gps) (gpByCode[g.c] = gpByCode[g.c] || []).push(g);
  W.gpList = Object.entries(gpByCode).map(([c, parts]) => ({ c, n: W.GPN[c], parts, rings: parts.flatMap(p => p.rings), c2: centroid(parts.flatMap(p => p.rings)) }));

  // census units
  W.units = units;
  units.forEach((u, i) => {
    u.i = i; u.lit_n = u.lit / 100 * (u.p - u.k); u.farm_n = u.cl + u.al; u.farm = pct(u.farm_n, u.tw);
    u.sr = u.m ? 1000 * u.f / u.m : 0; u.polys = []; u.gpn = W.GPN[u.gp] || '';
    u.n = u.n.replace(/ \((CT|TMC|TP)\)$/, '');
    u.sn = u.kind === 'City (CMC)' ? 'Udupi city' : u.n.replace(' (Udupi CMC outgrowth)', '');
    u.rural = u.kind === 'Village' || u.kind === 'Census town';
  });
  W.vill.forEach(v => units[v.u].polys.push(v));
  units.forEach(u => { const rings = u.polys.flatMap(v => v.rings); u.ak = rings.reduce((a, r) => a + ringArea(r), 0); u.xy = centroid(rings); u.area = u.a > 0 ? u.a : u.ak; });
  W.gpUnits = {}; units.forEach(u => { if (u.gp && u.rural) (W.gpUnits[u.gp] = W.gpUnits[u.gp] || []).push(u); });
  // Phase 3: Village Directory amenities and land use, religion, mother tongue, 2025 rainfall
  W.vdOn = !!X.vd; W.culture = X.culture || null; W.rain25 = X.rain25 || null;
  const dist = v => v === undefined ? null : (typeof v === 'number' ? (v > 0 ? 0 : null) : v === true ? 0 : v === false ? null : { a: 1, b: 2, c: 3 }[v] ?? null);
  const best = (...vs) => { const d = vs.map(dist).filter(x => x != null); return d.length ? Math.min(...d) : null; };
  units.forEach(u => {
    const v = X.vd && X.vd.villages[u.c]; if (!v) return;
    u.vd = v;
    u.acc = { school: best(v.sec, v.ssec), health: best(v.phc, v.chc, v.hosp), bank: best(v.bank), primary: best(v.prim) };
    const has = x => (typeof x === 'number' && x > 0) || x === true;
    u.svc = [has(v.prim), has(v.sec) || has(v.ssec), has(v.phc) || has(v.phs) || has(v.chc), has(v.bank), has(v.atm), has(v.po) || has(v.spo), has(v.bus), has(v.pds), has(v.anganwadi), has(v.pucca)].filter(Boolean).length;
    u.sownPct = pct(v.sown, v.area_ha); u.irrPct = pct(v.irrigated, v.sown); u.forestPct = pct(v.forest, v.area_ha);
  });

  // rivers, roads, protected areas: OpenStreetMap when available, otherwise the hand-curated layer
  W.cities = cur.cities.map(c => ({ ...c, k: P(c.ll) }));
  W.real = !!L; W.osmOn = !!O;
  if (O) {
    const distR0 = G.district.map(r => r.map(P));
    const pl = list => list.map(o => { const pts = o.pts.map(P), m = pts[Math.floor(pts.length / 2)]; return { ...o, pts, out: !inAny(m[0], m[1], distR0) }; });
    W.osm = {
      rivers: pl(O.rivers), roads: pl(O.roads), rail: pl(O.rail),
      water: prep(O.water), beaches: prep(O.beaches),
      stations: O.stations.map(s => ({ ...s, k2: P(s.ll) })), lighthouses: O.lighthouses.map(s => ({ ...s, k2: P(s.ll) })), harbours: O.harbours.map(s => ({ ...s, k2: P(s.ll) }))
    };
    W.rivers = Object.fromEntries(O.rivers.filter(r => r.k === 'river' && r.n).map((r, i) => [r.n + '#' + i, r.pts.map(P)]));
    const osmProt = prep(O.protected);
    // keep curated rings only for protected areas OpenStreetMap lacks
    const has = n => osmProt.some(p => p.n.toLowerCase().includes(n));
    W.protectedA = cur.protected.filter(p => !has(p.n.split(' ')[0].toLowerCase())).map(p => ({ n: p.n + ' (approximate)', c: P(p.ll), r: p.r }));
    W.protectedP = osmProt;
  } else {
    W.rivers = Object.fromEntries(Object.entries(cur.rivers).map(([k, v]) => [k, v.map(P)]));
    W.highways = Object.fromEntries(Object.entries(cur.highways).map(([k, v]) => [k, v.map(P)]));
    W.protectedA = cur.protected.map(p => ({ n: p.n, c: P(p.ll), r: p.r }));
    W.protectedP = [];
  }
  const LF = L ? Object.fromEntries(L.fields.map((f, i) => [f, i])) : null;
  W.landMeta = L ? { generated: L.generated, summary: L.summary, sources: L.sources } : null;

  // hex grid
  const Wd = P([75.5, 14])[0], H = P([0, 12.96])[1];
  const hexes = [];
  for (let j = 0; j * HH < H; j++) for (let i = 0; i * HW < Wd; i++) {
    const x = i * HW + (j % 2 ? HW / 2 : 0), y = j * HH, [lon, lat] = INV(x, y), h = { x, y, lon, lat, i, j };
    if (inAny(x, y, W.distR)) {
      h.inside = 1;
      const dC = minD(x, y, W.coastP), dE = minD(x, y, W.crestP), t = dC / (dC + dE + .01); h.t = t; h.dC = dC;
      let rv = null, rd = 9; for (const k in W.rivers) { const d = lineD(x, y, W.rivers[k]); if (d < rd) { rd = d; rv = k.split('#')[0]; } }
      if (rd < (O ? .5 : .75)) h.river = rv;
      h.prot = W.protectedP.find(p => inBB(x, y, p.bb) && inAny(x, y, p.rings))?.n || W.protectedA.find(p => Math.hypot(x - p.c[0], y - p.c[1]) < p.r)?.n || null;
      const rec = L && L.hex[i + ',' + j];
      if (rec && rec[LF.elev] != null) {
        // measured: Copernicus DEM elevation, ESA WorldCover shares, CHIRPS rainfall
        h.real = 1; h.elev = rec[LF.elev]; h.elevMin = rec[LF.elev_min]; h.elevMax = rec[LF.elev_max];
        h.cover = {}; for (const k of COVER) h.cover[k] = rec[LF[k]] || 0;
        h.rain = rec[LF.rain] ?? Math.round(3900 + 2600 * Math.pow(t, 1.4));
        h.rainReal = rec[LF.rain] != null;
        const c = h.cover, relief = h.elevMax - h.elevMin;
        h.ter = c.water >= 50 ? 'water' : c.mangrove >= 15 ? 'mangrove' : c.built >= 25 ? 'urban'
          : (h.elev >= 450 || h.elevMax >= 800) ? 'ghats'
          : (h.elev >= 150 || relief >= 180) ? 'hills'
          : (dC < 1.2 && h.elev < 12) ? 'coast'
          : h.elev < 40 ? 'paddy'
          : (c.grass + c.crop + c.bare + c.shrub >= 12) ? 'laterite' : 'woods';
        h.forest = !!h.prot || (c.tree >= 80 && h.elev >= 120);
        if (LF.pop2025 != null) { h.pop25 = rec[LF.pop2025]; h.pop15 = rec[LF.pop2015]; }
        h.dom = COVER.reduce((a, k) => c[k] > c[a] ? k : a, 'tree');
        const open = COVER.filter(k => k !== 'tree').reduce((a, k) => c[k] > c[a] ? k : a, 'grass');
        h.lc = c.tree >= 90 ? 'dense' : c.tree >= 80 ? 'trees' : open;
      } else {
        let e = 10 + 880 * Math.pow(t, 2.3) + (fbm(x, y) - .5) * (30 + 380 * t);
        if (h.river) e *= .65;
        h.elev = Math.max(3, Math.round(e));
        h.ter = dC < 1.2 ? 'coast' : h.elev < 38 ? 'paddy' : h.elev < 160 ? 'laterite' : h.elev < 520 ? 'hills' : 'ghats';
        h.forest = !!h.prot || (h.ter === 'hills' && fbm(x + 40, y) > .38) || h.ter === 'ghats';
        h.rain = Math.round(3900 + 2600 * Math.pow(t, 1.4) + (fbm(x + 9, y + 3) - .5) * 400);
      }
      h.tk = findIn(W.tal, x, y)?.n || null; h.hob = findIn(W.hob, x, y)?.n || null;
      h.ac = findIn(W.acs, x, y) || null; h.gp = findIn(W.gps, x, y)?.c || null;
      const v = findIn(W.vill, x, y); h.u = v ? v.u : -1;
    } else { const nb = findIn(W.nbr, x, y); if (nb) h.foreign = nb.n; else { h.ocean = 1; const d = L && L.depth[i + ',' + j]; if (d != null && d < 0) h.depth = -d; } }
    hexes.push(h);
  }
  const land = hexes.filter(h => h.inside), assigned = land.filter(h => h.u >= 0);
  land.forEach(h => {
    if (h.u < 0) { h.u = nearest(h.x, h.y, assigned).u; h.gap = 1; }
    for (const k of ['tk', 'hob', 'ac', 'gp']) if (!h[k]) { const n = nearest(h.x, h.y, land.filter(o => o[k])); if (n) h[k] = n[k]; }
  });
  // share each unit's count evenly across its hexes; units smaller than a hex go to the hex at their centre
  const cnt = new Map(); land.forEach(h => cnt.set(h.u, (cnt.get(h.u) || 0) + 1));
  land.forEach(h => h.sh = [[h.u, 1 / cnt.get(h.u)]]);
  units.forEach(u => { if (!cnt.get(u.i)) { nearest(u.xy[0], u.xy[1], land).sh.push([u.i, 1]); u.tiny = 1; } });
  land.forEach(h => {
    F.forEach(f => h[f] = 0);
    for (const [u, s] of h.sh) F.forEach(f => h[f] += units[u][f] * s);
    h.dens = h.p / AREA; h.litr = pct(h.lit_n, h.p - h.k); h.farm = pct(h.farm_n, h.tw);
    h.unit = units[h.u];
  });

  // resources: named real sites + what the terrain typically holds
  const oceanH = hexes.filter(h => h.ocean);
  cur.resources.forEach(([r, ll]) => { const [x, y] = P(ll); const h = nearest(x, y, r === 'fish' ? oceanH : land); if (h) { h.res = r; h.resNamed = 1; } });
  land.forEach(h => { if (h.res || hash(h.i * 1.7, h.j * 2.3) > .06) return; h.res = { coast: 'coconut', paddy: 'paddy', laterite: hash(h.i, h.j) > .5 ? 'cashew' : 'coconut', woods: hash(h.i, h.j) > .5 ? 'areca' : 'cashew', hills: h.forest ? 'rubber' : 'areca', ghats: null, water: null, mangrove: null, urban: null }[h.ter]; });

  W.hexes = hexes; W.land = land;
  W.byIJ = new Map(hexes.map(h => [h.i + ',' + h.j, h]));
  W.F = F;
  // totals and aggregates
  W.T = {}; F.forEach(f => W.T[f] = units.reduce((a, u) => a + u[f], 0));
  W.urban = units.filter(u => u.kind !== 'Village').reduce((a, u) => a + u.p, 0);
  W.agg = key => { const o = {}; land.forEach(h => { const k = key(h); if (!k) return; const a = o[k] = o[k] || { n: 0 }; F.forEach(f => a[f] = (a[f] || 0) + h[f]); a.n++; }); return o; };
  W.TA = W.agg(h => h.tk); W.AA = W.agg(h => h.ac && h.ac.n);
  // Calibrate satellite rainfall to the official gauge normals: CHIRPS gives the pattern inside each
  // taluk, and each taluk is scaled so its mean equals its KSNDMC normal.
  W.rainCal = false;
  if (W.rain25 && land.some(h => h.rainReal)) {
    for (const t of W.tal) {
      const hs = land.filter(h => h.tk === t.n && h.rainReal), n = W.rain25.taluks[t.n];
      if (!hs.length || !n) continue;
      const m = hs.reduce((a, h) => a + h.rain, 0) / hs.length; t.chirps = m; t.rainScale = n.normal / m;
      hs.forEach(h => { h.rainSat = h.rain; h.rain = Math.round(h.rain * t.rainScale); });
    }
    W.rainCal = true;
  }
  W.popNow = land.some(h => h.pop25 != null);
  if (W.popNow) {
    // Raw WorldPop reads 1.7–3× the 2011 census in Udupi's taluks, so anchor each taluk to its census count:
    // the 2015 map is scaled to the 2011 taluk total and 2025 gets the same factor, keeping WorldPop's pattern and growth.
    const raw = {}; land.forEach(h => { const t = raw[h.tk] = raw[h.tk] || { p15: 0, p11: 0 }; t.p15 += h.pop15 || 0; t.p11 += h.p; });
    land.forEach(h => { const t = raw[h.tk], f = t && t.p15 ? t.p11 / t.p15 : 1; h.wp25 = h.pop25; h.wp15 = h.pop15;
      if (h.pop25 != null) h.pop25 *= f; if (h.pop15 != null) h.pop15 *= f; });
    W.TP = {}; land.forEach(h => { const t = W.TP[h.tk] = W.TP[h.tk] || { p25: 0, p15: 0, p11: 0, wp25: 0 }; t.p25 += h.pop25 || 0; t.p15 += h.pop15 || 0; t.p11 += h.p; t.wp25 += h.wp25 || 0; });
    W.T.wp25 = land.reduce((a, h) => a + (h.wp25 || 0), 0);
    W.T.p25 = land.reduce((a, h) => a + (h.pop25 || 0), 0); W.T.p15 = land.reduce((a, h) => a + (h.pop15 || 0), 0);
  }
  for (const t of W.tal) t.land = land.filter(h => h.tk === t.n);
  return W;
}
