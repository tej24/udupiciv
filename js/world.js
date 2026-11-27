// Builds the hex world: KGIS geometry + census units → hexes with people, terrain and admin lookups.
import { P, INV, prep, findIn, inAny, ringArea, centroid, minD, lineD, hash, fbm, nearest, pct } from './util.js';

export const R = 0.9, HW = Math.sqrt(3) * R, HH = 1.5 * R, AREA = 2.598 * R * R;
export const T2B = { Kundapura: 'Kundapura', Bainduru: 'Kundapura', Udupi: 'Udupi', Brahmavara: 'Udupi', Kapu: 'Udupi', Karkala: 'Karkal', Hebri: 'Karkal' };
export const BN = { Kundapura: 'Kundapura', Udupi: 'Udupi', Karkal: 'Karkala' };
const F = ['p', 'k', 'lit_n', 'tw', 'farm_n', 'hh', 'm', 'f', 'sc', 'st', 'cl', 'al', 'hi', 'ot'];

export function buildWorld(G, units, cur) {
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

  // curated layers
  W.rivers = Object.fromEntries(Object.entries(cur.rivers).map(([k, v]) => [k, v.map(P)]));
  W.highways = Object.fromEntries(Object.entries(cur.highways).map(([k, v]) => [k, v.map(P)]));
  W.protectedA = cur.protected.map(p => ({ n: p.n, c: P(p.ll), r: p.r }));
  W.cities = cur.cities.map(c => ({ ...c, k: P(c.ll) }));

  // hex grid
  const Wd = P([75.5, 14])[0], H = P([0, 12.96])[1];
  const hexes = [];
  for (let j = 0; j * HH < H; j++) for (let i = 0; i * HW < Wd; i++) {
    const x = i * HW + (j % 2 ? HW / 2 : 0), y = j * HH, [lon, lat] = INV(x, y), h = { x, y, lon, lat, i, j };
    if (inAny(x, y, W.distR)) {
      h.inside = 1;
      const dC = minD(x, y, W.coastP), dE = minD(x, y, W.crestP), t = dC / (dC + dE + .01); h.t = t;
      let e = 10 + 880 * Math.pow(t, 2.3) + (fbm(x, y) - .5) * (30 + 380 * t);
      let rv = null, rd = 9; for (const k in W.rivers) { const d = lineD(x, y, W.rivers[k]); if (d < rd) { rd = d; rv = k; } }
      if (rd < .75) { h.river = rv; e *= .65; }
      h.elev = Math.max(3, Math.round(e));
      h.prot = W.protectedA.find(p => Math.hypot(x - p.c[0], y - p.c[1]) < p.r)?.n || null;
      h.ter = dC < 1.2 ? 'coast' : h.elev < 38 ? 'paddy' : h.elev < 160 ? 'laterite' : h.elev < 520 ? 'hills' : 'ghats';
      h.forest = !!h.prot || (h.ter === 'hills' && fbm(x + 40, y) > .38) || h.ter === 'ghats';
      h.rain = Math.round(3900 + 2600 * Math.pow(t, 1.4) + (fbm(x + 9, y + 3) - .5) * 400);
      h.tk = findIn(W.tal, x, y)?.n || null; h.hob = findIn(W.hob, x, y)?.n || null;
      h.ac = findIn(W.acs, x, y) || null; h.gp = findIn(W.gps, x, y)?.c || null;
      const v = findIn(W.vill, x, y); h.u = v ? v.u : -1;
    } else { const nb = findIn(W.nbr, x, y); if (nb) h.foreign = nb.n; else h.ocean = 1; }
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
  land.forEach(h => { if (h.res || hash(h.i * 1.7, h.j * 2.3) > .06) return; h.res = { coast: 'coconut', paddy: 'paddy', laterite: hash(h.i, h.j) > .5 ? 'cashew' : 'coconut', hills: h.forest ? 'rubber' : 'areca', ghats: null }[h.ter]; });

  W.hexes = hexes; W.land = land;
  W.byIJ = new Map(hexes.map(h => [h.i + ',' + h.j, h]));
  W.F = F;
  // totals and aggregates
  W.T = {}; F.forEach(f => W.T[f] = units.reduce((a, u) => a + u[f], 0));
  W.urban = units.filter(u => u.kind !== 'Village').reduce((a, u) => a + u.p, 0);
  W.agg = key => { const o = {}; land.forEach(h => { const k = key(h); if (!k) return; const a = o[k] = o[k] || { n: 0 }; F.forEach(f => a[f] = (a[f] || 0) + h[f]); a.n++; }); return o; };
  W.TA = W.agg(h => h.tk); W.AA = W.agg(h => h.ac && h.ac.n);
  for (const t of W.tal) t.land = land.filter(h => h.tk === t.n);
  return W;
}
