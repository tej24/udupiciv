"""Sample open land rasters for every hex → data/land.json.

Runs in GitHub Actions (needs internet). Sources:
  * Copernicus DEM GLO-30 (elevation, 30 m)        AWS open data, COG
  * ESA WorldCover 2021 v200 (land cover, 10 m)     AWS open data, COG
  * CHIRPS v2.0 annual precipitation (0.05°)        UCSB Climate Hazards Center
  * ETOPO1 (sea depth, 1 arc-minute)                NOAA via ERDDAP

usage: python fetch_land.py build/hexes.json data/land.json build/land-report.md
"""
import json, math, sys, time, urllib.request, datetime
import numpy as np
import rasterio
from rasterio.enums import Resampling
from rasterio.windows import from_bounds

HEXES, OUT, REPORT = sys.argv[1], sys.argv[2], sys.argv[3]
W, E, S, N = 74.40, 75.50, 12.95, 14.10          # area of interest (lon/lat)
LOG = []
def log(*a):
    s = ' '.join(str(x) for x in a); print(s, flush=True); LOG.append(s)

H = json.load(open(HEXES))
R, KX, KY = H['R_km'], H['kx'], H['ky']
hexes = H['hexes']

# ---- sample lattice inside one pointy-top hexagon (km offsets) ----
step = 0.09
offs = []
for dy in np.arange(-R, R + 1e-9, step):
    for dx in np.arange(-R, R + 1e-9, step):
        if abs(dx) <= math.sqrt(3) / 2 * R and abs(dy) <= R - abs(dx) / math.sqrt(3):
            offs.append((dx, dy))
offs = np.array(offs)
log(f'{len(hexes)} hexes, {len(offs)} sample points per hex')
lon0 = np.array([h['lon'] for h in hexes]); lat0 = np.array([h['lat'] for h in hexes])
# x east, y south (km) → lon/lat
PLON = lon0[:, None] + offs[None, :, 0] / KX
PLAT = lat0[:, None] - offs[None, :, 1] / KY

class Grid:
    """A lon/lat grid covering the area of interest at a fixed resolution."""
    def __init__(self, res, dtype, fill):
        self.res = res
        self.h = int(round((N - S) / res)); self.w = int(round((E - W) / res))
        self.a = np.full((self.h, self.w), fill, dtype=dtype)
        self.filled = np.zeros((self.h, self.w), bool)
    def add(self, url, resampling, nodata=None, retries=3):
        for attempt in range(retries):
            try:
                with rasterio.open(url) as src:
                    b = src.bounds
                    l, r_, bot, top = max(b.left, W), min(b.right, E), max(b.bottom, S), min(b.top, N)
                    if l >= r_ or bot >= top: return False
                    win = from_bounds(l, bot, r_, top, transform=src.transform)
                    oh, ow = int(round((top - bot) / self.res)), int(round((r_ - l) / self.res))
                    d = src.read(1, window=win, out_shape=(oh, ow), resampling=resampling)
                    nd = src.nodata if nodata is None else nodata
                r0, c0 = int(round((N - top) / self.res)), int(round((l - W) / self.res))
                oh, ow = min(oh, self.h - r0), min(ow, self.w - c0)
                d = d[:oh, :ow]
                ok = np.ones_like(d, bool) if nd is None else (d != nd)
                tgt = self.a[r0:r0 + oh, c0:c0 + ow]; tgt[ok] = d[ok]
                self.filled[r0:r0 + oh, c0:c0 + ow] |= ok
                return True
            except rasterio.errors.RasterioIOError as e:
                if 'HTTP response code: 404' in str(e) or 'No such file' in str(e) or 'not recognized' in str(e): return False
                log(f'  retry {attempt + 1} {url}: {e}'); time.sleep(5 * (attempt + 1))
        log(f'  gave up on {url}'); return False
    def sample(self, plon, plat):
        r = np.clip(((N - plat) / self.res).astype(int), 0, self.h - 1)
        c = np.clip(((plon - W) / self.res).astype(int), 0, self.w - 1)
        return self.a[r, c], self.filled[r, c]

land = np.array([h['t'] == 'land' for h in hexes]); ocean = np.array([h['t'] == 'ocean' for h in hexes])
sources = {}

# ---- 1. Copernicus DEM GLO-30 ----
dem = Grid(1 / 3600, np.float32, np.nan)
n = 0
for la in (12, 13, 14):
    for lo in (74, 75):
        name = f'Copernicus_DSM_COG_10_N{la:02d}_00_E{lo:03d}_00_DEM'
        if dem.add(f'/vsicurl/https://copernicus-dem-30m.s3.amazonaws.com/{name}/{name}.tif', Resampling.bilinear): n += 1; log('  DEM tile', name)
log(f'DEM: {n} tiles, {dem.filled.mean():.0%} of area covered')
ev, eok = dem.sample(PLON, PLAT)
ev = np.where(eok, ev, np.nan)
sources['dem'] = {'tiles': n}

# ---- 2. ESA WorldCover 2021 v200 ----
WC = {10: 'tree', 20: 'shrub', 30: 'grass', 40: 'crop', 50: 'built', 60: 'bare', 80: 'water', 90: 'wetland', 95: 'mangrove'}
wc = Grid(1 / 1200, np.uint8, 0)
n = 0
for tile in ('N12E072', 'N12E075'):
    if wc.add(f'/vsicurl/https://esa-worldcover.s3.eu-central-1.amazonaws.com/v200/2021/map/ESA_WorldCover_10m_2021_v200_{tile}_Map.tif', Resampling.mode, nodata=0): n += 1; log('  WorldCover tile', tile)
log(f'WorldCover: {n} tiles, {wc.filled.mean():.0%} of area covered')
cv, cok = wc.sample(PLON, PLAT)
sources['worldcover'] = {'tiles': n}

# ---- 3. CHIRPS annual precipitation, 10-year mean ----
years, rain_sum = [], None
rg = Grid(0.05, np.float32, np.nan)
for y in range(2014, 2024):
    g = Grid(0.05, np.float32, np.nan)
    if g.add(f'/vsicurl/https://data.chc.ucsb.edu/products/CHIRPS-2.0/global_annual/tifs/chirps-v2.0.{y}.tif', Resampling.nearest, nodata=-9999):
        years.append(y); rain_sum = g.a.copy() if rain_sum is None else rain_sum + g.a
log(f'CHIRPS: years {years}')
rain = None
if years:
    rg.a = rain_sum / len(years); rg.filled[:] = ~np.isnan(rg.a)
    # bilinear-ish: average the CHIRPS cells under each hex's sample points
    rv, rok = rg.sample(PLON, PLAT)
    rain = np.where(rok, rv, np.nan)
sources['chirps'] = {'years': years}

# ---- 4. ETOPO1 sea depth via ERDDAP ----
depth = {}
try:
    url = f'https://coastwatch.pfeg.noaa.gov/erddap/griddap/etopo180.json?altitude%5B({S}):1:({N})%5D%5B({W}):1:({E})%5D'
    with urllib.request.urlopen(url, timeout=120) as r: rows = json.load(r)['table']['rows']
    et = np.array([[a, b, c] for a, b, c in rows], float)
    from scipy.spatial import cKDTree
    tree = cKDTree(et[:, :2])
    for k in np.where(ocean)[0]:
        _, idx = tree.query([lat0[k], lon0[k]])
        depth[f"{hexes[k]['i']},{hexes[k]['j']}"] = int(round(et[idx, 2]))
    log(f'ETOPO1: {len(rows)} cells, {len(depth)} ocean hexes')
except Exception as e:
    log('ETOPO1 failed:', e)
sources['etopo'] = {'ocean_hexes': len(depth)}

# ---- per-hex summaries ----
FIELDS = ['elev', 'elev_min', 'elev_max', 'rain'] + [WC[k] for k in WC]
out = {}
for k in np.where(land)[0]:
    e = ev[k]; e = e[~np.isnan(e)]
    c = cv[k][cok[k]]
    shares = [int(round(100 * np.mean(c == code))) if len(c) else 0 for code in WC]
    r = rain[k] if rain is not None else np.array([np.nan]); r = r[~np.isnan(r)]
    out[f"{hexes[k]['i']},{hexes[k]['j']}"] = [
        int(round(e.mean())) if len(e) else None, int(round(e.min())) if len(e) else None, int(round(e.max())) if len(e) else None,
        int(round(r.mean())) if len(r) else None] + shares

# district-wide land cover (all land samples)
allc = cv[land][cok[land]]
district = {WC[k]: round(100 * float(np.mean(allc == k)), 1) for k in WC}
alle = ev[land]; alle = alle[~np.isnan(alle)]
summary = {'land_cover_pct': district, 'elev_max_m': int(alle.max()) if len(alle) else None, 'elev_mean_m': int(alle.mean()) if len(alle) else None,
           'rain_mean_mm': int(np.nanmean(rain[land])) if rain is not None else None}
res = {'generated': datetime.datetime.utcnow().strftime('%Y-%m-%d'), 'fields': FIELDS, 'summary': summary, 'sources': sources, 'hex': out, 'depth': depth}
json.dump(res, open(OUT, 'w'), separators=(',', ':'))
log('summary', json.dumps(summary))
with open(REPORT, 'w') as f:
    f.write('# land.json build report\n\n```\n' + '\n'.join(LOG) + '\n```\n')
missing = [s for s, ok in (('dem', sources['dem']['tiles']), ('worldcover', sources['worldcover']['tiles']), ('chirps', len(years))) if not ok]
if missing: log('MISSING SOURCES:', missing); sys.exit(1)
