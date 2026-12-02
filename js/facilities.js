// K-GIS facility points (schools, health, banks, police, bus stops, fish landing centres...): place each on
// its hex and census unit, and work out each land hex's straight-line distance to the nearest of each kind.
import { P } from './util.js';

export const FGROUPS = {
  education: ['#e8c35a', 'Schools & colleges'], health: ['#ff7a7a', 'Health'], money: ['#7fbf5a', 'Banks & ATMs'],
  safety: ['#5fb0d8', 'Police & fire'], heritage: ['#c49cf0', 'Tourist sites'], transport: ['#f2f2f2', 'Bus & rail'],
  coast: ['#5fc4e0', 'Coast'], water: ['#3f8fb0', 'Water'], areas: ['#3f8fb0', 'Lakes']
};
// what each "nearest" distance counts
export const NEAR = {
  health: { n: 'Health centre', what: 'primary or community health centre, or hospital', keys: ['phc', 'chc', 'th', 'dh', 'tertiary', 'medcollege'] },
  hs: { n: 'High school', what: 'school teaching classes 9–10 (secondary)', keys: ['school'], test: f => /second/i.test(f.c || '') && !/^higher secondary only/i.test(f.c || '') },
  bank: { n: 'Bank branch', what: 'bank branch', keys: ['bank'] },
  bus: { n: 'Bus stop', what: 'bus stop (Udupi city bus network or KSRTC)', keys: ['busstop', 'ksrtc'] },
  police: { n: 'Police station', what: 'police station', keys: ['police', 'traffic', 'coastal'] }
};

export function addFacilities(W, K) {
  if (!K || !K.pts) return;
  // nearest district hex: a point on the shore can sit in a hex whose centre is out at sea
  const hexAt = (x, y) => {
    let b = null, m = 1e9; const j0 = Math.round(y / W.HH);
    for (let j = j0 - 3; j <= j0 + 3; j++) { const off = j % 2 ? W.HW / 2 : 0, i0 = Math.round((x - off) / W.HW);
      for (let i = i0 - 3; i <= i0 + 3; i++) { const h = W.byIJ.get(i + ',' + j); if (!h || !h.inside) continue; const d = (h.x - x) ** 2 + (h.y - y) ** 2; if (d < m) { m = d; b = h; } } }
    return b;
  };
  W.fac = []; W.facMeta = K.meta; W.facDate = K.generated;
  for (const [k, arr] of Object.entries(K.pts)) {
    const m = K.meta[k]; if (!m) continue;
    for (const r of arr) {
      const [x, y] = P([r[0], r[1]]), h = hexAt(x, y);
      const f = { k, g: m.group, l: m.label, n: r[2], c: r[4], pin: r[5], e: r[6], x, y, lon: r[0], lat: r[1], h };
      W.fac.push(f);
      if (h) (h.fac = h.fac || []).push(f);
    }
  }
  W.facCount = {}; for (const f of W.fac) W.facCount[f.k] = (W.facCount[f.k] || 0) + 1;
  // nearest of each kind, with a coarse bucket grid so the bus-stop search stays quick
  const land = W.land;
  for (const [key, spec] of Object.entries(NEAR)) {
    const pts = W.fac.filter(f => spec.keys.includes(f.k) && (!spec.test || spec.test(f)));
    if (!pts.length) continue;
    const B = 3, grid = new Map();
    for (const f of pts) { const g = Math.floor(f.x / B) + ',' + Math.floor(f.y / B); (grid.get(g) || grid.set(g, []).get(g)).push(f); }
    for (const h of land) {
      const gx = Math.floor(h.x / B), gy = Math.floor(h.y / B); let best = Infinity, bf = null;
      for (let r = 0; r < 40; r++) {
        for (let i = gx - r; i <= gx + r; i++) for (let j = gy - r; j <= gy + r; j++) {
          if (Math.max(Math.abs(i - gx), Math.abs(j - gy)) !== r) continue;
          for (const f of grid.get(i + ',' + j) || []) { const d = Math.hypot(f.x - h.x, f.y - h.y); if (d < best) { best = d; bf = f; } }
        }
        if (bf && best <= r * B) break;
      }
      (h.near = h.near || {})[key] = [best, bf];
    }
  }
  W.facOn = true;
}
