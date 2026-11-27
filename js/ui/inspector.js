// Inspector panel: a hex, a census unit (village/town), or an area (panchayat, hobli, taluk, constituency).
import { fmt, pct, esc, ringArea, nearest } from '../util.js';
import { TER } from '../lenses.js';
const COVERN = { tree: 'trees', shrub: 'shrub', grass: 'grass', crop: 'crops', built: 'built-up', bare: 'bare', water: 'water', wetland: 'wetland', mangrove: 'mangrove' };
import { RES } from '../render.js';

export const WK = [['cl', 'Cultivators', '#b8dd6a'], ['al', 'Farm labourers', '#e6d36a'], ['hi', 'Household industry', '#f0a052'], ['ot', 'Other work', '#7cc3f0']];
export function workBar(d) {
  const t = d.cl + d.al + d.hi + d.ot || 1;
  return `<div class="bar">${WK.map(([k, , c]) => `<span style="width:${100 * d[k] / t}%;background:${c}"></span>`).join('')}</div><div class="keys">${WK.map(([k, l, c]) => `<span><i style="background:${c}"></i>${l} ${(100 * d[k] / t).toFixed(0)}%</span>`).join('')}</div>`;
}

export function createInspector(el, W, S, R, ctx) {
  const area = list => list.reduce((a, o) => a + o.rings.reduce((b, r) => b + ringArea(r), 0), 0);
  function statsHTML(d, a) {
    const lit = pct(d.lit_n, d.p - d.k);
    return `<dt>Population (2011)</dt><dd>${fmt(d.p)}</dd><dt>Households</dt><dd>${fmt(d.hh)}</dd>
      <dt>Area</dt><dd>${a.toFixed(a < 10 ? 2 : 0)} km²</dd><dt>Density</dt><dd>${fmt(d.p / Math.max(a, .01))} /km²</dd>
      <dt>Sex ratio</dt><dd>${fmt(d.m ? 1000 * d.f / d.m : 0)} F per 1,000 M</dd><dt>Literacy (7+)</dt><dd>${lit.toFixed(1)}%</dd>
      <dt>SC / ST</dt><dd>${pct(d.sc, d.p).toFixed(1)}% / ${pct(d.st, d.p).toFixed(1)}%</dd>
      <dt>Workers</dt><dd>${fmt(d.tw)} (${pct(d.tw, d.p).toFixed(0)}%)</dd>`;
  }
  function unitHTML(u, h) {
    const g = u.rural ? (h ? h.gp : u.gp) : null, gl = W.gpUnits[g] || [];
    const gp = g && W.GPN[g] ? `<button class="lk" data-gp="${esc(g)}">${esc(W.GPN[g])}</button> <span class="note">(${gl.length} village${gl.length === 1 ? '' : 's'}, ${fmt(gl.reduce((a, x) => a + x.p, 0))} people)</span>` : '— (urban local body)';
    return `<h3>${esc(u.n)}</h3><dl>
      <dt>Type</dt><dd>${esc(u.kind)}</dd><dt>Gram panchayat</dt><dd>${gp}</dd>
      ${h ? `<dt>Hobli · taluk</dt><dd>${esc(h.hob || '')} · ${esc(h.tk)}</dd><dt>Assembly · Lok Sabha</dt><dd>${esc(h.ac ? h.ac.n : '')} · ${esc(h.ac ? W.PCN[h.ac.pc] : '')}</dd>` : ''}
      ${statsHTML(u, u.area)}</dl>${workBar(u)}
      <p class="note">Census code ${esc(u.c)} · KGIS polygon: ${esc(u.shp)}</p>`;
  }
  function inspect(h) {
    S.sel = h; S.selArea = null;
    const ll = `${h.lat.toFixed(3)}°N, ${h.lon.toFixed(3)}°E`;
    if (!h.inside) { S.selU = null; R.draw(); el.innerHTML = `<p><b style="color:var(--ink)">${h.ocean ? 'Arabian Sea' : esc(h.foreign) + ' district'}</b><br>${ll}${h.depth != null ? `<br>About ${fmt(h.depth)} m deep (ETOPO1)` : ''}${h.res === 'fish' ? '<br>Fishing grounds off the harbours' : ''}</p>`; ctx.changed(); return; }
    const u = h.unit; S.selU = u; R.draw();
    el.innerHTML = unitHTML(u, h) + `<dl class="sub">
      <dt>This hex</dt><dd>${ll}</dd><dt>People in hex</dt><dd>~${fmt(h.p)} in ${W.AREA.toFixed(1)} km²</dd>
      <dt>Terrain</dt><dd>${TER[h.ter][1]}${h.forest ? ', dense forest' : ''}</dd>
      ${h.real ? `<dt>Elevation</dt><dd>${fmt(h.elev)} m <span class="note">(${fmt(h.elevMin)}–${fmt(h.elevMax)})</span></dd>
      <dt>Rainfall</dt><dd>${fmt(h.rain)} mm/yr${h.rainReal ? '' : ' <span class="chip model">model</span>'}</dd>
      <dt>Land cover</dt><dd>${Object.entries(h.cover).filter(([, v]) => v > 0).sort((a, b) => b[1] - a[1]).slice(0, 3).map(([k, v]) => `${COVERN[k]} ${v}%`).join(', ')}</dd>`
      : `<dt>Elevation · rain</dt><dd>~${fmt(h.elev)} m · ~${fmt(h.rain)} mm <span class="chip model">model</span></dd>`}
      ${h.river ? `<dt>River</dt><dd>${esc(h.river)}</dd>` : ''}${h.prot ? `<dt>Protected</dt><dd>${esc(h.prot)}</dd>` : ''}
      ${h.res ? `<dt>Resource</dt><dd>${RES[h.res][0]}${h.resNamed ? ' (known site)' : ' (typical here)'}</dd>` : ''}</dl>`;
    ctx.changed();
  }
  function showUnit(u, fly = true) {
    S.selU = u; S.sel = null; S.selArea = null;
    if (fly) R.centerOn(u.xy[0], u.xy[1], Math.max(S.view.s, 18));
    el.innerHTML = unitHTML(u, nearest(u.xy[0], u.xy[1], W.land)); R.draw(); ctx.changed(); ctx.reveal();
  }
  /** kind: 'gp' | 'tal' | 'ac' | 'hob'; feature has rings (km) and c2 */
  function showArea(kind, f, fly = true) {
    S.selU = null; S.sel = null; f.kind = kind; S.selArea = f;
    const test = { gp: h => h.gp === f.c, tal: h => h.tk === f.n, ac: h => h.ac && h.ac.n === f.n, hob: h => h.hob === f.n }[kind];
    const hs = W.land.filter(test), d = {}; W.F.forEach(k => d[k] = hs.reduce((a, h) => a + h[k], 0));
    const units = kind === 'gp' ? (W.gpUnits[f.c] || []) : [...new Set(hs.map(h => h.unit))];
    const a = kind === 'tal' ? f.area : area([f]);
    const label = { gp: 'Gram panchayat', tal: 'Taluk (since 2018)', ac: `Assembly constituency · ${W.PCN[f.pc]} Lok Sabha`, hob: 'Hobli' }[kind];
    const top = [...units].sort((x, y) => y.p - x.p).slice(0, 12);
    if (fly) R.centerOn(f.c2[0], f.c2[1], kind === 'gp' ? Math.max(S.view.s, 16) : Math.max(S.view.s, 10));
    el.innerHTML = `<h3>${esc(f.n)}</h3><dl><dt>Type</dt><dd>${esc(label)}</dd>${statsHTML(d, a)}</dl>${workBar(d)}
      <p class="note">${kind === 'gp' ? 'Sum of its 2011 villages.' : 'Re-aggregated from 2011 villages inside the KGIS boundary.'}</p>
      <div class="note" style="margin-top:8px">${kind === 'gp' ? 'Villages' : 'Largest places'} (${units.length})</div>
      <ul class="mini">${top.map(u => `<li><button class="lk" data-u="${u.i}">${esc(u.sn)}</button><span>${fmt(u.p)}</span></li>`).join('')}</ul>`;
    R.draw(); ctx.changed(); ctx.reveal();
  }
  el.addEventListener('click', e => {
    const b = e.target.closest('[data-u],[data-gp]'); if (!b) return;
    if (b.dataset.u) showUnit(W.units[+b.dataset.u]);
    else { const g = W.gpList.find(x => x.c === b.dataset.gp); if (g) showArea('gp', g); }
  });
  return { inspect, showUnit, showArea, clear() { S.sel = S.selU = S.selArea = null; el.innerHTML = '<p>Tap a hex to survey it.</p>'; R.draw(); ctx.changed(); } };
}
