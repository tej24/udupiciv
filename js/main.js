// udupiciv entry point: load data, build the world, wire the UI.
import { addFacilities } from './facilities.js';
import { fmt, pct, esc, compact } from './util.js';
import { buildWorld, BN, T2B } from './world.js';
import { makeLenses, QUICK, GROUPS, TCOL, ACOL } from './lenses.js';
import { createRenderer, LAYERS, YC } from './render.js';
import { createInspector } from './ui/inspector.js';
import { createSearch } from './ui/search.js';
import { createMinimap } from './ui/minimap.js';
import { createModal } from './ui/modal.js';
import { readHash, writeHash, ownHash } from './urlstate.js';

const $ = s => document.querySelector(s);
const insp = $('#insp');

async function load(name) { const r = await fetch(`data/${name}.json`); if (!r.ok) throw new Error(name); return r.json(); }

(async () => {
  let G, U, C, SRC;
  let L = null, O = null, X = {};
  try { [G, U, C, SRC] = await Promise.all(['geo', 'units', 'curated', 'sources'].map(load)); [L, O, X.vd, X.culture, X.rain25, X.kgis] = await Promise.all(['land', 'osm', 'vd', 'culture', 'rain2025', 'kgis'].map(n => load(n).catch(() => null))); }
  catch (e) { $('#loading').textContent = 'The map data could not be loaded. Reload the page to try again.'; return; }
  const W = buildWorld(G, U, C, L, O, X); addFacilities(W, X.kgis); const LENS = makeLenses(W);
  let layers = Object.fromEntries(LAYERS.map(([k, , d]) => [k, !!d]));
  try { Object.assign(layers, JSON.parse(localStorage.getItem('udupiciv.layers') || '{}')); } catch (e) { }
  const S = { lens: 'terrain', view: { s: 8, ox: 0, oy: 0 }, layers, sel: null, selU: null, selArea: null };
  const wrap = $('#mapwrap'), cv = $('#map');
  const R = createRenderer(cv, wrap, W, S, LENS);
  const ctx = { changed: () => writeHash(S, R), reveal: () => { if (innerWidth > 820) $('aside').scrollTo({ top: 0, behavior: 'smooth' }); } };
  const I = createInspector(insp, W, S, R, ctx);
  const M = createModal($('#modal'), W, I);
  const mini = createMinimap($('#minimap'), W, S, R, LENS, wrap);
  S.onRender = () => { mini.draw(); writeHash(S, R); };
  const search = createSearch($('#search'), $('#results'), W, I, R);
  $('#loading').remove();

  // ---- top bar stats (each opens a report) ----
  const T = W.T, stats = [
    ['pop', 'Population', compact(T.p)], ['hh', 'Households', compact(T.hh)], ['urban', 'Urban share', pct(W.urban, T.p).toFixed(1) + '%'],
    ['lit', 'Literacy', pct(T.lit_n, T.p - T.k).toFixed(1) + '%'], ['sr', 'Sex ratio', fmt(1000 * T.f / T.m)],
    ['work', 'Workers', pct(T.tw, T.p).toFixed(1) + '%'], ['farm', 'Farm work', pct(T.cl + T.al, T.tw).toFixed(1) + '%']];
  if (W.popNow) stats.splice(1, 0, ['pop25', '2025 est.', compact(T.p25)]);
  $('#stats').innerHTML = stats.map(([k, l, v]) => `<button data-r="${k}" title="${l}: ${v}. Open the report"><span>${l}</span><b>${v}</b></button>`).join('');
  $('#stats').onclick = e => { const b = e.target.closest('[data-r]'); if (b) M.report(b.dataset.r); };

  // ---- lens bar ----
  const quick = $('#quick'), more = $('#more');
  quick.innerHTML = QUICK.map(k => `<button data-l="${k}" aria-pressed="false">${LENS[k].n}</button>`).join('');
  more.innerHTML = '<option value="">More lenses</option>' + GROUPS.map(([g, n]) => `<optgroup label="${n}">${Object.entries(LENS).filter(([, l]) => l.g === g).map(([k, l]) => `<option value="${k}">${l.n}</option>`).join('')}</optgroup>`).join('');
  quick.onclick = e => { const b = e.target.closest('[data-l]'); if (b) setLens(b.dataset.l); };
  more.onchange = () => { if (more.value) setLens(more.value); };
  function setLens(k) {
    S.lens = LENS[k] ? k : 'terrain';
    quick.querySelectorAll('button').forEach(b => b.setAttribute('aria-pressed', b.dataset.l === S.lens));
    more.value = QUICK.includes(S.lens) ? '' : S.lens;
    const L = LENS[S.lens];
    $('#lsum').innerHTML = `<b>${L.n} lens <span class="chip ${L.chip}">${L.chip === 'real' ? 'real data' : 'modeled'}</span></b>`;
    $('#lbody').innerHTML = L.legend();
    mini.refresh(); R.draw(); writeHash(S, R);
  }

  // ---- layers popover ----
  const lp = $('#layerpop');
  lp.innerHTML = LAYERS.map(([k, n]) => `<label><input type="checkbox" data-k="${k}" ${layers[k] ? 'checked' : ''}> ${n}</label>`).join('');
  const countLayers = () => { const on = LAYERS.filter(([k]) => layers[k]).length; $('#layerbtn').textContent = `Layers ${on}/${LAYERS.length}`; $('#resbtn').setAttribute('aria-pressed', layers.resources); };
  lp.onchange = e => { const k = e.target.dataset.k; if (!k) return; layers[k] = e.target.checked; saveLayers(); countLayers(); R.draw(); };
  $('#layerbtn').onclick = () => { lp.hidden = !lp.hidden; $('#layerbtn').setAttribute('aria-expanded', !lp.hidden); };
  document.addEventListener('pointerdown', e => { if (!lp.hidden && !e.target.closest('#layerpop,#layerbtn')) { lp.hidden = true; $('#layerbtn').setAttribute('aria-expanded', 'false'); } });
  const saveLayers = () => { try { localStorage.setItem('udupiciv.layers', JSON.stringify(layers)); } catch (er) { } };
  const toggleRes = () => { layers.resources = !layers.resources; lp.querySelector('[data-k=resources]').checked = layers.resources; saveLayers(); countLayers(); R.draw(); };
  $('#resbtn').onclick = toggleRes; countLayers();

  // ---- header tools ----
  $('#almanac').onclick = () => M.almanac(SRC);
  $('#helpbtn').onclick = () => M.help();
  $('#share').onclick = async () => {
    writeHash(S, R);
    setTimeout(async () => {
      const url = location.href.split('#')[0] + (ownHash() || location.hash);
      try { await navigator.clipboard.writeText(url); toast('Link to this view copied'); }
      catch (e) { M.open('Share this view', `<p>Copy this link:</p><input class="copy" readonly value="${esc(url)}" onclick="this.select()">`); }
    }, 300);
  };
  function toast(t) { const el = $('#toast'); el.textContent = t; el.hidden = false; clearTimeout(el._t); el._t = setTimeout(() => el.hidden = true, 2200); }

  // ---- map interaction ----
  const ptrs = new Map(); let moved = 0, last = null, pinch = null; const tip = $('#tip');
  cv.addEventListener('pointerdown', e => { cv.setPointerCapture(e.pointerId); ptrs.set(e.pointerId, [e.offsetX, e.offsetY]); moved = 0; last = [e.offsetX, e.offsetY]; if (ptrs.size === 2) { const [a, b] = [...ptrs.values()]; pinch = { d: Math.hypot(a[0] - b[0], a[1] - b[1]), s: S.view.s, cx: (a[0] + b[0]) / 2, cy: (a[1] + b[1]) / 2 }; } cv.classList.add('drag'); });
  cv.addEventListener('pointermove', e => {
    if (!ptrs.has(e.pointerId)) {
      const h = R.pickHex(e.offsetX, e.offsetY);
      if (h && h.inside) { const u = h.unit; tip.hidden = false; tip.style.left = Math.min(e.offsetX + 14, wrap.clientWidth - 260) + 'px'; tip.style.top = (e.offsetY + 14) + 'px'; tip.textContent = `${u.sn} · ${h.tk} · ${fmt(h.dens)}/km² · ${u.lit.toFixed(0)}% literate`; }
      else tip.hidden = true;
      return;
    }
    ptrs.set(e.pointerId, [e.offsetX, e.offsetY]);
    if (ptrs.size === 2 && pinch) { const [a, b] = [...ptrs.values()]; const d = Math.hypot(a[0] - b[0], a[1] - b[1]); R.zoomAt(pinch.cx, pinch.cy, pinch.s * d / pinch.d / S.view.s); moved = 99; return; }
    const dx = e.offsetX - last[0], dy = e.offsetY - last[1]; moved += Math.abs(dx) + Math.abs(dy); S.view.ox += dx; S.view.oy += dy; last = [e.offsetX, e.offsetY]; R.draw();
  });
  cv.addEventListener('pointerup', e => {
    if (ptrs.size === 1 && moved < 6) { const c = R.pickBanner(e.offsetX, e.offsetY); const h = c ? R.pickAt(c.k) : R.pickHex(e.offsetX, e.offsetY); if (h) I.inspect(h); }
    ptrs.delete(e.pointerId); if (ptrs.size < 2) pinch = null; if (ptrs.size === 1) last = [...ptrs.values()][0]; cv.classList.remove('drag');
  });
  cv.addEventListener('pointercancel', e => { ptrs.delete(e.pointerId); pinch = null; });
  cv.addEventListener('pointerleave', () => tip.hidden = true);
  cv.addEventListener('wheel', e => { e.preventDefault(); R.zoomAt(e.offsetX, e.offsetY, Math.exp(-e.deltaY * .0015)); }, { passive: false });
  const mid = () => [wrap.clientWidth / 2, wrap.clientHeight / 2];
  $('#zin').onclick = () => R.zoomAt(...mid(), 1.5);
  $('#zout').onclick = () => R.zoomAt(...mid(), 1 / 1.5);
  $('#zfit').onclick = () => R.fit();

  // ---- keyboard ----
  document.addEventListener('keydown', e => {
    if (M.isOpen()) return;
    const typing = e.target.closest('input,select,textarea');
    if ((e.key === 'k' && (e.ctrlKey || e.metaKey)) || (e.key === '/' && !typing)) { e.preventDefault(); search.focus(); return; }
    if (typing || e.ctrlKey || e.metaKey || e.altKey) return;
    const keys = Object.keys(LENS), step = 80;
    switch (e.key) {
      case 'l': case 'L': setLens(keys[(keys.indexOf(S.lens) + (e.shiftKey ? keys.length - 1 : 1)) % keys.length]); break;
      case 'r': case 'R': toggleRes(); break;
      case 'f': case 'F': R.fit(); break;
      case '+': case '=': R.zoomAt(...mid(), 1.4); break;
      case '-': case '_': R.zoomAt(...mid(), 1 / 1.4); break;
      case 'ArrowLeft': S.view.ox += step; R.draw(); break;
      case 'ArrowRight': S.view.ox -= step; R.draw(); break;
      case 'ArrowUp': S.view.oy += step; R.draw(); break;
      case 'ArrowDown': S.view.oy -= step; R.draw(); break;
      case '?': M.help(); break;
      case 'Escape': I.clear(); break;
      default: return;
    }
    e.preventDefault();
  });

  // ---- side panel: taluks, constituencies, cities, explorer ----
  const sum = (L, f) => L.reduce((a, d) => a + d[f], 0), sw = c => `<i class="sw" style="background:${c}"></i>`;
  $('#blocks').innerHTML = Object.keys(BN).map(b => { const L = W.units.filter(d => d.b === b); return `<tr><td>${BN[b]}</td><td>${fmt(sum(L, 'p'))}</td><td>${fmt(sum(L, 'area'))}</td><td>${pct(sum(L, 'lit_n'), sum(L, 'p') - sum(L, 'k')).toFixed(1)}%</td><td>${pct(sum(L, 'farm_n'), sum(L, 'tw')).toFixed(0)}%</td></tr>`; }).join('');
  $('#taluks').innerHTML = W.tal.map(t => { const a = W.TA[t.n]; return `<tr><td><button class="lk" data-tal="${esc(t.n)}">${sw(TCOL[t.n])}${esc(t.n)}</button></td><td>${fmt(a.p)}</td><td>${fmt(t.area)}</td><td>${fmt(a.p / t.area)}</td><td>${pct(a.lit_n, a.p - a.k).toFixed(1)}%</td></tr>`; }).join('');
  $('#acs').innerHTML = W.acs.map(a => { const s = W.AA[a.n]; return `<tr><td><button class="lk" data-ac="${esc(a.n)}">${sw(ACOL[a.n])}${esc(a.n)}</button></td><td>${esc(W.PCN[a.pc])}</td><td>${fmt(s.p)}</td><td>${fmt(s.n * W.AREA)}</td></tr>`; }).join('');
  $('aside').addEventListener('click', e => {
    const t = e.target.closest('[data-tal]'); if (t) return I.showArea('tal', W.tal.find(x => x.n === t.dataset.tal));
    const a = e.target.closest('[data-ac]'); if (a) return I.showArea('ac', W.acs.find(x => x.n === a.dataset.ac));
  });
  const yhtml = y => '<span class="y">' + ['f', 'p', 'g', 's', 'c'].filter(k => y[k]).map(k => `<span style="background:${YC[k]}">${y[k]}</span>`).join('') + '</span>';
  const cl = $('#cities');
  cl.innerHTML = W.cities.map((c, i) => `<li><button data-i="${i}"><span>${esc(c.n)}${c.cap ? ' ★' : ''}${c.pop ? ' · ' + fmt(c.pop) : ''}<em>${esc(c.t)}</em></span>${yhtml(c.y)}</button></li>`).join('');
  cl.onclick = e => { const b = e.target.closest('button'); if (!b) return; const c = W.cities[+b.dataset.i]; R.centerOn(c.k[0], c.k[1], Math.max(16, S.view.s)); I.inspect(R.pickAt(c.k)); };
  const q = $('#q'), so = $('#sort'), ex = $('#explorer');
  function renderEx() {
    const s = q.value.trim().toLowerCase(), k = so.value;
    let L = W.units.filter(d => !s || d.n.toLowerCase().includes(s) || d.gpn.toLowerCase().includes(s) || (d.shp || '').toLowerCase().includes(s));
    L.sort(k === 'n' ? (a, b) => a.n.localeCompare(b.n) : (a, b) => (b[k] || 0) - (a[k] || 0));
    $('#excount').textContent = `${L.length} of ${W.units.length} places${L.length > 60 ? ', showing the first 60' : ''}. Tap one to fly there.`;
    ex.innerHTML = L.slice(0, 60).map(d => `<li><button data-i="${d.i}"><span>${esc(d.sn)}<em>${esc(d.kind)}${d.gpn ? ' · ' + esc(d.gpn) + ' GP' : ''} · ${d.lit.toFixed(1)}% literate · ${d.farm.toFixed(0)}% farm work</em></span><b>${fmt(d.p)}</b></button></li>`).join('');
  }
  q.addEventListener('input', renderEx); so.addEventListener('change', renderEx);
  ex.onclick = e => { const b = e.target.closest('button'); if (b) I.showUnit(W.units[+b.dataset.i]); };
  renderEx();

  // ---- language & faith panel (Census 2011, by 2011 taluk) ----
  if (W.culture) {
    const cu = W.culture, BK = Object.keys(BN), tg = b => cu.tongue[b], tt = b => Object.values(tg(b)).reduce((a, x) => a + x.total, 0);
    const langs = Object.keys(cu.tongue.District).slice(0, 6);
    const RL = [['hindu', 'Hindu'], ['muslim', 'Muslim'], ['christian', 'Christian'], ['jain', 'Jain']];
    $('#culture').innerHTML = `<table><thead><tr><th>Mother tongue</th>${BK.map(b => `<th>${BN[b]}</th>`).join('')}<th>District</th></tr></thead><tbody>${langs.map(n => `<tr><td>${esc(n)}</td>${[...BK, 'District'].map(b => `<td>${(100 * (tg(b)[n] ? tg(b)[n].total : 0) / tt(b)).toFixed(1)}%</td>`).join('')}</tr>`).join('')}</tbody></table>
      <table><thead><tr><th>Religion</th>${BK.map(b => `<th>${BN[b]}</th>`).join('')}<th>District</th></tr></thead><tbody>${RL.map(([k, n]) => `<tr><td>${n}</td>${[...BK.map(b => cu.religion.block[b].Total), cu.religion.district.Total].map(r => `<td>${(100 * r[k] / r.total).toFixed(1)}%</td>`).join('')}</tr>`).join('')}</tbody></table>
      <p class="note">Census 2011 tables C-16 (mother tongue) and C-01 (religion), by the three 2011 taluks. Town-level religion shows in the Inspector for each town.</p>`;
  } else $('#culturebox').remove();

  // ---- apply URL state, then start ----
  function applyHash(first) {
    const st = readHash(LENS);
    setLens(st.lens || S.lens);
    if (st.at) { S.view.s = Math.max(3, Math.min(80, st.at[2])); R.centerOn(st.at[0], st.at[1]); }
    else if (first) R.fit();
    if (st.u) { const u = W.units.find(x => x.c === st.u); if (u) I.showUnit(u, !st.at); }
    else if (st.gp) { const g = W.gpList.find(x => x.c === st.gp); if (g) I.showArea('gp', g, !st.at); }
    else if (st.tal) { const t = W.tal.find(x => x.n === st.tal); if (t) I.showArea('tal', t, !st.at); }
    else if (st.ac) { const a = W.acs.find(x => x.n === st.ac); if (a) I.showArea('ac', a, !st.at); }
    else if (st.hob) { const h = W.hob.find(x => x.n === st.hob); if (h) I.showArea('hob', h, !st.at); }
    else if (st.hex) { const h = W.byIJ.get(st.hex.join(',')); if (h) I.inspect(h); }
  }
  window.addEventListener('hashchange', () => { if (location.hash !== ownHash()) applyHash(false); });
  let started = false;
  new ResizeObserver(() => { R.resize(); if (!started) { started = true; applyHash(true); } }).observe(wrap);
  if (innerWidth < 600) $('#legend').open = false;
  if (document.fonts) document.fonts.ready.then(() => R.draw());
})();
