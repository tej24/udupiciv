"""Sample open land rasters for every hex → data/land.json.

Runs in GitHub Actions (needs internet), one source per step so slow sources are easy to spot:
  python fetch_land.py dem        Copernicus DEM GLO-30 (elevation, 30 m)          AWS open data
  python fetch_land.py cover      ESA WorldCover 2021 v200 (land cover, 10 m)     AWS open data
  python fetch_land.py rain       CHIRPS v2.0 annual precipitation (0.05°)        UCSB Climate Hazards Center
  python fetch_land.py depth      ETOPO1 sea depth (1 arc-minute)                 NOAA via ERDDAP
  python fetch_land.py combine    → data/land.json + build/land-report.md
Each step writes build/<step>.npz; files are downloaded whole with curl into build/cache/.
"""
import json, math, os, sys, time, subprocess, datetime
import numpy as np

STEP = sys.argv[1]
B = 'build'; CACHE = f'{B}/cache'; os.makedirs(CACHE, exist_ok=True)
W, E, S, N = 74.40, 75.50, 12.95, 14.10
H = json.load(open(f'{B}/hexes.json'))
R, KX, KY = H['R_km'], H['kx'], H['ky']
hexes = H['hexes']
lon0 = np.array([h['lon'] for h in hexes]); lat0 = np.array([h['lat'] for h in hexes])
land = np.array([h['t'] == 'land' for h in hexes]); ocean = np.array([h['t'] == 'ocean' for h in hexes])

def log(*a):
    s = ' '.join(str(x) for x in a); print(s, flush=True)
    with open(f'{B}/land-log.txt', 'a') as f: f.write(s + '\n')

def lattice(step):
    o = []
    for dy in np.arange(-R, R + 1e-9, step):
        for dx in np.arange(-R, R + 1e-9, step):
            if abs(dx) <= math.sqrt(3) / 2 * R and abs(dy) <= R - abs(dx) / math.sqrt(3): o.append((dx, dy))
    o = np.array(o)
    return lon0[:, None] + o[None, :, 0] / KX, lat0[:, None] - o[None, :, 1] / KY

def download(url, name):
    path = f'{CACHE}/{name}'
    if os.path.exists(path) and os.path.getsize(path) > 0: return path
    t = time.time()
    r = subprocess.run(['curl', '-fsSL', '--retry', '3', '--retry-delay', '5', '--connect-timeout', '30', '--max-time', '180', '-o', path, url])
    if r.returncode != 0:
        if os.path.exists(path): os.remove(path)
        log(f'  not available ({r.returncode}): {url}'); return None
    log(f'  downloaded {name}: {os.path.getsize(path) / 1e6:.1f} MB in {time.time() - t:.0f}s'); return path

def sample_tiles(paths, plon, plat, fill, nodata=None):
    """Sample many lon/lat points from a set of GeoTIFFs (each point read from the tile that holds it)."""
    import rasterio
    from rasterio.windows import from_bounds
    out = np.full(plon.shape, fill, dtype=float); got = np.zeros(plon.shape, bool)
    for p in paths:
        with rasterio.open(p) as src:
            b = src.bounds
            l, r_, bot, top = max(b.left, W), min(b.right, E), max(b.bottom, S), min(b.top, N)
            if l >= r_ or bot >= top: continue
            from rasterio.windows import Window
            w0 = from_bounds(l, bot, r_, top, transform=src.transform)
            win = Window(math.floor(w0.col_off), math.floor(w0.row_off), math.ceil(w0.width) + 1, math.ceil(w0.height) + 1).intersection(Window(0, 0, src.width, src.height))
            d = src.read(1, window=win)
            T = src.window_transform(win)
            nd = src.nodata if nodata is None else nodata
            m = (plon >= l) & (plon < r_) & (plat > bot) & (plat <= top) & ~got
            c = ((plon[m] - T.c) / T.a).astype(int); rr = ((plat[m] - T.f) / T.e).astype(int)
            ok = (c >= 0) & (c < d.shape[1]) & (rr >= 0) & (rr < d.shape[0])
            v = np.full(c.shape, fill, float); v[ok] = d[rr[ok], c[ok]]
            if nd is not None: ok &= v != nd
            sub = out[m]; sub[ok] = v[ok]; out[m] = sub
            g = got[m]; g[ok] = True; got[m] = g
            log(f'  sampled {os.path.basename(p)}: {ok.sum()} points')
    return out, got

t0 = time.time()
if STEP == 'dem':
    paths = []
    for la in (12, 13, 14):
        for lo in (74, 75):
            name = f'Copernicus_DSM_COG_10_N{la:02d}_00_E{lo:03d}_00_DEM'
            p = download(f'https://copernicus-dem-30m.s3.amazonaws.com/{name}/{name}.tif', name + '.tif')
            if p: paths.append(p)
    plon, plat = lattice(0.09)
    v, ok = sample_tiles(paths, plon, plat, np.nan)
    v[~ok] = np.nan
    np.savez_compressed(f'{B}/dem.npz', v=v.astype(np.float32), tiles=len(paths))
    if not paths: sys.exit('no DEM tiles')

elif STEP == 'cover':
    paths = []
    for tile in ('N12E072', 'N12E075'):
        p = download(f'https://esa-worldcover.s3.eu-central-1.amazonaws.com/v200/2021/map/ESA_WorldCover_10m_2021_v200_{tile}_Map.tif', f'wc_{tile}.tif')
        if p: paths.append(p)
    plon, plat = lattice(0.06)
    v, ok = sample_tiles(paths, plon, plat, 0, nodata=0)
    np.savez_compressed(f'{B}/cover.npz', v=v.astype(np.uint8), tiles=len(paths))
    if not paths: sys.exit('no WorldCover tiles')

elif STEP == 'rain':
    plon, plat = lattice(0.3)
    acc, years, version = None, [], 'CHIRPS v3.0'
    for y in range(2015, 2025):
        p = download(f'https://data.chc.ucsb.edu/products/CHIRPS/v3.0/annual/global/tifs/chirps-v3.0.{y}.tif', f'chirps3_{y}.tif')
        if not p: continue
        v, ok = sample_tiles([p], plon, plat, np.nan, nodata=-9999)
        v[~ok | (v < 0)] = np.nan
        acc = v if acc is None else acc + v; years.append(y)
        os.remove(p)   # global files are large; keep the runner's disk free
    if not years:
        # fallback: CHIRPS v2.0 annual subset from NOAA ERDDAP
        import urllib.request
        from scipy.spatial import cKDTree
        version = 'CHIRPS v2.0 (NOAA ERDDAP)'
        url = f'https://coastwatch.pfeg.noaa.gov/erddap/griddap/chirps20GlobalAnnualP05.json?precip%5B(2014-01-01):1:(2023-01-01)%5D%5B({S}):1:({N})%5D%5B({W}):1:({E})%5D'
        with urllib.request.urlopen(url, timeout=300) as r: rows = json.load(r)['table']['rows']
        cells = {}
        for t, la, lo, pr in rows:
            if pr is None: continue
            cells.setdefault((la, lo), []).append(pr); years.append(int(t[:4]))
        years = sorted(set(years))
        pts = np.array(list(cells)); vals = np.array([np.mean(v) for v in cells.values()])
        _, idx = cKDTree(pts).query(np.c_[plat.ravel(), plon.ravel()])
        acc = vals[idx].reshape(plat.shape) * len(years)
        log(f'  ERDDAP CHIRPS v2: {len(rows)} rows, years {years}')
    log(f'  {version}: years {years}')
    np.savez_compressed(f'{B}/rain.npz', v=(acc / len(years)).astype(np.float32) if years else np.zeros(0), years=np.array(years), version=version)
    if not years: sys.exit('no CHIRPS years')

elif STEP == 'depth':
    import urllib.request
    from scipy.spatial import cKDTree
    url = f'https://coastwatch.pfeg.noaa.gov/erddap/griddap/etopo180.json?altitude%5B({S}):1:({N})%5D%5B({W}):1:({E})%5D'
    with urllib.request.urlopen(url, timeout=180) as r: rows = json.load(r)['table']['rows']
    et = np.array(rows, float)
    _, idx = cKDTree(et[:, :2]).query(np.c_[lat0, lon0])
    np.savez_compressed(f'{B}/depth.npz', v=et[idx, 2].astype(np.float32))
    log(f'  ETOPO1: {len(rows)} cells')

elif STEP == 'pop':
    # WorldPop Global2 R2025A, constrained 100 m: estimated residents per cell, 2015 and 2025.
    # Each 100 m cell is added to the hex whose centre is nearest, so hex totals are exact sums.
    import rasterio
    from rasterio.windows import from_bounds, Window
    from scipy.spatial import cKDTree
    hx = np.c_[(lon0 - W) * KX, (N - lat0) * KY]
    tree = cKDTree(hx)
    res = {}
    for year in (2015, 2025):
        url = f'https://data.worldpop.org/GIS/Population/Global_2015_2030/R2025A/{year}/IND/v1/100m/constrained/ind_pop_{year}_CN_100m_R2025A_v1.tif'
        try:
            t1 = time.time()
            # the WorldPop server refuses range requests, so download the whole India file, read our window, delete it
            p = f'{CACHE}/worldpop_{year}.tif'
            r = subprocess.run(['curl', '-fsSL', '--retry', '3', '--retry-delay', '10', '--connect-timeout', '60', '--max-time', '1200', '-o', p, url])
            if r.returncode != 0: raise RuntimeError(f'curl exit {r.returncode}')
            log(f'  downloaded WorldPop {year}: {os.path.getsize(p) / 1e6:.0f} MB in {time.time() - t1:.0f}s')
            with rasterio.open(p) as src:
                w0 = from_bounds(W, S, E, N, transform=src.transform)
                win = Window(math.floor(w0.col_off), math.floor(w0.row_off), math.ceil(w0.width) + 1, math.ceil(w0.height) + 1)
                d = src.read(1, window=win).astype(np.float64); T = src.window_transform(win); nd = src.nodata
            if nd is not None: d[d == nd] = 0
            d[~np.isfinite(d) | (d < 0)] = 0
            rr, cc = np.nonzero(d)
            lon = T.c + (cc + .5) * T.a; lat = T.f + (rr + .5) * T.e
            _, idx = tree.query(np.c_[(lon - W) * KX, (N - lat) * KY])
            res[year] = np.bincount(idx, weights=d[rr, cc], minlength=len(hexes))
            os.remove(p)
            log(f'  WorldPop {year}: {res[year][land].sum():,.0f} people in land hexes ({time.time() - t1:.0f}s)')
        except Exception as e:
            log(f'  WorldPop {year} failed: {e}')
    if not res: sys.exit('no WorldPop years')
    np.savez_compressed(f'{B}/pop.npz', **{f'y{k}': v.astype(np.float32) for k, v in res.items()})

elif STEP == 'combine':
    WC = {10: 'tree', 20: 'shrub', 30: 'grass', 40: 'crop', 50: 'built', 60: 'bare', 80: 'water', 90: 'wetland', 95: 'mangrove'}
    load = lambda n: np.load(f'{B}/{n}.npz') if os.path.exists(f'{B}/{n}.npz') else None
    dem, cov, rain, dep, pop = load('dem'), load('cover'), load('rain'), load('depth'), load('pop')
    FIELDS = ['elev', 'elev_min', 'elev_max', 'rain'] + list(WC.values()) + ['pop2015', 'pop2025']
    out, depth = {}, {}
    for k in range(len(hexes)):
        key = f"{hexes[k]['i']},{hexes[k]['j']}"
        if land[k]:
            e = dem['v'][k] if dem is not None else np.array([]); e = e[~np.isnan(e)]
            c = cov['v'][k] if cov is not None else np.array([]); c = c[c > 0]
            r = rain['v'][k] if rain is not None and rain['v'].size else np.array([]); r = r[~np.isnan(r)]
            out[key] = [int(round(e.mean())) if e.size else None, int(round(e.min())) if e.size else None, int(round(e.max())) if e.size else None,
                        int(round(r.mean())) if r.size else None] + [int(round(100 * np.mean(c == code))) if c.size else 0 for code in WC] + \
                       [round(float(pop[f'y{y}'][k]), 1) if pop is not None and f'y{y}' in pop else None for y in (2015, 2025)]
        elif ocean[k] and dep is not None:
            depth[key] = int(round(float(dep['v'][k])))
    summary = {}
    if cov is not None:
        allc = cov['v'][land]; allc = allc[allc > 0]
        summary['land_cover_pct'] = {n: round(100 * float(np.mean(allc == c)), 1) for c, n in WC.items()}
    if dem is not None:
        alle = dem['v'][land]; alle = alle[~np.isnan(alle)]
        summary.update(elev_max_m=int(alle.max()), elev_mean_m=int(alle.mean()), elev_median_m=int(np.median(alle)))
    if rain is not None and rain['v'].size:
        summary['rain_mean_mm'] = int(np.nanmean(rain['v'][land])); summary['rain_min_hex_mm'] = int(np.nanmin(np.nanmean(rain['v'][land], 1))); summary['rain_max_hex_mm'] = int(np.nanmax(np.nanmean(rain['v'][land], 1)))
    if pop is not None:
        for y in (2015, 2025):
            if f'y{y}' in pop: summary[f'worldpop_{y}'] = int(pop[f'y{y}'][land].sum())
    sources = {'worldpop_years': [y for y in (2015, 2025) if pop is not None and f'y{y}' in pop], 'dem_tiles': int(dem['tiles']) if dem is not None else 0, 'worldcover_tiles': int(cov['tiles']) if cov is not None else 0,
               'chirps_years': [int(y) for y in rain['years']] if rain is not None else [], 'chirps_version': str(rain['version']) if rain is not None and 'version' in rain else None, 'etopo': dep is not None}
    res = {'generated': datetime.datetime.utcnow().strftime('%Y-%m-%d'), 'fields': FIELDS, 'summary': summary, 'sources': sources, 'hex': out, 'depth': depth}
    # keep last month's values for any source that failed this time
    try:
        old = json.load(open('data/land.json')); oi = {f: i for i, f in enumerate(old['fields'])}
        kept = []
        for f in FIELDS:
            if f not in oi: continue
            j = FIELDS.index(f)
            n = 0
            for key, rec in out.items():
                if rec[j] is None and key in old['hex'] and old['hex'][key][oi[f]] is not None: rec[j] = old['hex'][key][oi[f]]; n += 1
            if n: kept.append(f'{f} ({n} hexes)')
        if not depth and old.get('depth'): depth = old['depth']; kept.append('depth')
        for k in ('chirps_years', 'chirps_version', 'worldpop_years'):
            if not sources.get(k) and old['sources'].get(k): sources[k] = old['sources'][k]
        for k, v in old.get('summary', {}).items(): summary.setdefault(k, v)
        if kept: log('kept previous values for: ' + ', '.join(kept)); sources['carried_over'] = kept
    except FileNotFoundError: pass
    res = {'generated': datetime.datetime.utcnow().strftime('%Y-%m-%d'), 'fields': FIELDS, 'summary': summary, 'sources': sources, 'hex': out, 'depth': depth}
    json.dump(res, open('data/land.json', 'w'), separators=(',', ':'))
    log('summary', json.dumps(summary)); log('sources', json.dumps(sources))
    with open(f'{B}/land-report.md', 'w') as f: f.write('# land.json build report\n\n```\n' + open(f'{B}/land-log.txt').read() + '```\n')
log(f'{STEP} done in {time.time() - t0:.0f}s')
