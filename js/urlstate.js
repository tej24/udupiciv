// URL hash <-> view state, so any view can be shared: #lens=density&at=x,y,zoom&u=608812
export function readHash(LENS) {
  const h = decodeURIComponent(location.hash.slice(1));
  if (!h) return {};
  if (!h.includes('=')) return LENS[h] ? { lens: h } : {};   // legacy #density links
  const o = {};
  for (const part of h.split('&')) { const [k, v] = part.split('='); if (k && v !== undefined) o[k] = v; }
  const st = {};
  if (LENS[o.lens]) st.lens = o.lens;
  if (o.at) { const [x, y, s] = o.at.split(',').map(Number); if ([x, y, s].every(Number.isFinite)) st.at = [x, y, s]; }
  for (const k of ['u', 'gp', 'tal', 'ac', 'hob']) if (o[k]) st[k] = o[k];
  if (o.hex) { const [i, j] = o.hex.split(',').map(Number); if (Number.isFinite(i) && Number.isFinite(j)) st.hex = [i, j]; }
  return st;
}
let timer = 0, last = '';
export function writeHash(S, R) {
  clearTimeout(timer);
  timer = setTimeout(() => {
    const [x, y] = R.center(), p = [`lens=${S.lens}`, `at=${x.toFixed(2)},${y.toFixed(2)},${S.view.s.toFixed(2)}`];
    if (S.selU) p.push('u=' + S.selU.c);
    else if (S.selArea) p.push(`${S.selArea.kind}=${encodeURIComponent(S.selArea.kind === 'gp' ? S.selArea.c : S.selArea.n)}`);
    else if (S.sel) p.push(`hex=${S.sel.i},${S.sel.j}`);
    const h = '#' + p.join('&');
    if (h === last) return; last = h;
    try { history.replaceState(null, '', h); } catch (e) { /* sandboxed viewers may refuse; the map still works */ }
  }, 250);
}
export const ownHash = () => last;
