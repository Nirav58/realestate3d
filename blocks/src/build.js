// Lays out the island: tower, homes, stepwell, garden, road and village.
import { NX, NZ, set, get } from './voxels.js';
import { B } from './blocks.js';
import cfg from '../config.js';

export const G = 14, TZ = 112, FH = 5, BASE = 22, CX = 112;
const top = BASE + cfg.floors * FH;
export const TOP = top;
export const floorY = (f) => BASE + (f - 1) * FH;
/** home coordinates -> world block */
export const hx = (side, x) => side === 'B' ? 113 + x : 111 - x;
export const hz = (z) => TZ - z;
const rnd = ((s) => () => ((s = Math.imul(s ^ (s >>> 15), 2246822519) + 0x9e3779b9 | 0) >>> 0) / 4294967296)(41);
const box = (x0, y0, z0, x1, y1, z1, b) => { for (let y = y0; y <= y1; y++) for (let z = Math.min(z0, z1); z <= Math.max(z0, z1); z++) for (let x = Math.min(x0, x1); x <= Math.max(x0, x1); x++) set(x, y, z, typeof b === 'function' ? b(x, y, z) : b); };

function home(f, side) {
  const y0 = floorY(f), s = (x, y, z, b) => set(hx(side, x), y0 + y, hz(z), b);
  const r = (x0, y, z0, x1, y1, z1, b) => { for (let j = y; j <= y1; j++) for (let z = z0; z <= z1; z++) for (let x = x0; x <= x1; x++) s(x, j, z, b); };
  // floor plate, one block wider than the glass line
  r(-1, 0, -4, 22, 0, 14, B.stone); r(0, 0, -3, 21, 0, -1, B.deck); r(0, 0, 0, 21, 0, 13, B.stone); r(0, 0, 1, 5, 0, 8, B.teak); r(7, 0, 1, 11, 0, 6, B.teak); r(0, 0, 10, 5, 0, 13, B.paver); r(12, 0, 1, 21, 0, 13, B.quartz); r(7, 0, 8, 12, 0, 13, B.quartz); r(6, 0, 8, 6, 0, 8, B.teak);
  // outer walls
  r(-1, 1, 0, -1, 4, 14, B.plaster); r(22, 1, 0, 22, 4, 14, B.plaster); r(0, 1, 14, 21, 4, 14, B.plaster); r(-1, 1, -3, -1, 4, -1, B.plaster); r(22, 1, -3, 22, 4, -1, B.plaster);
  // glass front
  r(0, 1, 0, 21, 3, 0, B.glass); r(0, 4, 0, 21, 4, 0, B.slat); for (const x of [0, 6, 12, 21]) r(x, 1, 0, x, 3, 0, B.teak);
  r(16, 1, 0, 17, 3, 0, 0); r(3, 1, 0, 3, 3, 0, 0); r(9, 1, 0, 9, 3, 0, 0);
  // rooms
  r(6, 1, 1, 6, 4, 13, B.plaster); r(6, 1, 8, 6, 3, 8, 0); r(12, 1, 1, 12, 4, 6, B.plaster); r(7, 1, 7, 12, 4, 7, B.plaster); r(10, 1, 7, 10, 3, 7, 0); r(0, 1, 9, 5, 4, 9, B.plaster); r(4, 1, 9, 4, 3, 9, 0); r(7, 1, 10, 9, 4, 13, B.plaster);
  // living
  for (let z = 1; z <= 6; z++) r(13, 1, z, 13, 4, z, z % 6 ? 0 : 0); r(12, 1, 1, 12, 4, 6, B.slat); r(13, 1, 2, 13, 1, 5, B.slabTeak); r(12, 2, 2, 12, 3, 5, B.screen);
  r(15, 1, 2, 19, 1, 5, B.rug); r(21, 1, 1, 21, 1, 6, B.white); r(20, 1, 1, 20, 1, 6, B.slabWhite); r(18, 1, 1, 19, 1, 1, B.slabWhite); s(21, 2, 1, B.print); s(21, 2, 6, B.clay); s(21, 2, 3, B.indigo);
  r(17, 1, 3, 17, 1, 4, B.slabQuartz); s(15, 1, 6, B.slabIndigo); s(14, 1, 6, B.indigo); r(22, 2, 2, 22, 3, 2, B.kite); r(22, 3, 4, 22, 3, 5, B.sunArt); s(17, 4, 3, B.lantern); s(18, 4, 4, B.lantern); s(13, 1, 1, B.log); s(13, 2, 1, B.leaf); s(13, 3, 1, B.leaf);
  // kitchen and dining
  r(16, 1, 13, 21, 1, 13, B.cab); r(21, 1, 9, 21, 1, 12, B.cab); s(18, 1, 13, B.hob); r(16, 2, 14, 21, 3, 14, B.zellige); r(22, 2, 9, 22, 3, 13, B.zellige); r(17, 4, 13, 21, 4, 13, B.ash); r(15, 1, 13, 15, 3, 13, B.fridge); s(21, 1, 11, B.pool);
  r(17, 1, 10, 19, 1, 10, B.slat); r(17, 2, 10, 19, 2, 10, 0); for (const x of [17, 18, 19]) set(hx(side, x), y0 + 1, hz(10), B.cab); for (const x of [17, 19]) { s(x, 1, 8, B.slabIndigo); s(x, 4, 10, B.lamp); }
  r(13, 1, 10, 14, 1, 12, B.slabTeak); s(13, 4, 11, B.lantern); for (const z of [10, 12]) { s(15, 1, z, B.slabIndigo); } s(14, 1, 13, B.slabClay); s(13, 1, 9, B.slabClay);
  // foyer and pooja niche
  r(9, 1, 11, 9, 1, 12, B.quartz); r(9, 2, 11, 9, 3, 12, B.mandir); s(10, 1, 11, B.diya); s(10, 1, 12, B.marigoldFlower); r(11, 1, 14, 11, 3, 14, B.slat); s(11, 4, 12, B.lamp); s(10, 4, 8, B.lamp);
  // primary bedroom: bed head on the outer wall
  r(-1, 1, 2, -1, 3, 7, B.slat); r(-1, 1, 3, -1, 2, 5, B.indigo); r(0, 1, 3, 2, 1, 5, B.slabWhite); r(2, 1, 3, 2, 1, 5, B.slabIndigo); s(0, 1, 2, B.slabTeak); s(0, 1, 6, B.slabTeak); s(0, 2, 2, 0); s(-1, 3, 4, B.lamp); r(3, 1, 3, 3, 1, 5, B.rugIndigo);
  r(5, 1, 2, 5, 3, 5, B.ash); s(2, 4, 4, B.lantern); s(0, 1, 1, B.log); s(0, 2, 1, B.leaf); s(1, 1, 8, B.slabTeak); s(2, 1, 8, B.slabTeak); r(2, 2, 9, 2, 3, 9, B.sunArt); s(4, 1, 1, B.slabClay);
  // bath
  r(0, 1, 13, 5, 4, 13, 0); r(0, 1, 14, 5, 4, 14, B.zellige); r(1, 1, 13, 4, 1, 13, B.cab); s(2, 2, 14, B.halo); s(3, 2, 14, B.halo); r(0, 1, 10, 0, 1, 12, B.quartz); s(0, 1, 11, B.pool); s(5, 1, 12, B.slabWhite); s(3, 4, 11, B.lamp); s(3, 1, 11, B.rugIndigo);
  // bedroom 2
  r(7, 1, 2, 9, 1, 3, B.slabWhite); r(9, 1, 2, 9, 1, 3, B.slabClay); r(6, 1, 2, 6, 2, 3, B.clay); s(6, 3, 2, B.kite); s(7, 1, 1, B.slabTeak); r(11, 1, 1, 11, 1, 3, B.slabTeak); r(11, 2, 5, 11, 3, 5, B.books); s(11, 1, 5, B.books); s(8, 4, 3, B.lantern); r(7, 1, 6, 8, 3, 6, B.ash); s(10, 1, 2, B.slabIndigo);
  // balcony with a swing
  r(0, 1, -4, 21, 1, -4, B.rail); s(-1, 1, -4, B.stone); s(22, 1, -4, B.stone);
  for (const x of [14, 18]) r(x, 1, -2, x, 4, -2, B.postBrass); r(15, 1, -2, 17, 1, -2, B.slabTeak); s(1, 1, -2, B.log); s(1, 2, -2, B.leaf); s(20, 1, -2, B.sandstone); s(20, 2, -2, B.marigoldFlower); s(12, 1, -3, B.sandstone); s(12, 2, -3, B.roseFlower); s(6, 1, -2, B.slabClay); s(8, 1, -2, B.slabClay); s(7, 1, -2, B.slabQuartz); s(16, 4, -1, B.lamp); s(5, 4, -1, B.lamp);
}

function tower() {
  box(88, G - 1, 92, 136, G - 1, 117, B.paver);
  // lobby
  for (let y = G; y < BASE; y++) for (let x = 90; x <= 134; x++) for (const z of [99, 111]) set(x, y, z, (x % 4 === 2) ? B.teak : B.glass);
  for (let y = G; y < BASE; y++) for (let z = 99; z <= 111; z++) for (const x of [90, 134]) set(x, y, z, z % 4 === 3 ? B.teak : B.glass);
  box(91, G - 1, 100, 133, G - 1, 110, B.quartz); box(110, G, 111, 114, G + 3, 111, 0); box(110, G, 99, 114, G + 3, 99, 0);
  for (const x of [89, 100, 124, 135]) box(x, G, 115, x, BASE - 1, 115, B.stone);
  for (let x = 95; x <= 130; x += 7) { set(x, BASE - 1, 105, B.lamp); set(x, BASE - 1, 114, B.lamp); }
  box(98, G, 102, 102, G, 103, B.cab); box(104, G, 107, 107, G, 107, B.slabIndigo); box(117, G, 107, 120, G, 107, B.slabClay); for (const x of [93, 131]) { box(x, G, 109, x, G, 109, B.log); box(x, G + 1, 109, x, G + 2, 109, B.leaf); }
  // core
  box(103, G, 91, 121, top + 4, 97, B.stone); for (let f = 1; f <= cfg.floors; f++) { box(111, floorY(f) + 1, 91, 113, floorY(f) + 3, 91, B.glass); box(110, floorY(f) + 1, 92, 114, floorY(f) + 4, 96, 0); set(112, floorY(f) + 4, 94, B.lamp); }
  for (let y = G; y < top; y++) for (const x of [105, 107, 117, 119]) set(x, y, 90, B.sandstone);
  for (let f = 1; f <= cfg.floors; f++) { home(f, 'A'); home(f, 'B'); }
  box(112, BASE, 113, 112, top, 116, B.sandstone);
  // sky garden on the roof
  box(89, top, 98, 135, top, 116, B.stone); box(90, top, 99, 134, top, 115, B.deck); for (let x = 89; x <= 135; x++) for (const z of [98, 116]) set(x, top + 1, z, B.rail); for (let z = 98; z <= 116; z++) for (const x of [89, 135]) set(x, top + 1, z, B.rail);
  box(93, top, 103, 105, top, 110, B.pool); box(92, top + 1, 102, 106, top + 1, 102, B.slabQuartz); box(92, top + 1, 111, 106, top + 1, 111, B.slabQuartz);
  for (const x of [116, 122, 128]) for (const z of [104, 111]) box(x, top + 1, z, x, top + 4, z, B.postLog); for (let x = 115; x <= 129; x++) for (let z = 103; z <= 112; z += 2) set(x, top + 5, z, B.slabTeak); set(122, top + 4, 108, B.lantern); set(117, top + 4, 108, B.lantern); set(127, top + 4, 108, B.lantern);
  for (const x of [118, 121, 124, 127]) { set(x, top + 1, 109, B.slabWhite); set(x, top + 1, 110, B.slabClay); }
  for (let x = 90; x <= 134; x += 2) { set(x, top + 1, 99, B.leaf); if (x % 4 === 0) set(x, top + 2, 99, B.marigoldFlower); }
  for (const x of [89, 135]) for (const z of [98, 116]) box(x, top + 1, z, x, top + 6, z, B.stone); for (let x = 89; x <= 135; x++) for (const z of [98, 116]) set(x, top + 7, z, B.lamp); for (let z = 98; z <= 116; z++) for (const x of [89, 135]) set(x, top + 7, z, B.lamp);
}

function stepwell(cx, cz) {
  for (let z = cz - 14; z <= cz + 14; z++) for (let x = cx - 14; x <= cx + 14; x++) {
    const r = Math.max(Math.abs(x - cx), Math.abs(z - cz)), d = r > 13 ? 0 : Math.min(9, 14 - r), y = G - 1 - d;
    for (let j = 3; j <= G + 2; j++) set(x, j, z, j < y ? B.sandstone : j === y ? B.sandstone : 0);
    if (r === 14) { set(x, G - 1, z, B.sandstone); const gate = Math.abs(x - cx) < 3 || Math.abs(z - cz) < 3; if (!gate) set(x, G, z, B.slabSand); }
    // mirrored stair pairs on every terrace
    const e = Math.abs(x - cx) === r ? z - cz : x - cx, q = ((e % 6) + 6) % 6; if (r > 4 && r < 13 && (q === 1 || q === 4)) set(x, y + 1, z, B.slabSand);
    if (r > 4 && r < 13 && r % 3 === 0 && q === 0) set(x, y + 1, z, B.diya);
    if (r <= 4) { set(x, y, z, B.sandstone); set(x, y + 1, z, B.pool); set(x, y + 2, z, 0); }
  }
  const y = G - 10; box(cx - 1, y, cz - 1, cx + 1, y + 1, cz + 1, B.sandstone); for (const a of [-1, 1]) for (const b of [-1, 1]) box(cx + a, y + 2, cz + b, cx + a, y + 4, cz + b, B.postLog); box(cx - 2, y + 5, cz - 2, cx + 2, y + 5, cz + 2, B.sandstone); box(cx - 1, y + 6, cz - 1, cx + 1, y + 6, cz + 1, B.roof); set(cx, y + 7, cz, B.brass); set(cx, y + 4, cz, B.lantern); set(cx, y + 2, cz, B.kite);
}

function tree(x, z, gold) {
  const y = G, h = 4 + Math.floor(rnd() * 3), L = gold ? B.leafGold : B.leaf; if (get(x, y - 1, z) !== B.grass) return;
  box(x, y, z, x, y + h, z, B.log); const R = 2 + (rnd() > .6);
  for (let j = h - 2; j <= h + 2; j++) { const r = j > h + 1 ? 1 : j > h ? R - 1 : R; for (let a = -r; a <= r; a++) for (let b = -r; b <= r; b++) { if (Math.abs(a) === r && Math.abs(b) === r && (r > 1 || rnd() < .5)) continue; if (!get(x + a, y + j, z + b)) set(x + a, y + j, z + b, L); } }
}
function lampPost(x, z) { if (get(x, G, z)) return; box(x, G, z, x, G + 3, z, B.postLog); set(x, G + 4, z, B.lantern); }

function hut(x, z, w, d, h, wall, door) {
  box(x, G, z, x + w, G + h, z + d, wall); box(x + 1, G, z + 1, x + w - 1, G + h, z + d - 1, 0); box(x, G - 1, z, x + w, G - 1, z + d, B.teak);
  for (let a = x + 2; a < x + w - 1; a += 3) { set(a, G + 1, z + d, B.glass); set(a, G + 1, z, B.glass); } for (let b = z + 2; b < z + d - 1; b += 3) { set(x, G + 1, b, B.glass); set(x + w, G + 1, b, B.glass); }
  const m = x + (w >> 1); box(m, G, z + d, m, G + 1, z + d, 0); set(m, G + h - 1, z + (d >> 1), B.lamp); set(m - 1, G + 2, z + d + 1, B.lantern);
  for (let k = 0; k <= (d + 2) >> 1; k++) box(x - 1, G + h + 1 + k, z - 1 + k, x + w + 1, G + h + 1 + k, z + d + 1 - k, (a, b, c) => (c === z - 1 + k || c === z + d + 1 - k || k === (d + 2) >> 1) ? B.roof : (a === x || a === x + w) ? wall : 0);
  set(x + 1, G, z + 1, B.slabWhite); set(x + 1, G, z + 2, B.slabClay); set(x + w - 1, G, z + 1, B.books);
}

export const KITES = [];
export function build() {
  // island
  for (let z = 0; z < NZ; z++) for (let x = 0; x < NX; x++) {
    const n = 3 * Math.sin(x * .09) + 2.4 * Math.sin(z * .11 + 1) + 1.6 * Math.sin((x + z) * .21), e = Math.min(x - 9, NX - 10 - x, z - 9, (z > 150 && Math.abs(x - 112) < 48 ? 178 : 184) - z) + (Math.abs(x - 112) < 50 && z > 150 ? 0 : n);
    if (e > 3) { box(x, 0, z, x, G - 4, z, B.stone); box(x, G - 3, z, x, G - 2, z, B.dirt); set(x, G - 1, z, B.grass); }
    else if (e > -5) { const y = Math.round(G - 1 - Math.max(0, (3 - e)) * .7); box(x, 0, z, x, y, z, B.sand); for (let j = y + 1; j <= G - 3; j++) set(x, j, z, B.water); }
    else { box(x, 0, z, x, 6, z, B.sand); for (let j = 7; j <= G - 3; j++) set(x, j, z, B.water); }
  }
  // ghat
  for (let k = 0; k < 6; k++) box(66, 4, 173 + k, 158, G - 1 - k, 173 + k, B.sandstone); for (let k = 0; k < 6; k++) box(66, G - k, 173 + k, 158, G + 3, 173 + k, 0); box(66, G - 1, 168, 158, G - 1, 172, B.paver);
  // garden paths
  box(109, G - 1, 116, 115, G - 1, 172, B.paver);
  for (const s of [-1, 1]) { for (let i = 0; i < 74; i++) { const x = CX + s * (18 + i), z = Math.round(140 + 9 * Math.sin(i * .11)); if (x > 14 && x < NX - 14) box(x, G - 1, z, x, G - 1, z + 2, B.paver); } for (let a = 0; a < 90; a++) { const t = a / 90 * 6.283; box(Math.round(CX + s * 62 + 13 * Math.cos(t)), G - 1, Math.round(118 + 11 * Math.sin(t)), Math.round(CX + s * 62 + 13 * Math.cos(t)) + 1, G - 1, Math.round(118 + 11 * Math.sin(t)) + 1, B.paver); } box(CX + s * 62 - 2, G - 1, 116, CX + s * 62 + 2, G - 1, 120, B.sandstone); for (const a of [-2, 2]) for (const b of [-2, 2]) box(CX + s * 62 + a, G, 118 + b, CX + s * 62 + a, G + 3, 118 + b, B.postLog); box(CX + s * 62 - 3, G + 4, 115, CX + s * 62 + 3, G + 4, 121, B.roof); box(CX + s * 62 - 2, G + 5, 116, CX + s * 62 + 2, G + 5, 120, B.roof); set(CX + s * 62, G + 3, 118, B.lantern); }
  // road, drop-off and village
  box(12, G - 1, 66, NX - 13, G - 1, 72, B.road); for (let x = 12; x < NX - 12; x++) if (x % 3) set(x, G - 1, 69, B.roadLine); box(12, G - 1, 73, NX - 13, G - 1, 75, B.paver); box(12, G - 1, 63, NX - 13, G - 1, 65, B.paver); box(106, G - 1, 73, 118, G - 1, 98, B.paver);
  tower(); stepwell(CX, 143);
  const walls = [B.plaster, B.clay, B.sandstone, B.marigold, B.indigo, B.stone, B.rose];
  for (let i = 0; i < 9; i++) { hut(20 + i * 21, 48, 9 + (i % 3), 9, 4 + (i % 2), walls[i % 7]); if (i % 2 === 0) hut(28 + i * 21, 24, 11, 10, 7, walls[(i + 3) % 7]); }
  for (const s of [-1, 1]) for (let i = 0; i < 9; i++) { lampPost(CX + s * (10 + i * 10), 76); lampPost(CX + s * 17, 118 + i * 6); lampPost(CX + s * (6 + i * 5), 167); }
  for (let i = 0; i < 330; i++) { const x = 14 + Math.floor(rnd() * (NX - 28)), z = 14 + Math.floor(rnd() * 158); if (Math.abs(x - CX) < 27 && z > 84 && z < 170 || z > 60 && z < 80 || z > 20 && z < 60 && rnd() < .8) continue; let ok = true; for (let a = -3; a <= 3 && ok; a++) for (let b = -3; b <= 3; b++) if (get(x + a, G, z + b) || get(x + a, G - 1, z + b) !== B.grass) { ok = false; break; } if (ok) tree(x, z, rnd() < .13); }
  for (let i = 0; i < 2600; i++) { const x = Math.floor(rnd() * NX), z = Math.floor(rnd() * NZ); if (get(x, G - 1, z) === B.grass && !get(x, G, z)) set(x, G, z, rnd() < .72 ? B.tuft : rnd() < .6 ? B.marigoldFlower : B.roseFlower); }
  // golden kites to find
  const h = (f, s, x, y, z) => [hx(s, x) + .5, floorY(f) + y + .6, hz(z) + .5];
  KITES.push(h(9, 'B', 19, 1, 7), h(9, 'B', 2, 1, 11), h(9, 'A', 9, 1, 5), h(3, 'B', 18, 1, -3), [122.5, TOP + 1.6, 106.5], [112.5, G - 6.4, 137.5], [50.5, G + .6, 118.5], [25.5, G + .6, 52.5]);
}
