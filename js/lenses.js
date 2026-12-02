// Lens definitions: how each hex is coloured, plus the legend shown for it.
import { NEAR } from './facilities.js';
import { fmt, hash, pct } from './util.js';

export const TER = { coast: ['#e3d28f', 'Beach & coconut belt'], paddy: ['#8fbf4f', 'Coastal plains & paddy'], laterite: ['#b5683f', 'Laterite plateau (open)'], woods: ['#6f9a45', 'Midland plantations & woods'], hills: ['#4f8a3c', 'Hills'], ghats: ['#6f6a5c', 'Western Ghats'], water: ['#3f8fb0', 'Estuary, river & lake'], mangrove: ['#2f6b4f', 'Mangrove'], urban: ['#a8968a', 'Built-up'] };
export const COVERC = { tree: ['#2f7a3a', 'Trees (forest and plantations)'], shrub: ['#9a8a3a', 'Shrubland'], grass: ['#c9c26a', 'Grassland (incl. open laterite)'], crop: ['#e6b84a', 'Cropland'], built: ['#c4502a', 'Built-up'], bare: ['#b8a898', 'Bare'], water: ['#3f8fb0', 'Water'], wetland: ['#5fb0a0', 'Wetland'], mangrove: ['#1f5a46', 'Mangrove'] };
export const TCOL = { Bainduru: '#d97ab0', Kundapura: '#e8c35a', Brahmavara: '#7fbf5a', Udupi: '#3d9e8c', Kapu: '#5fb0d8', Hebri: '#a77fd0', Karkala: '#c45c3a' };
export const ACOL = { Baindur: '#d97ab0', Kundapur: '#e8c35a', Udupi: '#3d9e8c', Kapu: '#5fb0d8', Karkala: '#c45c3a' };
const DB = [[50, '#13312f'], [150, '#1f5a4a'], [300, '#3f8a52'], [600, '#9bb84a'], [1500, '#e8c35a'], [4000, '#f08a3c'], [1e9, '#ff5a4a']];
const RB = [[3800, '#c9e6ee'], [4200, '#9fd2e6'], [4600, '#5fb0d8'], [5000, '#3a86c0'], [5800, '#2a5ea6'], [1e9, '#2b3a86']];
const LB = [[75, '#5a2030'], [80, '#7a2e3a'], [84, '#b0584a'], [87, '#d9a053'], [90, '#b9cf6a'], [93, '#5fb07a'], [1e9, '#2f8f8a']];
const FB = [[5, '#2a3d5a'], [15, '#3f6e7a'], [25, '#6f9a5a'], [35, '#b5b04a'], [45, '#d98a3a'], [1e9, '#c4502a']];
const SR = [[1000, '#3f6e9a'], [1050, '#6fa0b8'], [1100, '#b9cf6a'], [1150, '#e8c35a'], [1e9, '#d9653b']];
const GPPAL = ['#3d7d6e', '#6e8f3f', '#9a7a3a', '#5a6f9a', '#8a5a7a', '#4f8a8a', '#a0683f', '#6a7f55'];
const pickB = (B, v) => B.find(b => v < b[0])[1];
export const relc = e => { const t = Math.min(1, Math.log1p(Math.max(0, e)) / Math.log1p(1200)); return `hsl(${110 - 85 * t},${32 + 14 * t}%,${24 + 50 * t}%)`; };
const LCC = { dense: ['#1f5a2e', 'Trees, 90% or more'], trees: ['#3f7d3a', 'Trees, 80–90%'], grass: ['#c9b46a', 'Trees with open grassland / laterite'], crop: ['#e6c84a', 'Trees with cropland'], water: ['#3f8fb0', 'Trees with water'], built: ['#c4502a', 'Trees with built-up land'], mangrove: ['#2f6b4f', 'Mangrove'], bare: ['#b8a898', 'Trees with bare land'], shrub: ['#9a8a3a', 'Trees with shrubland'], wetland: ['#5fb0a0', 'Trees with wetland'] };
const SVB = [[2.5, '#7a2e3a'], [4.5, '#b0584a'], [6.5, '#d9a053'], [8.5, '#b9cf6a'], [99, '#2f8f8a']];
const IB = [[10, '#c9b46a'], [25, '#9fd2e6'], [40, '#5fb0d8'], [60, '#2a5ea6'], [1e9, '#2b3a86']];
const SB = [[15, '#3a4a48'], [30, '#7a8a4a'], [45, '#b5b04a'], [60, '#e6c84a'], [1e9, '#f0a052']];
const FL = [[1, '#3a4a48'], [10, '#7a9a5a'], [30, '#4f8a3c'], [60, '#2f6b3a'], [1e9, '#1f4a2a']];
const R25 = [[10, '#c9e6ee'], [20, '#9fd2e6'], [30, '#5fb0d8'], [40, '#2a5ea6'], [1e9, '#2b3a86']];
const GB = [[0, '#b0584a'], [5, '#d9a053'], [10, '#b9cf6a'], [15, '#5fb07a'], [1e9, '#2f8f8a']];
export const BLOCKN = { Kundapura: 'Kundapura', Udupi: 'Udupi', Karkal: 'Karkala' };
export const TONGUEC = { Kannada: '#e8c35a', Tulu: '#d9653b', Konkani: '#5fb0d8', Urdu: '#7fbf5a', Marathi: '#a77fd0', Malayalam: '#5fd0c0' };
export function topTongue(W, block) { const t = W.culture && W.culture.tongue[block]; if (!t) return null; const tot = Object.values(t).reduce((a, x) => a + x.total, 0); const [n, v] = Object.entries(t)[0]; return [n, 100 * v.total / tot]; }
const TB = [[50, '#c9c26a'], [65, '#9cbf5a'], [80, '#5f9a48'], [90, '#3a7a3a'], [101, '#1f5a2e']];
const BB = [[1, '#18332f'], [3, '#3a5a4a'], [8, '#8a8a5a'], [20, '#d08a4a'], [101, '#ff5a3a']];
const row = (c, l) => `<div class="row"><i style="background:${c}"></i>${l}</div>`;
const note = s => `<div class="note">${s}</div>`;
const bins = (B, unit, first) => { let p = first; return B.map(([v, c]) => { const s = v > 1e8 ? `over ${fmt(p)}` : `${fmt(p)}–${fmt(v)}`; p = v; return row(c, s + unit); }).join(''); };

export const GROUPS = [['land', 'Land'], ['people', 'People'], ['life', 'Daily life'], ['work', 'Work & farms'], ['civic', 'Civic']];
export const ACC = [['#2f8f8a', 'In the village'], ['#9bc46a', 'Under 5 km away'], ['#e8c35a', '5–10 km away'], ['#d9653b', '10 km or more']];
export const TOWNC = '#56606b';

export function makeLenses(W) {
  const nGP = W.gpList.length;
  const LZ = {
    terrain: { g: 'land', n: 'Terrain', chip: W.real ? 'real' : 'model', col: h => TER[h.ter][0], legend: () => Object.entries(TER).filter(([k]) => W.land.some(h => h.ter === k)).map(([, [c, l]]) => row(c, l)).join('') + row('#2f6b3a', 'Dense forest on high ground (darker)') + row('#5fd0c0', 'Protected area (dashed)') + note(W.real ? 'Classified from Copernicus 30 m elevation and ESA WorldCover land cover.' : 'Modeled from a coast-to-Ghats gradient.') },
    relief: { g: 'land', n: 'Relief', chip: W.real ? 'real' : 'model', col: h => relc(h.elev), legend: () => [[5, '0–10'], [30, '20–50'], [100, '100'], [250, '250'], [500, '500'], [1000, '1,000+']].map(([e, l]) => row(relc(e), l + ' m')).join('') + note(W.real ? 'Mean elevation of each hex, Copernicus DEM GLO-30. Sea shaded by depth (ETOPO1).' : 'Estimated elevation.') },
    rainfall: { g: 'land', n: 'Rainfall', chip: W.real && W.land.some(h => h.rainReal) ? 'real' : 'model', col: h => pickB(RB, h.rain), legend: () => bins(RB, ' mm/yr', 2500) + note(W.rainCal ? `Normal annual rainfall. Each taluk matches its KSNDMC gauge normal; the pattern inside it comes from ${W.landMeta.sources.chirps_version || 'CHIRPS'} ${W.landMeta.sources.chirps_years[0]}–${W.landMeta.sources.chirps_years.slice(-1)[0]}, which on its own reads 8–64% above the gauges here.` : W.real && W.land.some(h => h.rainReal) ? `Mean annual rainfall, ${W.landMeta.sources.chirps_version || 'CHIRPS'}.` : 'Coast-to-Ghats gradient, anchored to the district normal.') },
    cover: { g: 'land', n: 'Land cover', chip: 'real', col: h => LCC[h.lc][0], legend: () => Object.entries(LCC).filter(([k]) => W.land.some(h => h.lc === k)).map(([, [c, l]]) => row(c, l)).join('') + note('ESA WorldCover 2021. Where trees cover less than 80% of a hex, it shows the most common open land. WorldCover counts coconut, areca and cashew plantations as trees.') },
    trees: { g: 'land', n: 'Tree cover', chip: 'real', col: h => pickB(TB, h.cover.tree), legend: () => bins(TB, '% of land under trees', 0) + note('ESA WorldCover 2021, 10 m. Includes plantations, so it reads higher than forest cover.') },
    builtup: { g: 'land', n: 'Built-up', chip: 'real', col: h => pickB(BB, h.cover.built), legend: () => bins(BB, '% built-up', 0) + note('ESA WorldCover 2021, 10 m.') },
    density: { g: 'people', n: 'Density', chip: 'real', lines: 'vill', col: h => pickB(DB, h.dens), legend: () => bins(DB, ' people/km²', 0) + note('Each village’s 2011 count, shared across the hexes inside its KGIS boundary.') },
    literacy: { g: 'people', n: 'Literacy', chip: 'real', lines: 'vill', col: h => pickB(LB, h.litr), legend: () => bins(LB, '% literate (age 7+)', 70) + note('Village-level rates, Census 2011.') },
    sexratio: { g: 'people', n: 'Sex ratio', chip: 'real', lines: 'vill', col: h => pickB(SR, h.m ? 1000 * h.f / h.m : 0), legend: () => bins(SR, ' women per 1,000 men', 900) + note('Udupi has more women than men: 1,094 per 1,000 (Census 2011).') },
    farm: { g: 'work', n: 'Farm work', chip: 'real', lines: 'vill', col: h => pickB(FB, h.farm), legend: () => bins(FB, '% of workers in farming', 0) + note('Cultivators + agricultural labourers, main and marginal, by village.') },
    panchayats: { g: 'civic', n: 'Panchayats', chip: 'real', lines: 'gp', col: h => h.unit.rural ? (h.gp ? GPPAL[Math.floor(hash(+h.gp % 997, +h.gp % 61) * GPPAL.length)] : '#3a4a48') : '#3a4a48', legend: () => row(GPPAL[0], `${nGP} gram panchayats (colours only tell neighbours apart)`) + row('#3a4a48', 'Statutory towns and Udupi city (urban local bodies)') + note('KGIS gram-panchayat boundaries.') },
    seats: { g: 'civic', n: 'Constituencies', chip: 'real', lines: 'ac', col: h => h.ac ? ACOL[h.ac.n] || '#555' : '#555', legend: () => W.acs.map(a => row(ACOL[a.n], `${a.n} · ${W.PCN[a.pc]} Lok Sabha`)).join('') + note('KGIS assembly constituency boundaries.') },
    taluks: { g: 'civic', n: 'Taluks', chip: 'real', lines: 'tal', col: h => TCOL[h.tk], legend: () => W.tal.map(t => row(TCOL[t.n], `${t.n} · ${fmt(t.area)} km²`)).join('') + note('KGIS boundaries of the seven taluks (since 2018).') }
  };
  const accLens = (key, n, what) => ({ g: 'life', n, chip: 'real', lines: 'vill', col: h => h.unit.acc ? (h.unit.acc[key] == null ? '#3a4a48' : ACC[h.unit.acc[key]][0]) : TOWNC,
    legend: () => ACC.map(([c, l]) => row(c, l)).join('') + row(TOWNC, 'Town or city (not in the Village Directory)') + note(`Nearest ${what}, Census 2011 Village Directory. Distances are the census's bands.`) });
  const vdOnly = f => h => h.unit.vd ? f(h.unit) : TOWNC;
  const townRow = row(TOWNC, 'Town or city (not in the Village Directory)');
  if (W.vdOn) Object.assign(LZ, {
    services: { g: 'life', n: 'Village services', chip: 'real', lines: 'vill', col: vdOnly(u => pickB(SVB, u.svc)), legend: () => [[2, '0–2'], [4, '3–4'], [6, '5–6'], [8, '7–8'], [10, '9–10']].map(([v, l]) => row(pickB(SVB, v), l + ' of 10 services in the village')).join('') + townRow + note('Counts primary and secondary school, health centre, bank, ATM, post office, bus, ration (PDS) shop, anganwadi and a pucca road. Census 2011 Village Directory.') },
    school: accLens('school', 'Secondary school', 'secondary or senior-secondary school'),
    health: accLens('health', 'Health centre', 'primary or community health centre, or hospital'),
    bank: accLens('bank', 'Bank', 'commercial or co-operative bank'),
    irrigation: { g: 'work', n: 'Irrigation', chip: 'real', lines: 'vill', col: vdOnly(u => pickB(IB, u.irrPct)), legend: () => bins(IB, '% of sown land irrigated', 0) + townRow + note('Irrigated ÷ net sown area, 2009 land records (Census 2011 Village Directory).') },
    farmland: { g: 'work', n: 'Farmland', chip: 'real', lines: 'vill', col: vdOnly(u => pickB(SB, u.sownPct)), legend: () => bins(SB, '% of village area sown', 0) + townRow + note('Net sown area ÷ village area, 2009 land records.') },
    forestland: { g: 'land', n: 'Forest land', chip: 'real', lines: 'vill', col: vdOnly(u => pickB(FL, u.forestPct)), legend: () => bins(FL, '% of village area recorded as forest', 0) + townRow + note('Forest area in the 2009 village land records. Unlike satellite tree cover, plantations are not counted.') }
  });
  if (W.culture) LZ.tongue = { g: 'people', n: 'Mother tongue', chip: 'real', col: h => { const t = topTongue(W, h.unit.b); return t ? TONGUEC[t[0]] || '#888' : '#555'; },
    legend: () => Object.keys(BLOCKN).map(b => { const t = topTongue(W, b); return row(TONGUEC[t[0]] || '#888', `${BLOCKN[b]} (2011 taluk): ${t[0]} ${t[1].toFixed(0)}%`); }).join('') + note('Largest mother-tongue group in each 2011 taluk, Census 2011 (C-16). The census gives no village or town breakdown, so each 2011 taluk is one colour.') };
  if (W.rain25) LZ.rain2025 = { g: 'land', n: 'Rain 2025', chip: 'real', lines: 'tal', col: h => { const t = W.rain25.taluks[h.tk]; return t ? pickB(R25, t.dep) : '#555'; },
    legend: () => bins(R25, '% above normal', 0) + note(`2025 rainfall by taluk against its normal (KSNDMC). District: ${fmt(W.rain25.district.actual)} mm, ${W.rain25.district.dep > 0 ? '+' : ''}${W.rain25.district.dep}% on a ${fmt(W.rain25.district.normal)} mm normal.`) };
  if (W.popNow) Object.assign(LZ, {
    density25: { g: 'people', n: 'Density 2025', chip: 'model', lines: 'vill', col: h => pickB(DB, (h.pop25 || 0) / W.AREA), legend: () => bins(DB, ' people/km² (2025 estimate)', 0) + note('2011 census carried forward with WorldPop R2025A: WorldPop gives where people live inside each taluk and the 2015–2025 growth; each taluk is scaled to its census count, because raw WorldPop reads 1.7–3× the census here. An estimate, not a count.') },
    growth: { g: 'people', n: 'Growth', chip: 'model', lines: 'tal', col: h => { const t = W.TP[h.tk]; return t && t.p15 ? pickB(GB, pct(t.p25 - t.p15, t.p15)) : '#555'; }, legend: () => bins(GB, '% change 2015–2025 (estimate)', -5) + note('WorldPop R2025A, 2015 to 2025, by taluk. A modelled estimate, not a census count.') }
  });
  if (W.facOn) {
    const NBIN = { health: [2, 4, 6, 10], hs: [2, 4, 6, 10], bank: [1, 3, 5, 8], bus: [0.5, 1, 2, 4], police: [3, 6, 10, 15] };
    const NCOL = ['#2f8f8a', '#7fbf5a', '#e8c35a', '#d9653b', '#7a2e3a'];
    for (const [key, spec] of Object.entries(NEAR)) {
      if (!W.hexes.some(h => h.near && h.near[key])) continue;
      const B = [...NBIN[key], 1e9].map((v, i) => [v, NCOL[i]]);
      LZ['near_' + key] = { g: 'life', n: spec.n + ' distance', chip: 'real', lines: 'vill', col: h => h.near && h.near[key] ? pickB(B, h.near[key][0]) : '#3a4a48',
        legend: () => bins(B, ' km', 0) + note(`Straight-line distance from the middle of each hex to the nearest ${spec.what}: ${fmt(W.fac.filter(f => spec.keys.includes(f.k) && (!spec.test || spec.test(f))).length)} in the district. K-GIS (KSRSAC), downloaded ${W.facDate}. Roads and rivers make real trips longer.`) };
    }
  }
  if (!W.real) { delete LZ.cover; delete LZ.trees; delete LZ.builtup; }
  return LZ;
}
// lenses shown as quick buttons; the rest live in the "More" menu
export const QUICK = ['terrain', 'density', 'literacy', 'farm'];
