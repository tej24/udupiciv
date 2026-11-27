// Minimap: the whole district in the current lens, with the viewport rectangle. Click or drag to move.
export function createMinimap(cv, W, S, R, LENS, wrap) {
  const ctx = cv.getContext('2d');
  const xs = W.distR[0].map(p => p[0]), ys = W.distR[0].map(p => p[1]);
  const x0 = Math.min(...xs) - 3, x1 = Math.max(...xs) + 2, y0 = Math.min(...ys) - 2, y1 = Math.max(...ys) + 2;
  let base = null, k = 1, dpr = 1, lastLens = null;
  function size() {
    dpr = window.devicePixelRatio || 1; const w = cv.clientWidth, h = cv.clientHeight;
    cv.width = w * dpr; cv.height = h * dpr; k = Math.min(w / (x1 - x0), h / (y1 - y0)); base = null;
  }
  const mx = x => (x - x0) * k, my = y => (y - y0) * k;
  function paintBase() {
    base = document.createElement('canvas'); base.width = cv.width; base.height = cv.height;
    const b = base.getContext('2d'); b.scale(dpr, dpr); b.fillStyle = '#0d3f48'; b.fillRect(0, 0, cv.width, cv.height);
    const r = W.R * k * 1.05, L = LENS[S.lens];
    for (const h of W.land) { b.fillStyle = L.col(h); b.beginPath(); b.arc(mx(h.x), my(h.y), r, 0, 7); b.fill(); }
    b.strokeStyle = '#f3e3b0'; b.lineWidth = 1; b.beginPath();
    W.distR.forEach(rg => { rg.forEach(([x, y], i) => i ? b.lineTo(mx(x), my(y)) : b.moveTo(mx(x), my(y))); b.closePath(); }); b.stroke();
    lastLens = S.lens;
  }
  function draw() {
    if (!cv.clientWidth) return;
    if (!base || lastLens !== S.lens) paintBase();
    ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.drawImage(base, 0, 0); ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    const [ax, ay] = R.toWorld(0, 0), [bx, by] = R.toWorld(wrap.clientWidth, wrap.clientHeight);
    ctx.strokeStyle = '#fff'; ctx.lineWidth = 1.5; ctx.strokeRect(mx(ax), my(ay), (bx - ax) * k, (by - ay) * k);
    ctx.fillStyle = 'rgba(255,255,255,.08)'; ctx.fillRect(mx(ax), my(ay), (bx - ax) * k, (by - ay) * k);
  }
  let down = false;
  const go = e => { const r = cv.getBoundingClientRect(); R.centerOn((e.clientX - r.left) / k + x0, (e.clientY - r.top) / k + y0); };
  cv.addEventListener('pointerdown', e => { down = true; cv.setPointerCapture(e.pointerId); go(e); });
  cv.addEventListener('pointermove', e => { if (down) go(e); });
  cv.addEventListener('pointerup', () => down = false);
  new ResizeObserver(() => { size(); draw(); }).observe(cv);
  size();
  return { draw, refresh() { base = null; draw(); } };
}
