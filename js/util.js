// Geometry, projection, noise and formatting helpers shared by every module.
export const LAT0 = 14.07, LON0 = 74.40;
export const KX = Math.cos(13.45 * Math.PI / 180) * 111.32, KY = 110.57;
/** lon/lat → local km (x east, y south) */
export const P = ([lon, lat]) => [(lon - LON0) * KX, (LAT0 - lat) * KY];
export const INV = (x, y) => [x / KX + LON0, LAT0 - y / KY];

export const fmt = n => Math.round(n).toLocaleString('en-IN');
export const pct = (a, b) => b ? 100 * a / b : 0;
export function compact(n) {
  if (n >= 1e7) return (n / 1e7).toFixed(2) + ' Cr';
  if (n >= 1e5) return (n / 1e5).toFixed(2) + ' L';
  if (n >= 1e3) return (n / 1e3).toFixed(1) + 'k';
  return String(Math.round(n));
}
export function esc(s) { return String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c])); }

export function inPoly(x, y, poly) {
  let c = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const [xi, yi] = poly[i], [xj, yj] = poly[j];
    if ((yi > y) != (yj > y) && x < (xj - xi) * (y - yi) / (yj - yi) + xi) c = !c;
  }
  return c;
}
export const inAny = (x, y, rings) => rings.some(r => inPoly(x, y, r));
export function bbOf(rings) {
  let a = 1e9, b = 1e9, c = -1e9, d = -1e9;
  for (const r of rings) for (const [x, y] of r) { if (x < a) a = x; if (y < b) b = y; if (x > c) c = x; if (y > d) d = y; }
  return [a, b, c, d];
}
export const inBB = (x, y, bb) => x >= bb[0] && x <= bb[2] && y >= bb[1] && y <= bb[3];
/** Project a list of {rings:[[lon,lat]…]} features into km and add a bounding box. */
export const prep = list => list.map(o => { const rings = o.rings.map(r => r.map(P)); return { ...o, rings, bb: bbOf(rings) }; });
export const findIn = (list, x, y) => list.find(o => inBB(x, y, o.bb) && inAny(x, y, o.rings));
export function ringArea(r) { let a = 0; for (let i = 0, j = r.length - 1; i < r.length; j = i++) a += (r[j][0] + r[i][0]) * (r[j][1] - r[i][1]); return Math.abs(a / 2); }
export function centroid(rings) {
  let A = 0, cx = 0, cy = 0;
  for (const r of rings) { const a = ringArea(r); A += a; cx += r.reduce((s, p) => s + p[0], 0) / r.length * a; cy += r.reduce((s, p) => s + p[1], 0) / r.length * a; }
  return [cx / A, cy / A];
}
export function minD(x, y, pts) { let m = 1e18; for (const p of pts) { const d = (p[0] - x) ** 2 + (p[1] - y) ** 2; if (d < m) m = d; } return Math.sqrt(m); }
function segD(px, py, ax, ay, bx, by) {
  const dx = bx - ax, dy = by - ay, l = dx * dx + dy * dy;
  let t = l ? ((px - ax) * dx + (py - ay) * dy) / l : 0;
  t = Math.max(0, Math.min(1, t));
  return Math.hypot(ax + t * dx - px, ay + t * dy - py);
}
export function lineD(x, y, L) { let m = 1e9; for (let i = 1; i < L.length; i++) m = Math.min(m, segD(x, y, L[i - 1][0], L[i - 1][1], L[i][0], L[i][1])); return m; }
export function hash(x, y) { const h = Math.sin(x * 127.1 + y * 311.7) * 43758.5453; return h - Math.floor(h); }
function noise(x, y) {
  const xi = Math.floor(x), yi = Math.floor(y), xf = x - xi, yf = y - yi, s = t => t * t * (3 - 2 * t);
  const a = hash(xi, yi), b = hash(xi + 1, yi), c = hash(xi, yi + 1), d = hash(xi + 1, yi + 1);
  return a + (b - a) * s(xf) + (c - a) * s(yf) + (a - b - c + d) * s(xf) * s(yf);
}
export const fbm = (x, y) => .55 * noise(x / 9, y / 9) + .3 * noise(x / 4, y / 4) + .15 * noise(x / 1.7, y / 1.7);
export function nearest(x, y, pool) { let b = null, m = 1e18; for (const h of pool) { const d = (h.x - x) ** 2 + (h.y - y) ** 2; if (d < m) { m = d; b = h; } } return b; }

// tiny event bus
const subs = {};
export const on = (ev, fn) => (subs[ev] = subs[ev] || []).push(fn);
export const emit = (ev, ...a) => (subs[ev] || []).forEach(f => f(...a));
