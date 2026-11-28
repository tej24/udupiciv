"""Download K-GIS facility points, roads and water bodies for Udupi district → data/kgis.json.

K-GIS (KSRSAC) publishes its departmental layers as public ArcGIS map services with querying enabled.
This script asks each layer for everything inside Udupi's bounding box, keeps what falls inside the
district outline from data/geo.json, and records each feature's name, K-GIS village code and category.

  python scripts/kgis/fetch_kgis.py data/kgis.json build/kgis-report.md

Standard library only. Layers that fail are reported and skipped; the previous file's copy of that
layer is kept, so one slow server doesn't blank a layer.
"""
import json, os, re, sys, time, urllib.parse, urllib.request

OUT = sys.argv[1] if len(sys.argv) > 1 else 'data/kgis.json'
REPORT = sys.argv[2] if len(sys.argv) > 2 else 'build/kgis-report.md'
HOST = 'https://kgis.ksrsac.in/'
BBOX = (74.55, 12.95, 75.25, 13.95)          # Udupi district with a margin
UA = {'User-Agent': 'udupiciv data refresh (github.com/tej24/udupiciv)'}

# key, server, service, layer id, group, label
L = [
    # education
    ('school',      'kgismaps',  'Education/Education_New', 1,  'education', 'School'),
    ('puc',         'kgismaps',  'Education/Education_New', 3,  'education', 'Pre-university college'),
    ('library',     'kgismaps',  'Education/Education_New', 4,  'education', 'Public library'),
    ('university',  'kgismaps',  'Education/Education_New', 7,  'education', 'University'),
    ('engineering', 'kgismaps',  'Education/Education_New', 8,  'education', 'Engineering college'),
    ('degree_govt', 'kgismaps',  'Education/Education_New', 9,  'education', 'Government degree college'),
    ('degree',      'kgismaps',  'Education/Education_New', 10, 'education', 'Degree college'),
    ('polytechnic', 'kgismaps',  'Education/Education_New', 12, 'education', 'Polytechnic'),
    ('anganwadi',   'kgismaps1', 'Health/Anganawadi_2026',  0,  'education', 'Anganwadi'),
    # health
    ('dh',          'kgismaps1', 'Health/Health', 2,  'health', 'District hospital'),
    ('th',          'kgismaps1', 'Health/Health', 3,  'health', 'Taluk hospital'),
    ('chc',         'kgismaps1', 'Health/Health', 4,  'health', 'Community health centre'),
    ('phc',         'kgismaps1', 'Health/Health', 5,  'health', 'Primary health centre'),
    ('subc',        'kgismaps1', 'Health/Health', 6,  'health', 'Health sub-centre'),
    ('hwc',         'kgismaps1', 'Health/Health', 18, 'health', 'Health and wellness centre'),
    ('tertiary',    'kgismaps1', 'Health/Health', 28, 'health', 'Tertiary health centre'),
    ('medcollege',  'kgismaps1', 'Health/Health', 88, 'health', 'Medical college'),
    ('specialty',   'kgismaps1', 'Health/Health', 92, 'health', 'Specialty hospital'),
    ('bloodbank',   'kgismaps1', 'Health/Health', 38, 'health', 'Blood bank'),
    ('ayush',       'kgismaps1', 'Health/Health', 47, 'health', 'Ayurveda dispensary'),
    ('nammaclinic', 'kgismaps1', 'Health/NammaClinic', 0, 'health', 'Namma Clinic'),
    # money
    ('bank_rrb',    'kgismaps', 'Bank/BANK_V3', 1, 'money', 'Regional rural bank'),
    ('bank_pub',    'kgismaps', 'Bank/BANK_V3', 2, 'money', 'Public sector bank'),
    ('bank_pvt',    'kgismaps', 'Bank/BANK_V3', 3, 'money', 'Private bank'),
    ('bank_coop',   'kgismaps', 'Bank/BANK_V3', 4, 'money', 'Co-operative bank'),
    ('atm_coop',    'kgismaps', 'Bank/ATM_V3', 0, 'money', 'ATM (co-operative)'),
    ('atm_pvt',     'kgismaps', 'Bank/ATM_V3', 1, 'money', 'ATM (private)'),
    ('atm_pub',     'kgismaps', 'Bank/ATM_V3', 2, 'money', 'ATM (public sector)'),
    ('atm_rrb',     'kgismaps', 'Bank/ATM_V3', 3, 'money', 'ATM (regional rural)'),
    # safety
    ('police',      'kgismaps', 'Home/Home_Department', 1,  'safety', 'Police station'),
    ('coastal',     'kgismaps', 'Home/Home_Department', 4,  'safety', 'Coastal security police'),
    ('traffic',     'kgismaps', 'Home/Home_Department', 36, 'safety', 'Traffic police station'),
    ('outpost',     'kgismaps', 'Home/Home_Department', 23, 'safety', 'Police outpost'),
    ('fire',        'kgismaps', 'Home/Home_Department', 57, 'safety', 'Fire station'),
    ('flood',       'kgismaps2', 'Flooding/Flooding', 0, 'safety', 'Flood-vulnerable location'),
    # heritage and tourism
    ('monument',    'kgismaps', 'Archaeology/Archeology_V1', 3, 'heritage', 'Protected monument'),
    ('museum',      'kgismaps', 'Archaeology/Archeology_V1', 4, 'heritage', 'Museum'),
    ('heritage',    'kgismaps', 'Archaeology/Archeology_V1', 6, 'heritage', 'Heritage site'),
    ('tourist',     'kgismaps', 'Tourism/Tourism', 7, 'heritage', 'Tourist site'),
    # transport and coast
    ('busstop',     'kgismaps2', 'Transport/Udupi_Busroute_Stops', 0, 'transport', 'Bus stop (Udupi city)'),
    ('ksrtc',       'kgismaps2', 'Transport/Busstops', 0, 'transport', 'KSRTC bus stop'),
    ('busdepot',    'kgismaps2', 'Transport/Depot', 0, 'transport', 'Bus depot'),
    ('rlystation',  'kgismaps1', 'State_Basemap/State_Basemap_Dynamic', 283, 'transport', 'Railway station'),
    ('fishland',    'kgismaps2', 'CRZ/CRZ', 3, 'coast', 'Fish landing centre'),
    ('lighthouse',  'kgismaps2', 'CRZ/CRZ', 2, 'coast', 'Lighthouse'),
    ('ferry',       'kgismaps2', 'CRZ/CRZ', 4, 'coast', 'Ferry'),
    # water and power
    ('dam',         'kgismaps1', 'State_Basemap/State_Basemap_Dynamic', 273, 'water', 'Dam'),
    ('checkdam',    'kgismaps1', 'State_Basemap/State_Basemap_Dynamic', 272, 'water', 'Check dam'),
    ('raingauge',   'kgismaps',  'WR/Water_Resource', 1, 'water', 'Rain gauge station'),
    ('aws',         'kgismaps',  'WR/Water_Resource', 0, 'water', 'Automatic weather station'),
    ('powerstn',    'kgismaps1', 'State_Basemap/State_Basemap_Dynamic', 280, 'water', 'Power station'),
    # lines and areas
    ('busroute',    'kgismaps2', 'Transport/Udupi_Busroute_Stops', 1, 'lines', 'Udupi city bus route'),
    ('rd_nh',       'kgismaps2', 'Transport/Road_Line_2023', 2, 'lines', 'National highway'),
    ('rd_sh',       'kgismaps2', 'Transport/Road_Line_2023', 3, 'lines', 'State highway'),
    ('rd_mdr',      'kgismaps2', 'Transport/Road_Line_2023', 4, 'lines', 'Major district road'),
    ('rd_other',    'kgismaps2', 'Transport/Road_Line_2023', 5, 'lines', 'Other road'),
    ('tank',        'kgismaps',  'Tank/Tanks_38', 0, 'areas', 'Tank'),
    ('lake',        'kgismaps1', 'State_Basemap/State_Basemap_Dynamic', 310, 'areas', 'Tank or lake'),
    ('reservoir',   'kgismaps1', 'State_Basemap/State_Basemap_Dynamic', 313, 'areas', 'Reservoir'),
]

log_lines = []
def log(s):
    print(s, flush=True); log_lines.append(s)

def get(url, data=None, tries=3):
    for i in range(tries):
        try:
            req = urllib.request.Request(url, data=urllib.parse.urlencode(data).encode() if data else None, headers=UA)
            with urllib.request.urlopen(req, timeout=90) as r:
                j = json.load(r)
            if 'error' in j: raise RuntimeError(j['error'].get('message', j['error']))
            return j
        except Exception as e:
            if i == tries - 1: raise
            time.sleep(5 * (i + 1))

# district outline
G = json.load(open('data/geo.json'))
RINGS = G['district']
def inside(x, y):
    c = False
    for ring in RINGS:
        j = len(ring) - 1
        for i in range(len(ring)):
            xi, yi = ring[i]; xj, yj = ring[j]
            if (yi > y) != (yj > y) and x < (xj - xi) * (y - yi) / (yj - yi) + xi: c = not c
            j = i
    return c

NAME_RX = re.compile(r'(facilityname|schname|phcname|stationname|bankname|branchname|atmname|sitename|stopname|stop_name|busstop|name)$', re.I)
SKIP_RX = re.compile(r'(district|taluk|village|hobli|ward|division|circle|zone|region|state|dept|department)', re.I)
def pick(attrs, rx, skip=None):
    for k, v in attrs.items():
        short = k.split('.')[-1]
        if rx.search(short) and not (skip and skip.search(short)) and v not in (None, '', ' '): return str(v).strip()
    return None

def short(k): return k.split('.')[-1].lower()

def r4(v): return round(v, 5)

def fetch_layer(server, service, lid, kind):
    base = f'{HOST}{server}/rest/services/{service}/MapServer/{lid}/query'
    env = {'geometry': ','.join(map(str, BBOX)), 'geometryType': 'esriGeometryEnvelope', 'inSR': '4326', 'spatialRel': 'esriSpatialRelIntersects', 'where': '1=1', 'f': 'json'}
    ids = get(base, {**env, 'returnIdsOnly': 'true'}).get('objectIds') or []
    feats = []
    for i in range(0, len(ids), 300):
        q = {'objectIds': ','.join(map(str, ids[i:i + 300])), 'outFields': '*', 'returnGeometry': 'true', 'outSR': '4326', 'f': 'json'}
        if kind != 'point': q['maxAllowableOffset'] = '0.0002'
        feats += get(base, q).get('features', [])
    return len(ids), feats

def point_rec(f, label):
    g = f.get('geometry') or {}
    if 'x' not in g: return None
    x, y = g['x'], g['y']
    if not inside(x, y): return None
    a = f.get('attributes', {})
    lo = {short(k): v for k, v in a.items()}
    rec = {'x': r4(x), 'y': r4(y), 'n': pick(a, NAME_RX, SKIP_RX) or label}
    v = lo.get('kgisvillageid') or lo.get('kgis_village_id')
    if v not in (None, '', 0): rec['v'] = str(v)
    for k in ('category', 'categoryname', 'healthfacility', 'banktype'):
        if lo.get(k) not in (None, ''): rec['c'] = str(lo[k]).strip(); break
    for k in ('pincode', 'pin_code', 'pin'):
        if lo.get(k) not in (None, '', 0): rec['pin'] = str(lo[k]).strip()[:6]; break
    if lo.get('bedcount') not in (None, '', 0): rec['beds'] = lo['bedcount']
    return rec

def line_rec(f, label, kind):
    g = f.get('geometry') or {}
    parts = g.get('paths') if kind == 'line' else g.get('rings')
    if not parts: return None
    if not any(inside(x, y) for p in parts for x, y in p[::max(1, len(p) // 20)] ): return None
    a = f.get('attributes', {})
    return {'n': pick(a, NAME_RX, SKIP_RX) or label, 'g': [[[r4(x), r4(y)] for x, y in p] for p in parts]}

prev = {}
if os.path.exists(OUT):
    try: prev = json.load(open(OUT)).get('layers', {})
    except Exception: prev = {}

layers, meta = {}, {}
t0 = time.time()
for key, server, service, lid, group, label in L:
    kind = 'line' if group == 'lines' else 'area' if group == 'areas' else 'point'
    t1 = time.time()
    try:
        n, feats = fetch_layer(server, service, lid, kind)
        recs = [r for r in ((point_rec(f, label) if kind == 'point' else line_rec(f, label, kind)) for f in feats) if r]
        layers[key] = recs
        meta[key] = {'label': label, 'group': group, 'kind': kind, 'source': f'{server}/{service}/{lid}', 'in_box': n, 'in_district': len(recs)}
        log(f'  {key:12s} {label:32s} {n:5d} in box, {len(recs):5d} in district ({time.time() - t1:.0f}s)')
    except Exception as e:
        log(f'  {key:12s} FAILED: {e}')
        if key in prev:
            layers[key] = prev[key]; meta[key] = {'label': label, 'group': group, 'kind': kind, 'source': f'{server}/{service}/{lid}', 'kept_previous': True, 'in_district': len(prev[key])}

ok = sum(1 for k in meta if not meta[k].get('kept_previous'))
log(f'{ok} of {len(L)} layers fetched in {time.time() - t0:.0f}s')
if ok == 0 and not prev: sys.exit('K-GIS unreachable: no layers fetched')
if ok == 0: sys.exit('K-GIS unreachable: keeping the previous data/kgis.json')

out = {'generated': time.strftime('%Y-%m-%d'), 'source': 'K-GIS, Karnataka State Remote Sensing Applications Centre (kgis.ksrsac.in)', 'meta': meta, 'layers': layers}
with open(OUT, 'w') as f: json.dump(out, f, separators=(',', ':'), ensure_ascii=False)
os.makedirs(os.path.dirname(REPORT) or '.', exist_ok=True)
with open(REPORT, 'w') as f: f.write('# K-GIS layers\n\n```\n' + '\n'.join(log_lines) + '\n```\n')
log(f'wrote {OUT}: {os.path.getsize(OUT) / 1e6:.2f} MB')
