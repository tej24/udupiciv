// Search box (/ or Ctrl+K): villages, towns, panchayats, hoblis, taluks, constituencies, landmarks.
import { esc, fmt } from '../util.js';

export function createSearch(input, list, W, I, R) {
  const items = [
    ...W.units.map(u => ({ n: u.sn, s: `${u.kind}${u.gpn ? ' · ' + u.gpn + ' GP' : ''} · ${fmt(u.p)} people`, k: u.kind === 'Village' ? 1 : 0, go: () => I.showUnit(u), extra: (u.shp || '') + ' ' + u.n })),
    ...W.gpList.map(g => ({ n: g.n, s: `Gram panchayat · ${(W.gpUnits[g.c] || []).length} villages`, k: 2, go: () => I.showArea('gp', g) })),
    ...uniq(W.hob, 'n').map(h => ({ n: h.n, s: 'Hobli', k: 3, go: () => I.showArea('hob', h) })),
    ...W.tal.map(t => ({ n: t.n, s: 'Taluk', k: -1, go: () => I.showArea('tal', t) })),
    ...W.acs.map(a => ({ n: a.n, s: `Assembly constituency · ${W.PCN[a.pc]} Lok Sabha`, k: -1, go: () => I.showArea('ac', a) })),
    ...(W.fac || []).filter(f => !['busstop', 'checkdam', 'lake', 'atm', 'raingauge'].includes(f.k) && f.n !== f.l).map(f => ({ n: f.n, s: f.l + (f.h && f.h.unit ? ' · ' + f.h.unit.sn : ''), k: 4, go: () => { R.centerOn(f.x, f.y, Math.max(24, R.scale())); I.inspect(f.h); } })),
    ...W.cities.filter(c => !W.units.some(u => u.sn === c.n)).map(c => ({ n: c.n, s: 'Landmark · ' + c.t, k: 0, go: () => { R.centerOn(c.k[0], c.k[1], Math.max(16, R.scale())); I.inspect(R.pickAt(c.k)); } }))
  ];
  items.forEach(it => it.key = (it.n + ' ' + (it.extra || '')).toLowerCase());
  let res = [], at = -1;
  function uniq(arr, k) { const s = new Set(); return arr.filter(o => !s.has(o[k]) && s.add(o[k])); }
  function score(it, q) { const n = it.n.toLowerCase(); return n === q ? 0 : n.startsWith(q) ? 1 : n.includes(' ' + q) ? 2 : 3; }
  function run() {
    const q = input.value.trim().toLowerCase();
    if (!q) { close(); return; }
    res = items.filter(it => it.key.includes(q)).sort((a, b) => score(a, q) - score(b, q) || a.k - b.k || a.n.localeCompare(b.n)).slice(0, 12);
    at = res.length ? 0 : -1; paint();
  }
  function paint() {
    list.hidden = false; input.setAttribute('aria-expanded', 'true');
    list.innerHTML = res.length ? res.map((r, i) => `<li role="option" id="sr${i}" aria-selected="${i === at}" data-i="${i}"><b>${esc(r.n)}</b><span>${esc(r.s)}</span></li>`).join('') : '<li class="empty">No place matches. Try a village, town, panchayat or taluk name.</li>';
    if (at >= 0) input.setAttribute('aria-activedescendant', 'sr' + at);
  }
  function close() { list.hidden = true; input.setAttribute('aria-expanded', 'false'); input.removeAttribute('aria-activedescendant'); }
  function pick(i) { const r = res[i]; if (!r) return; input.value = r.n; close(); input.blur(); r.go(); }
  input.addEventListener('input', run);
  input.addEventListener('focus', () => { if (input.value.trim()) run(); });
  input.addEventListener('keydown', e => {
    if (e.key === 'ArrowDown') { at = Math.min(res.length - 1, at + 1); paint(); e.preventDefault(); }
    else if (e.key === 'ArrowUp') { at = Math.max(0, at - 1); paint(); e.preventDefault(); }
    else if (e.key === 'Enter') { pick(at); e.preventDefault(); }
    else if (e.key === 'Escape') { close(); input.blur(); }
  });
  list.addEventListener('mousedown', e => { const li = e.target.closest('li[data-i]'); if (li) { e.preventDefault(); pick(+li.dataset.i); } });
  input.addEventListener('blur', () => setTimeout(close, 120));
  return { focus() { input.focus(); input.select(); } };
}
