// Lens definitions: how each hex is coloured, plus the legend shown for it.
import { fmt, hash } from './util.js';

export const TER = { coast: ['#e3d28f', 'Beach & coconut belt'], paddy: ['#8fbf4f', 'Coastal plains & paddy'], laterite: ['#b5683f', 'Laterite plateau (open)'], woods: ['#6f9a45', 'Midland plantations & woods'], hills: ['#4f8a3c', 'Hills'], ghats: ['#6f6a5c', 'Western Ghats'], water: ['#3f8fb0', 'Estuary, river & lake'], mangrove: ['#2f6b4f', 'Mangrove'], urban: ['#a8968a', 'Built-up'] };
export const COVERC = { tree: ['#2f7a3a', 'Trees (forest and plantations)'], shrub: ['#9a8a3a', 'Shrubland'], grass: ['#c9c26a', 'Grassland (incl. open laterite)'], crop: ['#e6b84a', 'Cropland'], built: ['#c4502a', 'Built-up'], bare: ['#b8a898', 'Bare'], water: ['#3f8fb0', 'Water'], wetland: ['#5fb0a0', 'Wetland'], mangrove: ['#1f5a46', 'Mangrove'] };
export const TCOL = { Bainduru: '#d97ab0', Kundapura: '#e8c35a', Brahmavara: '#7fbf5a', Udupi: '#3d9e8c', Kapu: '#5fb0d8', Hebri: '#a77fd0', Karkala: '#c45c3a' };
export const ACOL = { Baindur: '#d97ab0', Kundapur: '#e8c35a', Udupi: '#3d9e8c', Kapu: '#5fb0d8', Karkala: '#c45c3a' };
const DB = [[50, '#13312f'], [150, '#1f5a4a'], [300, '#3f8a52'], [600, '#9bb84a'], [1500, '#e8c35a'], [4000, '#f08a3c'], [1e9, '#ff5a4a']];
const RB = [[4500, '#c9e6ee'], [5000, '#9fd2e6'], [5500, '#5fb0d8'], [6000, '#3a86c0'], [7000, '#2a5ea6'], [1e9, '#2b3a86']];
const LB = [[75, '#5a2030'], [80, '#7a2e3a'], [84, '#b0584a'], [87, '#d9a053'], [90, '#b9cf6a'], [93, '#5fb07a'], [1e9, '#2f8f8a']];
const FB = [[5, '#2a3d5a'], [15, '#3f6e7a'], [25, '#6f9a5a'], [35, '#b5b04a'], [45, '#d98a3a'], [1e9, '#c4502a']];
const SR = [[1000, '#3f6e9a'], [1050, '#6fa0b8'], [1100, '#b9cf6a'], [1150, '#e8c35a'], [1e9, '#d9653b']];
const GPPAL = ['#3d7d6e', '#6e8f3f', '#9a7a3a', '#5a6f9a', '#8a5a7a', '#4f8a8a', '#a0683f', '#6a7f55'];
const pickB = (B, v) => B.find(b => v < b[0])[1];
export const relc = e => { const t = Math.min(1, Math.log1p(Math.max(0, e)) / Math.log1p(1200)); return `hsl(${110 - 85 * t},${32 + 14 * t}%,${24 + 50 * t}%)`; };
const LCC = { dense: ['#1f5a2e', 'Trees, 90% or more'], trees: ['#3f7d3a', 'Trees, 80–90%'], grass: ['#c9b46a', 'Trees with open grassland / laterite'], crop: ['#e6c84a', 'Trees with cropland'], water: ['#3f8fb0', 'Trees with water'], built: ['#c4502a', 'Trees with built-up land'], mangrove: ['#2f6b4f', 'Mangrove'], bare: ['#b8a898', 'Trees with bare land'], shrub: ['#9a8a3a', 'Trees with shrubland'], wetland: ['#5fb0a0', 'Trees with wetland'] };
const TB = [[50, '#c9c26a'], [65, '#9cbf5a'], [80, '#5f9a48'], [90, '#3a7a3a'], [101, '#1f5a2e']];
const BB = [[1, '#18332f'], [3, '#3a5a4a'], [8, '#8a8a5a'], [20, '#d08a4a'], [101, '#ff5a3a']];
const row = (c, l) => `<div class="row"><i style="background:${c}"></i>${l}</div>`;
const note = s => `<div class="note">${s}</div>`;
const bins = (B, unit, first) => { let p = first; return B.map(([v, c]) => { const s = v > 1e8 ? `over ${fmt(p)}` : `${fmt(p)}–${fmt(v)}`; p = v; return row(c, s + unit); }).join(''); };

export const GROUPS = [['land', 'Land'], ['people', 'People'], ['work', 'Work'], ['civic', 'Civic']];

export function makeLenses(W) {
  const nGP = W.gpList.length;
  const LZ = {
    terrain: { g: 'land', n: 'Terrain', chip: W.real ? 'real' : 'model', col: h => TER[h.ter][0], legend: () => Object.entries(TER).filter(([k]) => W.land.some(h => h.ter === k)).map(([, [c, l]]) => row(c, l)).join('') + row('#2f6b3a', 'Dense forest on high ground (darker)') + row('#5fd0c0', 'Protected area (dashed)') + note(W.real ? 'Classified from Copernicus 30 m elevation and ESA WorldCover land cover.' : 'Modeled from a coast-to-Ghats gradient.') },
    relief: { g: 'land', n: 'Relief', chip: W.real ? 'real' : 'model', col: h => relc(h.elev), legend: () => [[5, '0–10'], [30, '20–50'], [100, '100'], [250, '250'], [500, '500'], [1000, '1,000+']].map(([e, l]) => row(relc(e), l + ' m')).join('') + note(W.real ? 'Mean elevation of each hex, Copernicus DEM GLO-30. Sea shaded by depth (ETOPO1).' : 'Estimated elevation.') },
    rainfall: { g: 'land', n: 'Rainfall', chip: W.real && W.land.some(h => h.rainReal) ? 'real' : 'model', col: h => pickB(RB, h.rain), legend: () => bins(RB, ' mm/yr', 4000) + note(W.real && W.land.some(h => h.rainReal) ? `Mean annual rainfall, ${W.landMeta.sources.chirps_version || 'CHIRPS'} ${W.landMeta.sources.chirps_years[0]}–${W.landMeta.sources.chirps_years.slice(-1)[0]}.` : 'Coast-to-Ghats gradient, anchored to the 4,285 mm district normal.') },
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
  if (!W.real) { delete LZ.cover; delete LZ.trees; delete LZ.builtup; }
  return LZ;
}
// lenses shown as quick buttons; the rest live in the "More" menu
export const QUICK = ['terrain', 'density', 'literacy', 'farm'];
