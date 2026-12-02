# udupiciv: Udupi district as a strategy game

An interactive, Civilization-style hex map of **Udupi district, Karnataka, India**. It's built from the official **Census of India 2011** village and town tables and from **KGIS** (Karnataka Geographic Information System) boundaries.

Inspired by Andrej Karpathy's [usaciv](https://karpathy.ai/usaciv/), which does the same for the United States.

**Live site:** https://tej24.github.io/udupiciv/

## What's on the map

- **About 1,700 hexes**, each about 2.1 km², from the Arabian Sea to the Western Ghats. Each hex takes the census village under its centre.
- **Top bar of district totals:** population, households, urban share, literacy, sex ratio, workers and farm work. Click one for a report by taluk, with the highest and lowest places.
- **Lenses** in five groups. The four main ones are buttons; the rest are under *More lenses*, and <kbd>L</kbd> cycles through them all:

| Group | Lens | What it shows | Source |
|---|---|---|---|
| Land | Terrain | Coastal plain, laterite plateau, plantations, hills, Western Ghats, estuaries, built-up, dense forest | Copernicus DEM + ESA WorldCover |
| Land | Relief | Mean elevation per hex; sea shaded by depth | Copernicus DEM GLO-30, ETOPO1 |
| Land | Rainfall | Normal annual rainfall: KSNDMC taluk normals, with the pattern inside each taluk from CHIRPS v3 | KSNDMC + CHIRPS |
| Land | Rain 2025 | 2025 rainfall against normal, by taluk | KSNDMC |
| Land | Land cover / Tree cover / Built-up | Satellite land cover at 10 m | ESA WorldCover 2021 |
| Land | Forest land | Forest in the 2009 village land records | Census 2011 Village Directory |
| People | Density / Literacy / Sex ratio | By village | Census 2011 + KGIS |
| People | Mother tongue | Largest mother-tongue group in each 2011 taluk | Census 2011 C-16 |
| People | Density 2025 / Growth | 2011 census carried forward to 2025 with WorldPop's pattern and growth | Census 2011 + WorldPop R2025A (estimate) |
| Daily life | Village services | How many of 10 core services each village has | Census 2011 Village Directory |
| Daily life | Secondary school / Health centre / Bank | In the village, or the nearest one's distance band | Census 2011 Village Directory |
| Work & farms | Farm work | Cultivators + agricultural labourers as a share of workers | Census 2011 |
| Work & farms | Irrigation / Farmland | Irrigated share of sown land; sown share of village area (2009) | Census 2011 Village Directory |
| Daily life | Health centre / High school / Bank branch / Bus stop / Police station distance | Straight-line distance from each hex to the nearest one | K-GIS facility points |
| Civic | Panchayats / Constituencies / Taluks | 156 gram panchayats, 5 assembly seats, 7 taluks | KGIS |

- **Map layers** from OpenStreetMap: rivers and streams, lakes and estuaries, NH 66 / NH 169A and state highways down to tertiary roads, the Konkan Railway with its stations, lighthouses, and the Mookambika Wildlife Sanctuary boundary.
- **Search** (<kbd>/</kbd> or <kbd>Ctrl K</kbd>): every village, town, gram panchayat, hobli, taluk, constituency and landmark.
- **Inspector:** click a hex for the village under it, with its gram panchayat, hobli, taluk, assembly and Lok Sabha seat and full 2011 census record, plus its services (schools, health, banks, post, bus, rail, ration shop, anganwadi, library, internet), drinking water, power, nearest town and 2009 land use. Panchayats, taluks, hoblis and constituencies get their own summaries.
- **Facilities:** about 14,000 K-GIS points (schools, anganwadis, colleges, hospitals and health centres, banks, ATMs, police and fire stations, bus stops, railway stations, fish landing centres, tourist and heritage sites, check dams, tanks). They show as coloured dots from district zoom, with names at street zoom, are listed in the Inspector for each hex with the nearest of each kind, and are searchable by name.
- **Language & faith:** mother tongue and religion by 2011 taluk (Census C-16 and C-01); religion for each town in the Inspector. No lens maps where any one community lives.
- **Shareable links:** the address keeps the lens, view and selection, for example `#lens=literacy&at=42.5,20.6,18&u=608681`. **Share** copies it.
- **Minimap**, **Layers** menu (rivers, water, roads, railway, protected areas, banners, resources, village, taluk and ward borders, hex outlines) and keyboard shortcuts (<kbd>?</kbd>).
- **Almanac:** every source with what it's used for and its caveats, generated from `data/sources.json`.
- **Census explorer:** filter and sort all 259 villages, towns and city outgrowths.
- **Cities and wonders:** Civ-style banners with yields for places such as Udupi, Manipal, Malpe, Kollur and Padubidri.

## Key figures (Census 2011)

| | |
|---|---|
| Population | 11,77,361 |
| Households | 2,53,078 |
| Urban share | 28.4% |
| Sex ratio | 1,094 females per 1,000 males |
| Literacy (age 7+) | 86.24% |
| Scheduled Castes / Tribes | 6.41% / 4.49% |
| Workers in farming | 24.7% |

Population of today's taluks, rebuilt by adding up the 2011 villages inside each KGIS boundary:

| Taluk | People | per km² |
|---|---:|---:|
| Kundapura | 2,62,430 | 295 |
| Udupi | 2,53,675 | 813 |
| Karkala | 1,80,428 | 250 |
| Brahmavara | 1,74,072 | 434 |
| Kapu | 1,35,052 | 612 |
| Bainduru | 1,25,041 | 217 |
| Hebri | 46,663 | 104 |

## How accurate is it?

**Exact, from the source:**
- Every village, census town and statutory town count matches the District Census Handbook.
- I extracted the village figures twice with independent PDF parsers, and they agree on population and households for all 249 villages and census towns.
- Every row passes the census's own checks: males + females = total, and workers + non-workers = total.
- The district totals match the published figures exactly.
- All boundaries are KGIS polygons, simplified to 35–60 m.

**Rebuilt (small error):**
- **Taluk and constituency populations:** 2011 villages added up inside today's boundaries. A village that crosses a line is split by where its hexes fall, likely within 1–2%.
- **Hexes:** each one shares its village's count evenly across the village's area.

**Measured open data (phase 2):**
- **Elevation:** Copernicus DEM, sampled on a 90 m lattice inside each hex. The district's highest hex point is 1,498 m.
- **Land cover:** ESA WorldCover. It counts coconut, areca and cashew plantations as trees, so tree cover (84%) reads higher than recorded forest cover.
- **Rainfall:** CHIRPS v3, 2015–2024. It ranges from 4,068 mm at the coast to 7,664 mm towards the Ghats; the hex average of 5,733 mm is above the official 4,285 mm normal.
- **Sea depth:** ETOPO1.
- **Rivers, roads and railway:** OpenStreetMap.

**Phase 3 additions:**
- **Village Directory:** all 233 villages and 122 columns. Every row matches the census tables on population, households and area, and every village's land-use categories and irrigation sources add up.
- **Census spreadsheet cross-check:** the official village census spreadsheet agrees with the PDF parse on 11 fields for all 233 villages.
- **Rainfall calibration:** CHIRPS alone reads 8–64% above KSNDMC's gauge normals here. The Rainfall lens is scaled so each taluk's average equals its official normal (district normal 4,535 mm), and keeps CHIRPS only for the pattern inside each taluk.
- **WorldPop:** raw WorldPop puts 1.7–3× the census population in each taluk (2.97 million against 1.18 million counted). The 2025 estimate (about 12.6 lakh) is each taluk's 2011 census count grown by WorldPop's 2015–2025 change, with WorldPop's map deciding where inside the taluk people live. It leaves out 2011–2015 growth, so it is probably a little low.

**Still hand-placed (illustrative):**
- City banner positions and yields (a game-style score).
- Typical-terrain resource icons (named resource sites are real places).
- Approximate rings for Someshwara Wildlife Sanctuary and the Kudremukh National Park edge, which aren't in OpenStreetMap.

The census is from 2011, because India's 2021 census hasn't been published yet. Constituency figures are residents, not electors.

## Data sources

- **Census of India 2011, District Census Handbook, Udupi, Part XII-B:** the village and town Primary Census Abstract, from the Directorate of Census Operations, Karnataka.
- **KGIS (Karnataka Geographic Information System), Government of Karnataka:**
  - district, taluk, hobli, village, gram panchayat, Udupi CMC ward, assembly constituency and parliamentary constituency shapefiles (WGS 84 / UTM 43N)
  - villages joined to the census by their LGD village code
- **Census 2011 District Census Handbook, Part XII-A (Village & Town Directory)**: village amenities and 2009 land use.
- **Census 2011 tables C-01 and C-16**: religion and mother tongue.
- **KSNDMC**: taluk rainfall normals and 2025 rainfall.
- **K-GIS (KSRSAC) departmental map services**: facility points. K-GIS refuses GitHub's servers, so `data/kgis.json` is refreshed by pasting `scripts/kgis/fetch_kgis.browser.js` into the developer console on a K-GIS page in a browser in India.
- **WorldPop Global2 R2025A** (CC BY 4.0): modelled 2015 and 2025 population.
- **Copernicus DEM GLO-30** (ESA / Copernicus, AWS Open Data): elevation.
- **ESA WorldCover 2021 v200** (ESA, CC BY 4.0): land cover.
- **CHIRPS v3.0** (Climate Hazards Center, UC Santa Barbara): annual rainfall, 2015–2024.
- **ETOPO1** (NOAA NCEI, via ERDDAP): sea depth.
- **OpenStreetMap** (© OpenStreetMap contributors, ODbL 1.0): rivers, water, roads, railway, stations, protected areas.
- **District profile (DIC Udupi):** normal rainfall and the UPCL plant's capacity.
- **Udupi district website / Wikipedia:** coastline length.

The census and KGIS data belong to the Government of India and the Government of Karnataka respectively. This project redistributes only derived, simplified figures and geometry, with attribution. Please check their terms before reusing the data elsewhere.

## Repository layout

```
index.html              page shell
css/app.css             styles
js/
  main.js               entry point: loads data, wires the UI
  world.js              builds the hex world from KGIS geometry + census units
  lenses.js             lens colours and legends
  render.js             canvas renderer and map layers
  urlstate.js           view <-> URL hash (shareable links)
  util.js               projection, geometry, formatting
  ui/inspector.js       Inspector panel
  ui/search.js          search box
  ui/minimap.js         minimap
  ui/modal.js           Almanac, help and stat reports
data/
  geo.json              KGIS boundaries: district, taluks, hoblis, villages, panchayats, wards, constituencies
  units.json            Census 2011 records for 259 villages, towns and outgrowths
  curated.json          hand-curated layers (rivers, highway, protected areas, landmarks), marked as such
  sources.json          every source, what it feeds and its caveats (drives the Almanac)
  land.json             per-hex elevation, land cover, rainfall and sea depth (built by the data workflow)
  osm.json              OpenStreetMap rivers, water, roads, railway, stations, protected areas (data workflow)
  vd.json               Village Directory: services, water, power, nearest town, land use (233 villages)
  culture.json          religion (C-01) and mother tongue (C-16) by 2011 taluk and town
  rain2025.json         KSNDMC normals and 2025 rainfall by taluk and hobli
  kgis.json             K-GIS facility points: [lon, lat, name, K-GIS village id, category, PIN, extra] per layer
  reports/              build logs from the last data refresh
scripts/
  check.mjs             CI checks: syntax, data shape, census totals, hex totals
  build_all.sh          rebuilds data/ from the source files, then runs the checks
  parse_census.py       census PDF → census.json, with integrity checks
  shp.py                minimal shapefile/DBF reader + UTM 43N → lat/lon (no GIS libraries)
  geo.py, geo2.py       KGIS shapefiles → data/geo.json and data/units.json
  hexes.mjs             exports the hex grid for the land pipeline
  land/fetch_land.py    Copernicus DEM, ESA WorldCover, CHIRPS, ETOPO1 → data/land.json (one step per source)
  land/fetch_osm.py     OpenStreetMap via Overpass → data/osm.json
  census/parse_vd.py    Village Directory PDF → build/vd.json (handles split codes and numbers)
  census/build_phase3.py  data/vd.json, data/culture.json, data/rain2025.json
.github/workflows/pages.yml   check on every push and pull request; deploy main to GitHub Pages
.github/workflows/data.yml    refresh the open land data monthly (or on demand), check, commit, redeploy
```

## Checks

`node scripts/check.mjs` (Node 20+, no dependencies) runs the checks. It builds the same hex world the browser builds and confirms:
- the district totals (11,77,361 people, 2,53,078 households) and 86.24% literacy;
- that every person lands in a hex;
- that Karkala assembly seat equals the old Karkala block.

With the land data present, it also checks:
- every land hex has measured elevation and land cover;
- the highest point is in a plausible Western Ghats range;
- rainfall stays within 2,000–9,000 mm;
- OpenStreetMap still has the main rivers, NH 66 and the Udupi and Kundapura stations.

GitHub Actions runs it on every push and pull request, and deploys only if it passes.

## Open data refresh

`.github/workflows/data.yml` runs monthly and on demand (Actions → Refresh open data → Run workflow). Each source is its own step, so a slow or broken source is easy to spot. Rainfall and sea depth are allowed to fail without blocking the rest. The workflow commits `data/land.json`, `data/osm.json` and the build reports, runs the checks, and redeploys the site.

## Rebuilding the data

The source files aren't committed because they're large. To rebuild, put them in `source/` like this:

```
source/
  UDUPI_CENSUS.pdf                  District Census Handbook 2011, Part XII-B
  District/District.{shp,shx,dbf}   KGIS district boundaries (state-wide)
  Taluk/Taluk.{shp,shx,dbf}         KGIS taluk boundaries (state-wide)
  Hobli/Hobli.{shp,shx,dbf}         KGIS hoblis, Udupi
  Village/Village.{shp,shx,dbf}     KGIS villages, Udupi
  GramPanchayat/GramPanchayat.{shp,shx,dbf}
  UdupiWards/UdupiWards.{shp,shx,dbf}
  AC_Boundary_SHP/AC_Boundary.{shp,shx,dbf}
  PC_Boundary_SHP/PC_Boundary.{shp,shx,dbf}
```

Then run:

```bash
pip install pypdf
./scripts/build_all.sh
```

It reproduces `data/geo.json` and `data/units.json` byte for byte from the original files. It stops if the census rows fail their consistency checks or if the district total isn't 11,77,361.

## Running locally

`index.html` loads ES modules and `data/*.json` with `fetch`, so open it through a local web server rather than as a file:

```bash
python3 -m http.server 8000
# then open http://localhost:8000
```

## Hosting

GitHub Actions deploys the site to **GitHub Pages** (free for public repos) on every push to `main`, after the checks pass. One-time setup: **Settings → Pages → Build and deployment → Source: GitHub Actions**.

The site is plain static files, so any static host works too (Netlify, Cloudflare Pages, Vercel): serve the repo root.

## Roadmap

1. **Foundation (done):** modules, checks and deploy, search, minimap, shareable links, layers, Almanac.
2. **Real land (done):** Copernicus 30 m elevation, ESA WorldCover land cover, CHIRPS rainfall, ETOPO1 sea depth, OpenStreetMap rivers, roads and Konkan Railway, refreshed monthly in CI.
3. **People and homes (done, except household amenities):** Village Directory services and land use, religion and mother tongue, KSNDMC rainfall, WorldPop 2025 estimates. Household amenities still need the Census Houselisting tables.
4. **Economy and yields:** district GDP by sector, fish landings, crops, power and industry.
5. **Services and culture:** schools, health centres, banks, temples and heritage, tourism, hazards.
6. **Advisors and views:** dashboards, a city view for each town, a village and panchayat explorer with charts.

## Credits

Built by [Thejus R Acharya](https://github.com/tej24). Inspired by [karpathy.ai/usaciv](https://karpathy.ai/usaciv/).
