# udupiciv: Udupi district as a strategy game

An interactive, Civilization-style hex map of **Udupi district, Karnataka, India**. It's built from the official **Census of India 2011** village and town tables and from **KGIS** (Karnataka Geographic Information System) boundaries.

Inspired by Andrej Karpathy's [usaciv](https://karpathy.ai/usaciv/), which does the same for the United States.

**Live site:** https://tej24.github.io/udupiciv/

## What's on the map

- **About 1,700 hexes**, each about 2.1 km², from the Arabian Sea to the Western Ghats.
- **Nine lenses** (map views). Each has its own link, for example `#density` or `#seats`:

| Lens | What it shows | Source |
|---|---|---|
| Terrain | Beach, paddy plains, laterite plateau, midland hills, Western Ghats, forests, protected areas | Modeled |
| Density | People per km², from each village's 2011 count | Census 2011 + KGIS |
| Literacy | Literates ÷ population aged 7+, by village | Census 2011 + KGIS |
| Farm work | Cultivators + agricultural labourers as a share of all workers, by village | Census 2011 + KGIS |
| Panchayats | 156 gram panchayats | KGIS |
| Constituencies | 5 assembly seats and their Lok Sabha seats | KGIS |
| Taluks | The 7 taluks created in 2018 | KGIS |
| Rainfall | Coast-to-Ghats gradient, anchored to the 4,285 mm district normal | Modeled |
| Relief | Estimated elevation | Modeled |

- **Inspector:** click any hex to see the village under it, with its gram panchayat, hobli, taluk, assembly and Lok Sabha seat, and full 2011 census record (population, households, sex ratio, literacy, SC/ST, workers by category).
- **Census explorer:** search and sort all 233 villages, 16 census towns, 4 statutory towns and Udupi city's outgrowth wards, then fly to any of them.
- **Cities and wonders:** Civ-style banners with yields (food, production, gold, science, faith) for places such as Udupi, Manipal, Malpe, Kollur and Padubidri.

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

**Modeled (illustrative only):**
- Elevation, rainfall and terrain types.
- River courses, NH66 and protected areas, which are hand-drawn approximations.
- Typical-terrain resources (named resource sites are real places).
- City yields, which are a game-style score, not measured values.

The census is from 2011, because India's 2021 census hasn't been published yet. Constituency figures are residents, not electors.

## Data sources

- **Census of India 2011, District Census Handbook, Udupi, Part XII-B:** the village and town Primary Census Abstract, from the Directorate of Census Operations, Karnataka.
- **KGIS (Karnataka Geographic Information System), Government of Karnataka:**
  - district, taluk, hobli, village, gram panchayat, Udupi CMC ward, assembly constituency and parliamentary constituency shapefiles (WGS 84 / UTM 43N)
  - villages joined to the census by their LGD village code
- **District profile (DIC Udupi):** normal rainfall and the UPCL plant's capacity.
- **Udupi district website / Wikipedia:** coastline length.

The census and KGIS data belong to the Government of India and the Government of Karnataka respectively. This project redistributes only derived, simplified figures and geometry, with attribution. Please check their terms before reusing the data elsewhere.

## Repository layout

```
index.html        the site (one self-contained page)
data.json         boundaries + census units, built by the scripts
.nojekyll         serve files as-is on GitHub Pages
scripts/
  build_all.sh      runs the whole pipeline
  parse_census.py   PDF → census.json (village/town PCA, with integrity checks)
  shp.py            minimal shapefile/DBF reader + UTM 43N → lat/lon (no GIS libraries needed)
  geo.py            district, taluk and neighbour outlines; coast and Ghats crest points
  geo2.py           villages, panchayats, hoblis, wards, constituencies → data.json
  build_page.py     assembles index.html from head.html + main.js + drawhelpers.js
```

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

The pipeline stops if the census rows fail their consistency checks or if the district total isn't 11,77,361.

## Running locally

`index.html` loads `data.json` with `fetch`, so open it through a local web server rather than as a file:

```bash
python3 -m http.server 8000
# then open http://localhost:8000
```

## Hosting

The site is plain static files, so it runs free on **GitHub Pages**: Settings → Pages → Deploy from branch → `main` / root. Any free static host (Netlify, Cloudflare Pages, Vercel) works the same way.

## Credits

Built by [Thejus R Acharya](https://github.com/tej24). Inspired by [karpathy.ai/usaciv](https://karpathy.ai/usaciv/).
