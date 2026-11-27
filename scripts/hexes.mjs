// Dump the hex grid (same one the browser builds) so the land pipeline can sample rasters per hex.
// node scripts/hexes.mjs build/hexes.json
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { buildWorld } from '../js/world.js';

const root = new URL('..', import.meta.url).pathname;
const read = f => JSON.parse(readFileSync(join(root, f), 'utf8'));
const out = process.argv[2] || join(root, 'build/hexes.json');
const W = buildWorld(read('data/geo.json'), read('data/units.json'), read('data/curated.json'));
const hexes = W.hexes.map(h => ({ i: h.i, j: h.j, lon: +h.lon.toFixed(5), lat: +h.lat.toFixed(5), t: h.inside ? 'land' : h.ocean ? 'ocean' : 'foreign' }));
mkdirSync(dirname(out), { recursive: true });
writeFileSync(out, JSON.stringify({ R_km: W.R, kx: 111.32 * Math.cos(13.45 * Math.PI / 180), ky: 110.57, hexes }));
console.log(`wrote ${hexes.length} hexes (${hexes.filter(h => h.t === 'land').length} land) to ${out}`);
