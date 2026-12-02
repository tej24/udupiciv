// Data and code checks run in CI before every deploy: node scripts/check.mjs
// Builds the same world the browser builds and asserts that the census still adds up.
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { join } from 'node:path';
import { buildWorld } from '../js/world.js';
import { addFacilities } from '../js/facilities.js';

const root = new URL('..', import.meta.url).pathname;
const read = f => JSON.parse(readFileSync(join(root, f), 'utf8'));
let failed = 0;
const ok = (cond, msg) => { console.log(`${cond ? 'ok  ' : 'FAIL'}  ${msg}`); if (!cond) failed++; };

// 1. every JS file parses
const walk = d => readdirSync(d).flatMap(f => { const p = join(d, f); return statSync(p).isDirectory() ? walk(p) : p.endsWith('.js') || p.endsWith('.mjs') ? [p] : []; });
for (const f of walk(join(root, 'js'))) { try { execFileSync(process.execPath, ['--check', f]); ok(true, `syntax ${f.slice(root.length)}`); } catch (e) { ok(false, `syntax ${f.slice(root.length)}: ${e.stderr}`); } }

// 2. data files load and have the expected shape
const G = read('data/geo.json'), U = read('data/units.json'), C = read('data/curated.json'), SRC = read('data/sources.json');
const opt = f => { try { return read(f); } catch (e) { return null; } };
const L = opt('data/land.json'), O = opt('data/osm.json'), VD = opt('data/vd.json'), CU = opt('data/culture.json'), R25 = opt('data/rain2025.json'), KG = opt('data/kgis.json');
ok(U.length === 259, `259 census units (got ${U.length})`);
ok(G.taluks.length === 7 && G.ac.length === 5, '7 taluks and 5 assembly constituencies');
ok(new Set(G.gps.map(g => g.c)).size === 156, '156 distinct gram panchayats');
ok(SRC.every(s => s.id && s.title && s.publisher && s.status && Array.isArray(s.used_for)), 'every source has id, title, publisher, status and uses');

// 3. census totals match the published Udupi figures
const sum = f => U.reduce((a, u) => a + u[f], 0);
ok(sum('p') === 1177361, `population 11,77,361 (got ${sum('p')})`);
ok(sum('hh') === 253078, `households 2,53,078 (got ${sum('hh')})`);
ok(sum('f') - sum('m') === 615230 - 562131, 'females − males matches 6,15,230 − 5,62,131');
ok(U.every(u => u.m + u.f === u.p), 'males + females = population for every unit');

// 4. the hex world preserves every person
const W = buildWorld(G, U, C, L, O, { vd: VD, culture: CU, rain25: R25 });
const hexPop = W.land.reduce((a, h) => a + h.p, 0);
ok(Math.abs(hexPop - 1177361) < 0.5, `hexes hold everyone (${hexPop.toFixed(1)})`);
const lit = 100 * W.T.lit_n / (W.T.p - W.T.k);
ok(Math.abs(lit - 86.24) < 0.05, `district literacy ≈ 86.24% (got ${lit.toFixed(2)})`);
ok(Math.round(W.AA.Karkala.p) === 216091, 'Karkala assembly seat = old Karkala block (2,16,091)');
ok(W.land.length > 1500 && W.land.every(h => h.tk && h.unit), 'every land hex has a taluk and a village');

// 5. open land data, when present
if (L) {
  const land = W.land, real = land.filter(h => h.real);
  ok(real.length === land.length, `every land hex has measured elevation and land cover (${real.length}/${land.length})`);
  const emax = Math.max(...real.map(h => h.elevMax));
  ok(emax > 800 && emax < 2000, `highest point in the Western Ghats range (${emax} m)`);
  ok(real.filter(h => h.elev < 40).length > land.length * .3, 'at least 30% of hexes are low coastal plain');
  const rain = real.filter(h => h.rainReal).map(h => h.rain);
  ok(rain.length === 0 || (Math.min(...rain) > 2000 && Math.max(...rain) < 9000), `rainfall within 2,000–9,000 mm (${rain.length ? Math.min(...rain) + '–' + Math.max(...rain) : 'not present'})`);
  ok(Object.keys(L.depth).length > 500, 'sea depth for the ocean hexes');
}
if (O) {
  const names = new Set(O.rivers.filter(r => r.k === 'river').map(r => r.n));
  ok(['Sita', 'Varahi', 'Chakra'].every(n => names.has(n)), 'OSM has the Sita, Varahi and Chakra rivers');
  ok(O.roads.some(r => /NH ?66/.test(r.ref)), 'OSM has NH 66');
  ok(O.stations.some(s => s.n === 'Udupi') && O.stations.some(s => s.n === 'Kundapura'), 'OSM has Udupi and Kundapura stations');
}

// 6. phase 3: Village Directory, religion, mother tongue, 2025 rainfall, population estimates
if (VD) {
  const vs = Object.entries(VD.villages);
  ok(vs.length === 233, `Village Directory covers all 233 villages (${vs.length})`);
  ok(vs.every(([c, v]) => { const u = U.find(x => x.c === c); return u && Math.abs(v.area_ha / 100 - u.a) < 0.011; }), 'Village Directory areas match the census tables');
  ok(vs.every(([, v]) => Math.abs(v.forest + v.nonagri + v.barren + v.pasture + v.treecrops + v.culturable_waste + v.fallow_old + v.fallow_cur + v.sown - v.area_ha) < 1.5), 'land-use categories add up to each village area');
  ok(W.units.filter(u => u.vd).length === 233, 'every village unit carries its directory record');
}
if (CU) {
  ok(CU.religion.district.Total.total === 1177361, 'religion table totals 11,77,361');
  ok(Object.values(CU.tongue.District).reduce((a, x) => a + x.total, 0) === 1177361, 'mother-tongue table totals 11,77,361');
}
if (R25) ok(Object.keys(R25.taluks).length === 7 && W.tal.every(t => R25.taluks[t.n]), '2025 rainfall for all 7 taluks');
if (R25 && W.rainCal) ok(W.tal.every(t => { const hs = W.land.filter(h => h.tk === t.n && h.rainReal); return Math.abs(hs.reduce((a, h) => a + h.rain, 0) / hs.length - R25.taluks[t.n].normal) < 15; }), 'calibrated rainfall matches each KSNDMC taluk normal');
if (W.popNow) ok(W.tal.every(t => Math.abs(W.TP[t.n].p15 - W.TP[t.n].p11) < 1), 'WorldPop 2015 anchored to each taluk\'s 2011 census count');
if (W.popNow) ok(W.T.p25 > 1.0e6 && W.T.p25 < 1.6e6, `WorldPop 2025 estimate plausible (${Math.round(W.T.p25)})`);

// 9. K-GIS facility points (fetched from a browser in India; see scripts/kgis/fetch_kgis.browser.js)
if (KG) {
  addFacilities(W, KG);
  const n = k => W.facCount[k] || 0;
  ok(n('school') > 900 && n('school') < 1500, `K-GIS schools in district: ${n('school')}`);
  ok(n('phc') > 40 && n('phc') < 90 && n('dh') === 1, `K-GIS primary health centres: ${n('phc')}, district hospital: ${n('dh')}`);
  ok(W.fac.every(f => f.h && f.h.inside), 'every K-GIS point sits on a district hex');
  const far = W.land.filter(h => h.near && h.near.health && h.near.health[0] > 20).length;
  ok(W.land.every(h => h.near && h.near.health) && far < 20, `every land hex has a nearest health centre (${far} over 20 km)`);
}

console.log(failed ? `\n${failed} check(s) failed` : '\nall checks passed');
process.exit(failed ? 1 : 0);
