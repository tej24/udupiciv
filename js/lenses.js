// Lens definitions: how each hex is coloured, plus the legend shown for it.
import { fmt, hash } from './util.js';

export const TER = { coast: ['#e3d28f', 'Beach & coconut belt'], paddy: ['#8fbf4f', 'Paddy plains & estuaries'], laterite: ['#b5683f', 'Laterite plateau'], hills: ['#4f8a3c', 'Midland hills'], ghats: ['#6f6a5c', 'Western Ghats'] };
export const TCOL = { Bainduru: '#d97ab0', Kundapura: '#e8c35a', Brahmavara: '#7fbf5a', Udupi: '#3d9e8c', Kapu: '#5fb0d8', Hebri: '#a77fd0', Karkala: '#c45c3a' };
export const ACOL = { Baindur: '#d97ab0', Kundapur: '#e8c35a', Udupi: '#3d9e8c', Kapu: '#5fb0d8', Karkala: '#c45c3a' };
const DB = [[50, '#13312f'], [150, '#1f5a4a'], [300, '#3f8a52'], [600, '#9bb84a'], [1500, '#e8c35a'], [4000, '#f08a3c'], [1e9, '#ff5a4a']];
const RB = [[4200, '#9fd2e6'], [4600, '#5fb0d8'], [5000, '#3a86c0'], [5500, '#2a5ea6'], [1e9, '#2b3a86']];
const LB = [[75, '#5a2030'], [80, '#7a2e3a'], [84, '#b0584a'], [87, '#d9a053'], [90, '#b9cf6a'], [93, '#5fb07a'], [1e9, '#2f8f8a']];
const FB = [[5, '#2a3d5a'], [15, '#3f6e7a'], [25, '#6f9a5a'], [35, '#b5b04a'], [45, '#d98a3a'], [1e9, '#c4502a']];
const SR = [[1000, '#3f6e9a'], [1050, '#6fa0b8'], [1100, '#b9cf6a'], [1150, '#e8c35a'], [1e9, '#d9653b']];
const GPPAL = ['#3d7d6e', '#6e8f3f', '#9a7a3a', '#5a6f9a', '#8a5a7a', '#4f8a8a', '#a0683f', '#6a7f55'];
const pickB = (B, v) => B.find(b => v < b[0])[1];
export const relc = e => { const t = Math.min(1, e / 900); return `hsl(${95 - 70 * t},${35 + 10 * t}%,${28 + 42 * t}%)`; };
const row = (c, l) => `<div class="row"><i style="background:${c}"></i>${l}</div>`;
const note = s => `<div class="note">${s}</div>`;
const bins = (B, unit, first) => { let p = first; return B.map(([v, c]) => { const s = v > 1e8 ? `over ${fmt(p)}` : `${fmt(p)}–${fmt(v)}`; p = v; return row(c, s + unit); }).join(''); };

export const GROUPS = [['land', 'Land'], ['people', 'People'], ['work', 'Work'], ['civic', 'Civic']];

export function makeLenses(W) {
  const nGP = W.gpList.length;
  return {
    terrain: { g: 'land', n: 'Terrain', chip: 'model', col: h => TER[h.ter][0], legend: () => Object.values(TER).map(([c, l]) => row(c, l)).join('') + row('#2f6b3a', 'Forest (darker hex)') + row('#5fd0c0', 'Protected area (dashed ring)') },
    relief: { g: 'land', n: 'Relief', chip: 'model', col: h => relc(h.elev), legend: () => [[10, '0'], [150, '150'], [400, '400'], [900, '900+']].map(([e, l]) => row(relc(e), l + ' m (estimated)')).join('') },
    rainfall: { g: 'land', n: 'Rainfall', chip: 'model', col: h => pickB(RB, h.rain), legend: () => bins(RB, ' mm/yr', 3800) + note('Coast-to-Ghats gradient, anchored to the 4,285 mm district normal.') },
    density: { g: 'people', n: 'Density', chip: 'real', lines: 'vill', col: h => pickB(DB, h.dens), legend: () => bins(DB, ' people/km²', 0) + note('Each village’s 2011 count, shared across the hexes inside its KGIS boundary.') },
    literacy: { g: 'people', n: 'Literacy', chip: 'real', lines: 'vill', col: h => pickB(LB, h.litr), legend: () => bins(LB, '% literate (age 7+)', 70) + note('Village-level rates, Census 2011.') },
    sexratio: { g: 'people', n: 'Sex ratio', chip: 'real', lines: 'vill', col: h => pickB(SR, h.m ? 1000 * h.f / h.m : 0), legend: () => bins(SR, ' women per 1,000 men', 900) + note('Udupi has more women than men: 1,094 per 1,000 (Census 2011).') },
    farm: { g: 'work', n: 'Farm work', chip: 'real', lines: 'vill', col: h => pickB(FB, h.farm), legend: () => bins(FB, '% of workers in farming', 0) + note('Cultivators + agricultural labourers, main and marginal, by village.') },
    panchayats: { g: 'civic', n: 'Panchayats', chip: 'real', lines: 'gp', col: h => h.unit.rural ? (h.gp ? GPPAL[Math.floor(hash(+h.gp % 997, +h.gp % 61) * GPPAL.length)] : '#3a4a48') : '#3a4a48', legend: () => row(GPPAL[0], `${nGP} gram panchayats (colours only tell neighbours apart)`) + row('#3a4a48', 'Statutory towns and Udupi city (urban local bodies)') + note('KGIS gram-panchayat boundaries.') },
    seats: { g: 'civic', n: 'Constituencies', chip: 'real', lines: 'ac', col: h => h.ac ? ACOL[h.ac.n] || '#555' : '#555', legend: () => W.acs.map(a => row(ACOL[a.n], `${a.n} · ${W.PCN[a.pc]} Lok Sabha`)).join('') + note('KGIS assembly constituency boundaries.') },
    taluks: { g: 'civic', n: 'Taluks', chip: 'real', lines: 'tal', col: h => TCOL[h.tk], legend: () => W.tal.map(t => row(TCOL[t.n], `${t.n} · ${fmt(t.area)} km²`)).join('') + note('KGIS boundaries of the seven taluks (since 2018).') }
  };
}
// lenses shown as quick buttons; the rest live in the "More" menu
export const QUICK = ['terrain', 'density', 'literacy', 'farm'];
