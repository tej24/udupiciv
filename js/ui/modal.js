// Dialogs: the Almanac (sources and caveats), keyboard help, and top-bar stat reports.
import { esc, fmt, pct } from '../util.js';
import { workBar } from './inspector.js';

export function createModal(root, W, I) {
  const box = root.querySelector('.mbox'), body = root.querySelector('.mbody'), title = root.querySelector('.mtitle');
  let back = null;
  function open(t, html) { back = document.activeElement; title.textContent = t; body.innerHTML = html; root.hidden = false; root.querySelector('.mclose').focus(); }
  function close() { root.hidden = true; back && back.focus && back.focus(); }
  root.addEventListener('click', e => { if (e.target === root || e.target.closest('.mclose')) close(); const b = e.target.closest('[data-u]'); if (b) { close(); I.showUnit(W.units[+b.dataset.u]); } const t = e.target.closest('[data-tal]'); if (t) { close(); I.showArea('tal', W.tal.find(x => x.n === t.dataset.tal)); } });
  root.addEventListener('keydown', e => { if (e.key === 'Escape') { close(); e.stopPropagation(); } });

  function almanac(sources) {
    const st = { real: 'Census / KGIS / official', modeled: 'Modeled or hand-curated' };
    open('Almanac: sources and caveats', `
      <p>Every number on the map comes from one of these sources. Items marked <span class="chip model">modeled</span> are hand-placed or illustrative. Open land data is refreshed monthly by a GitHub Actions workflow.</p>
      ${['real', 'modeled'].map(s => `<h4>${st[s]}</h4>` + sources.filter(x => x.status === s).map(x => `<section class="src"><b>${esc(x.title)}</b><div class="note">${esc(x.publisher)} · ${esc(x.vintage)}</div><ul>${x.used_for.map(u => `<li>${esc(u)}</li>`).join('')}</ul>${x.caveats ? `<p class="note">${esc(x.caveats)}</p>` : ''}</section>`).join('')).join('')}
      <h4>How hexes get people</h4><p>Each 2.1 km² hex belongs to the KGIS village polygon under its centre. A village's 2011 count is shared evenly across its hexes; villages smaller than one hex go to the hex at their centre. Totals still add up to exactly 11,77,361.</p>`);
  }
  function help() {
    const k = [['Drag', 'Pan the map'], ['Scroll / pinch', 'Zoom'], ['Click a hex', 'Survey it in the Inspector'], ['/ or Ctrl K', 'Search'], ['L', 'Next lens'], ['R', 'Resources on or off'], ['F', 'Fit the district'], ['+ / −', 'Zoom in or out'], ['Arrow keys', 'Pan'], ['Esc', 'Close a dialog or clear the selection'], ['?', 'This help']];
    open('Keys and mouse', `<table class="keys-t">${k.map(([a, b]) => `<tr><td><kbd>${a}</kbd></td><td>${b}</td></tr>`).join('')}</table><p class="note">The address bar keeps your lens, view and selection, so Share copies a link to exactly what you see.</p>`);
  }
  // report for a top-bar stat
  const REPORTS = {
    pop: { t: 'Population', f: d => d.p, fmt: v => fmt(v), intro: 'Census 2011 residents.' },
    pop25: { t: 'Population 2025 (estimate)', f: null, intro: 'An estimate for 2025: each taluk\'s 2011 census count, grown by WorldPop R2025A\'s modelled 2015–2025 change. Not a census.' },
    hh: { t: 'Households', f: d => d.hh, fmt: v => fmt(v), intro: 'Census 2011 households.' },
    lit: { t: 'Literacy', f: d => pct(d.lit_n, d.p - d.k), fmt: v => v.toFixed(1) + '%', intro: 'Literates as a share of people aged 7 and over.', rate: 1 },
    work: { t: 'Workers', f: d => pct(d.tw, d.p), fmt: v => v.toFixed(1) + '%', intro: 'Main + marginal workers as a share of all residents.', rate: 1 },
    farm: { t: 'Farm work', f: d => pct(d.cl + d.al, d.tw), fmt: v => v.toFixed(1) + '%', intro: 'Cultivators + agricultural labourers as a share of all workers.', rate: 1 },
    urban: { t: 'Urban share', f: null, intro: 'People living in statutory towns, census towns and Udupi city.' },
    sr: { t: 'Sex ratio', f: d => d.m ? 1000 * d.f / d.m : 0, fmt: v => fmt(v), intro: 'Women per 1,000 men.', rate: 1 }
  };
  function report(key) {
    const r = REPORTS[key]; if (!r) return;
    if (key === 'pop25') {
      const rows = W.tal.map(t => ({ n: t.n, ...W.TP[t.n] })).sort((a, b) => b.p25 - a.p25);
      open(r.t, `<p>${r.intro}</p><table><thead><tr><th>Taluk</th><th>2011 census</th><th>Raw WorldPop 2025</th><th>2025 est.</th><th>Growth 2015–25</th></tr></thead><tbody>${rows.map(t => `<tr><td><button class="lk" data-tal="${esc(t.n)}">${esc(t.n)}</button></td><td>${fmt(t.p11)}</td><td>${fmt(t.wp25)}</td><td>${fmt(t.p25)}</td><td>${pct(t.p25 - t.p15, t.p15).toFixed(1)}%</td></tr>`).join('')}<tr><td><b>District</b></td><td>${fmt(W.T.p)}</td><td>${fmt(W.T.wp25)}</td><td>${fmt(W.T.p25)}</td><td>${pct(W.T.p25 - W.T.p15, W.T.p15).toFixed(1)}%</td></tr></tbody></table><p class="note">Raw WorldPop puts 1.7–3× the census population in each taluk here, so its counts are used only for the pattern within each taluk and the growth rate. The estimate leaves out growth between 2011 and 2015, so it is probably a little low.</p>`);
      return;
    }
    if (key === 'urban') {
      const towns = W.units.filter(u => u.kind !== 'Village').sort((a, b) => b.p - a.p);
      open(r.t, `<p>${r.intro} ${fmt(W.urban)} of ${fmt(W.T.p)} people (${pct(W.urban, W.T.p).toFixed(1)}%).</p><table><thead><tr><th>Place</th><th>Type</th><th>People</th></tr></thead><tbody>${towns.map(u => `<tr><td><button class="lk" data-u="${u.i}">${esc(u.sn)}</button></td><td>${esc(u.kind)}</td><td>${fmt(u.p)}</td></tr>`).join('')}</tbody></table>`);
      return;
    }
    const units = W.units.filter(u => !r.rate || u.p > 300);
    const sorted = [...units].sort((a, b) => r.f(b) - r.f(a));
    const tal = W.tal.map(t => ({ n: t.n, d: W.TA[t.n] })).sort((a, b) => r.f(b.d) - r.f(a.d));
    const li = arr => arr.map(u => `<li><button class="lk" data-u="${u.i}">${esc(u.sn)}</button><span>${r.fmt(r.f(u))}</span></li>`).join('');
    open(r.t, `<p>${r.intro} District: <b>${r.fmt(r.f(W.T))}</b>.</p>
      <h4>By taluk</h4><table><tbody>${tal.map(t => `<tr><td><button class="lk" data-tal="${esc(t.n)}">${esc(t.n)}</button></td><td>${r.fmt(r.f(t.d))}</td></tr>`).join('')}</tbody></table>
      <div class="cols"><div><h4>Highest</h4><ul class="mini">${li(sorted.slice(0, 10))}</ul></div><div><h4>Lowest</h4><ul class="mini">${li(sorted.slice(-10).reverse())}</ul></div></div>
      ${r.rate ? '<p class="note">Places with fewer than 300 people are left out of the highest and lowest lists.</p>' : ''}
      ${key === 'work' || key === 'farm' ? '<h4>What workers do</h4>' + workBar(W.T) : ''}`);
  }
  return { open, close, almanac, help, report, isOpen: () => !root.hidden };
}
