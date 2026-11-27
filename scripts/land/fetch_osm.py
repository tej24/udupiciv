"""Fetch OpenStreetMap layers for the Udupi area via Overpass → data/osm.json.

Rivers and streams, lakes and ponds, beaches, protected areas, roads, railway and stations,
lighthouses and harbours. Geometry is simplified (~20 m) and rounded to 5 decimals.
Data © OpenStreetMap contributors, ODbL 1.0.

usage: python fetch_osm.py data/osm.json build/osm-report.md
"""
import json, sys, time, urllib.request, urllib.parse, datetime, math

OUT, REPORT = sys.argv[1], sys.argv[2]
S, W, N, E = 12.95, 74.35, 14.10, 75.45
BB = f'{S},{W},{N},{E}'
Q = f"""[out:json][timeout:300];
(
  way["waterway"~"^(river|stream|canal)$"]({BB});
  way["natural"="water"]({BB}); relation["natural"="water"]({BB});
  way["natural"="beach"]({BB});
  way["boundary"="protected_area"]({BB}); relation["boundary"="protected_area"]({BB});
  way["leisure"="nature_reserve"]({BB}); relation["leisure"="nature_reserve"]({BB});
  way["boundary"="national_park"]({BB}); relation["boundary"="national_park"]({BB});
  way["highway"~"^(motorway|trunk|primary|secondary|tertiary)$"]({BB});
  way["railway"="rail"]({BB});
  node["railway"~"^(station|halt)$"]({BB});
  node["man_made"="lighthouse"]({BB});
  node["harbour"]({BB}); way["harbour"]({BB}); node["leisure"="marina"]({BB}); way["landuse"="port"]({BB});
);
out geom tags;"""
ENDPOINTS = ['https://overpass-api.de/api/interpreter', 'https://overpass.kumi.systems/api/interpreter', 'https://overpass.private.coffee/api/interpreter']
LOG = []
def log(*a):
    s = ' '.join(str(x) for x in a); print(s, flush=True); LOG.append(s)

data = None
for attempt in range(6):
    ep = ENDPOINTS[attempt % len(ENDPOINTS)]
    try:
        req = urllib.request.Request(ep, data=urllib.parse.urlencode({'data': Q}).encode(), headers={'User-Agent': 'udupiciv/1.0 (github.com/tej24/udupiciv)'})
        with urllib.request.urlopen(req, timeout=400) as r: data = json.load(r)
        log(f'Overpass {ep}: {len(data["elements"])} elements'); break
    except Exception as e:
        log(f'Overpass {ep} failed: {e}'); time.sleep(20 * (attempt + 1))
if data is None: sys.exit('Overpass unavailable')

KX = 111.32 * math.cos(math.radians(13.45)); KY = 110.57
def dp(pts, eps):
    """Douglas–Peucker on lon/lat with eps in km."""
    if len(pts) < 3: return pts
    a, b = pts[0], pts[-1]
    ax, ay, bx, by = a[0] * KX, a[1] * KY, b[0] * KX, b[1] * KY
    dx, dy = bx - ax, by - ay; L = math.hypot(dx, dy)
    m, idx = 0, 0
    for i in range(1, len(pts) - 1):
        px, py = pts[i][0] * KX, pts[i][1] * KY
        d = abs(dy * px - dx * py + bx * ay - by * ax) / L if L > 1e-9 else math.hypot(px - ax, py - ay)
        if d > m: m, idx = d, i
    if m > eps: return dp(pts[:idx + 1], eps)[:-1] + dp(pts[idx:], eps)
    return [a, b]
def line(geom, eps=0.02): return [[round(p['lon'], 5), round(p['lat'], 5)] for p in geom] if eps == 0 else [[round(x, 5), round(y, 5)] for x, y in dp([(p['lon'], p['lat']) for p in geom], eps)]
def rings_of(el, eps=0.02):
    if el['type'] == 'way': return [line(el['geometry'], eps)] if 'geometry' in el else []
    return [line(m['geometry'], eps) for m in el.get('members', []) if m.get('role') in ('outer', '') and 'geometry' in m]
def area_km2(r):
    a = 0
    for i in range(len(r)): x1, y1 = r[i - 1]; x2, y2 = r[i]; a += (x1 * KX) * (y2 * KY) - (x2 * KX) * (y1 * KY)
    return abs(a) / 2

out = {'generated': datetime.datetime.utcnow().strftime('%Y-%m-%d'), 'attribution': '© OpenStreetMap contributors (ODbL 1.0)',
       'rivers': [], 'water': [], 'beaches': [], 'protected': [], 'roads': [], 'rail': [], 'stations': [], 'lighthouses': [], 'harbours': []}
for el in data['elements']:
    t = el.get('tags', {}); name = t.get('name:en') or t.get('name') or ''
    if el['type'] == 'node':
        ll = [round(el['lon'], 5), round(el['lat'], 5)]
        if t.get('railway') in ('station', 'halt'): out['stations'].append({'n': name, 'll': ll, 'k': t['railway']})
        elif t.get('man_made') == 'lighthouse': out['lighthouses'].append({'n': name, 'll': ll})
        elif 'harbour' in t or t.get('leisure') == 'marina': out['harbours'].append({'n': name, 'll': ll})
        continue
    if t.get('waterway') in ('river', 'stream', 'canal') and 'geometry' in el:
        out['rivers'].append({'n': name, 'k': t['waterway'], 'pts': line(el['geometry'], 0.02 if t['waterway'] == 'river' else 0.04)})
    elif t.get('natural') == 'water':
        rs = [r for r in rings_of(el) if len(r) >= 4 and area_km2(r) > 0.005]
        if rs: out['water'].append({'n': name, 'k': t.get('water', ''), 'rings': rs})
    elif t.get('natural') == 'beach':
        rs = [r for r in rings_of(el) if len(r) >= 4]
        if rs: out['beaches'].append({'n': name, 'rings': rs})
    elif t.get('boundary') in ('protected_area', 'national_park') or t.get('leisure') == 'nature_reserve':
        rs = [r for r in rings_of(el, 0.06) if len(r) >= 4]
        if rs: out['protected'].append({'n': name, 'k': t.get('protect_class', '') or t.get('leisure', ''), 'rings': rs})
    elif t.get('highway') and 'geometry' in el:
        out['roads'].append({'n': name, 'ref': t.get('ref', ''), 'k': t['highway'], 'pts': line(el['geometry'], 0.02)})
    elif t.get('railway') == 'rail' and 'geometry' in el:
        out['rail'].append({'n': name, 'pts': line(el['geometry'], 0.02)})
    elif t.get('harbour') or t.get('landuse') == 'port':
        rs = rings_of(el)
        if rs and rs[0]: out['harbours'].append({'n': name, 'll': rs[0][0]})

# merge consecutive road/river segments is left to the renderer; just report
for k in ('rivers', 'water', 'beaches', 'protected', 'roads', 'rail', 'stations', 'lighthouses', 'harbours'):
    log(f'{k}: {len(out[k])}')
log('named rivers:', sorted({r['n'] for r in out['rivers'] if r['k'] == 'river' and r['n']}))
log('protected areas:', sorted({p['n'] for p in out['protected'] if p['n']}))
log('roads by class:', {c: sum(1 for r in out['roads'] if r['k'] == c) for c in ('motorway', 'trunk', 'primary', 'secondary', 'tertiary')})
log('road refs:', sorted({r['ref'] for r in out['roads'] if r['ref']})[:40])
log('stations:', sorted({s['n'] for s in out['stations'] if s['n']}))
json.dump(out, open(OUT, 'w'), separators=(',', ':'), ensure_ascii=False)
import os; log('osm.json bytes', os.path.getsize(OUT))
with open(REPORT, 'w') as f: f.write('# osm.json build report\n\n```\n' + '\n'.join(LOG) + '\n```\n')
