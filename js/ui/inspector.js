// Inspector panel: a hex, a census unit (village/town), or an area (panchayat, hobli, taluk, constituency).
import { fmt, pct, esc, ringArea, nearest } from '../util.js';
import { TER, ACC, topTongue, BLOCKN } from '../lenses.js';
const COVERN = { tree: 'trees', shrub: 'shrub', grass: 'grass', crop: 'crops', built: 'built-up', bare: 'bare', water: 'water', wetland: 'wetland', mangrove: 'mangrove' };
import { RES } from '../render.js';
import { NEAR, FGROUPS } from '../facilities.js';

export const WK = [['cl', 'Cultivators', '#b8dd6a'], ['al', 'Farm labourers', '#e6d36a'], ['hi', 'Household industry', '#f0a052'], ['ot', 'Other work', '#7cc3f0']];
export function workBar(d) {
  const t = d.cl + d.al + d.hi + d.ot || 1;
  return `<div class="bar">${WK.map(([k, , c]) => `<span style="width:${100 * d[k] / t}%;background:${c}"></span>`).join('')}</div><div class="keys">${WK.map(([k, l, c]) => `<span><i style="background:${c}"></i>${l} ${(100 * d[k] / t).toFixed(0)}%</span>`).join('')}</div>`;
}

const SVC = [['prim', 'Primary school'], ['sec', 'Secondary school'], ['phc', 'Primary health centre'], ['chc', 'Community health centre'], ['hosp', 'Hospital'], ['pharmacy', 'Medicine shop'],
  ['bank', 'Bank'], ['atm', 'ATM'], ['po', 'Post office'], ['bus', 'Bus service'], ['rail', 'Railway station'], ['pds', 'Ration (PDS) shop'], ['anganwadi', 'Anganwadi'], ['library', 'Public library'], ['csc', 'Internet / CSC']];
const DIST = { a: 'under 5 km', b: '5–10 km', c: '10+ km' };
function svcHTML(u) {
  const v = u.vd; if (!v) return '';
  const cell = x => (typeof x === 'number' && x > 0) || x === true ? `<b style="color:#7fd6c8">${typeof x === 'number' && x > 1 ? x : 'yes'}</b>` : DIST[x] ? `<span class="note" style="margin:0">${DIST[x]}</span>` : '<span class="note" style="margin:0">—</span>';
  const lu = [['forest', 'Forest', '#2f6b3a'], ['sown', 'Sown', '#e6c84a'], ['treecrops', 'Tree crops', '#7a9a5a'], ['nonagri', 'Built & roads', '#c4502a'], ['fallow', 'Fallow & waste', '#b8a898']];
  const val = k => k === 'fallow' ? v.fallow_old + v.fallow_cur + v.culturable_waste + v.barren + v.pasture : v[k];
  const tot = v.area_ha || 1;
  const src = [['irr_canal', 'canals'], ['irr_wells', 'wells'], ['irr_tanks', 'tanks'], ['irr_other', 'other']].filter(([k]) => v[k] > 0).sort((a, b) => v[b[0]] - v[a[0]]);
  return `<details class="sec" open><summary>Services in the village <span class="note" style="margin:0">${u.svc}/10</span></summary>
    <dl class="svc">${SVC.map(([k, l]) => `<dt>${l}</dt><dd>${cell(v[k])}</dd>`).join('')}
    <dt>Drinking water</dt><dd>${[['tap', 'tap'], ['well', 'well'], ['borewell', 'borewell'], ['handpump', 'hand pump']].filter(([k]) => v[k] === true).map(([, l]) => l).join(', ') || '—'}</dd>
    <dt>Power</dt><dd>${v.pw_all ? 'all uses' : v.pw_dom ? 'domestic' : '—'}</dd>
    <dt>Nearest town</dt><dd>${esc(v.town)} (${DIST[v.town_dist] || v.town_dist})</dd></dl></details>
    <details class="sec"><summary>Land use (2009 records)</summary>
    <div class="bar">${lu.map(([k, , c]) => `<span style="width:${100 * val(k) / tot}%;background:${c}"></span>`).join('')}</div>
    <div class="keys">${lu.map(([k, l, c]) => `<span><i style="background:${c}"></i>${l} ${(100 * val(k) / tot).toFixed(0)}%</span>`).join('')}</div>
    <p class="note">Net sown ${fmt(v.sown)} ha, ${pct(v.irrigated, v.sown).toFixed(0)}% irrigated${src.length ? ' (mostly ' + src.map(s => s[1]).slice(0, 2).join(', ') + ')' : ''}.</p></details>`;
}
function cultureHTML(W, u) {
  if (!W.culture) return '';
  const t = topTongue(W, u.b), tg = W.culture.tongue[u.b], tot = Object.values(tg).reduce((a, x) => a + x.total, 0);
  const rel = (!u.rural || u.kind === 'Census town') && W.culture.religion.town[u.c] ? [W.culture.religion.town[u.c], u.sn] : [W.culture.religion.block[u.b].Rural, `rural ${BLOCKN[u.b]} taluk (2011)`];
  const R = rel[0], RL = [['hindu', 'Hindu'], ['muslim', 'Muslim'], ['christian', 'Christian'], ['jain', 'Jain'], ['other', 'Other'], ['not_stated', 'Not stated']];
  return `<details class="sec"><summary>Language and faith (2011)</summary>
    <p class="note">Mother tongue, ${esc(BLOCKN[u.b])} taluk (2011): ${Object.entries(tg).slice(0, 4).map(([n, x]) => `${esc(n)} ${(100 * x.total / tot).toFixed(0)}%`).join(', ')}.</p>
    <p class="note">Religion, ${esc(rel[1])}: ${RL.filter(([k]) => R[k] / R.total >= 0.005).map(([k, l]) => `${l} ${(100 * R[k] / R.total).toFixed(1)}%`).join(', ')}.</p></details>`;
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
      ${svcHTML(u)}${cultureHTML(W, u)}
      <p class="note">Census code ${esc(u.c)} · KGIS polygon: ${esc(u.shp)}</p>`;
  }
  function facHTML(h) {
    if (!W.facOn || !h.inside) return '';
    const here = (h.fac || []).filter(f => f.g !== 'areas' && f.g !== 'water' || f.k === 'dam');
    const bus = here.filter(f => f.k === 'busstop'), rest = here.filter(f => f.k !== 'busstop');
    const by = {}; rest.forEach(f => (by[f.l] = by[f.l] || []).push(f));
    const list = Object.entries(by).sort((a, b) => b[1].length - a[1].length).map(([l, fs]) => `<li><i style="background:${FGROUPS[fs[0].g][0]}"></i><b>${esc(l)}${fs.length > 1 ? ' ×' + fs.length : ''}</b>: ${fs.slice(0, 4).map(f => esc(f.n) + (f.c && f.k === 'school' ? ` <span class="note" style="margin:0">(${esc(f.c)})</span>` : '')).join('; ')}${fs.length > 4 ? ` and ${fs.length - 4} more` : ''}</li>`).join('');
    const near = h.near ? Object.entries(NEAR).filter(([k]) => h.near[k]).map(([k, sp]) => { const [d, f] = h.near[k]; return `<dt>${sp.n}</dt><dd>${d < 0.95 ? 'under 1' : d.toFixed(0)} km · ${esc(f.n)}</dd>`; }).join('') : '';
    return `<details class="sec" open><summary>Facilities (K-GIS)</summary>
      ${list || bus.length ? `<ul class="fac">${list}${bus.length ? `<li><i style="background:${FGROUPS.transport[0]}"></i><b>Bus stop points ×${bus.length}</b> <span class="note" style="margin:0">(Udupi city network; a stop served by several routes can appear more than once)</span></li>` : ''}</ul>` : '<p class="note">None mapped in this hex.</p>'}
      ${near ? `<dl class="sub"><dt colspan="2" style="color:var(--ink)">Nearest</dt><dd></dd>${near}</dl>` : ''}
      <p class="note">Straight-line distances from the hex centre. K-GIS (KSRSAC), downloaded ${esc(W.facDate)}; some records are several years old.</p></details>`;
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
      <dt>Normal rainfall</dt><dd>${fmt(h.rain)} mm/yr${h.rainReal ? '' : ' <span class="chip model">model</span>'}${h.rainSat ? ` <span class="note" style="margin:0">(satellite ${fmt(h.rainSat)})</span>` : ''}</dd>
      <dt>Land cover</dt><dd>${Object.entries(h.cover).filter(([, v]) => v > 0).sort((a, b) => b[1] - a[1]).slice(0, 3).map(([k, v]) => `${COVERN[k]} ${v}%`).join(', ')}</dd>`
      : `<dt>Elevation · rain</dt><dd>~${fmt(h.elev)} m · ~${fmt(h.rain)} mm <span class="chip model">model</span></dd>`}
      ${h.pop25 != null ? `<dt>People in 2025</dt><dd>~${fmt(h.pop25)} <span class="chip model">estimate</span></dd>` : ''}
      ${W.rain25 && W.rain25.taluks[h.tk] ? `<dt>Rain 2025 (${esc(h.tk)})</dt><dd>${fmt(W.rain25.taluks[h.tk].actual)} mm, ${W.rain25.taluks[h.tk].dep > 0 ? '+' : ''}${W.rain25.taluks[h.tk].dep}%</dd>` : ''}
      ${h.river ? `<dt>River</dt><dd>${esc(h.river)}</dd>` : ''}${h.prot ? `<dt>Protected</dt><dd>${esc(h.prot)}</dd>` : ''}
      ${h.res ? `<dt>Resource</dt><dd>${RES[h.res][0]}${h.resNamed ? ' (known site)' : ' (typical here)'}</dd>` : ''}</dl>${facHTML(h)}`;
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
      ${kind === 'tal' && W.TP && W.TP[f.n] ? `<dl class="sub"><dt>Population 2025</dt><dd>~${fmt(W.TP[f.n].p25)} <span class="chip model">estimate</span></dd><dt>Change 2015–2025</dt><dd>${pct(W.TP[f.n].p25 - W.TP[f.n].p15, W.TP[f.n].p15).toFixed(1)}% <span class="chip model">estimate</span></dd></dl>` : ''}
      ${kind === 'tal' && W.rain25 && W.rain25.taluks[f.n] ? `<dl class="sub"><dt>Normal rainfall</dt><dd>${fmt(W.rain25.taluks[f.n].normal)} mm</dd><dt>Rain in 2025</dt><dd>${fmt(W.rain25.taluks[f.n].actual)} mm (${W.rain25.taluks[f.n].dep > 0 ? '+' : ''}${W.rain25.taluks[f.n].dep}%)</dd></dl>` : ''}
      ${(() => { const vs = units.filter(u => u.vd); if (!vs.length) return ''; const n = k => vs.filter(u => u.acc[k] === 0).length; return `<p class="note">${vs.length} villages: ${n('school')} have a secondary school, ${n('health')} a health centre, ${n('bank')} a bank (2011).</p>`; })()}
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
