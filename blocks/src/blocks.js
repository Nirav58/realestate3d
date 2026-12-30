// Block types and their 16 x 16 pixel textures, painted here in code. All original.
import * as THREE from 'three';

const S = 16, names = [], layers = [];
const rng = (s) => () => ((s = Math.imul(s ^ (s >>> 15), 2246822519) + 0x9e3779b9 | 0) >>> 0) / 4294967296;
const hex = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));

function paint(name, fn) {
  const d = new Uint8Array(S * S * 4), r = rng(names.length * 7919 + 13);
  const px = (x, y, c, a = 255) => { x &= 15; y &= 15; const i = (y * S + x) * 4, h = typeof c === 'string' ? hex(c) : c; d[i] = h[0]; d[i + 1] = h[1]; d[i + 2] = h[2]; d[i + 3] = a; };
  const each = (f) => { for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) { const c = f(x, y); if (c) px(x, y, c); } };
  fn({ px, each, r, pick: (...a) => a[Math.floor(r() * a.length)], tone: (c, k) => hex(c).map((v) => Math.max(0, Math.min(255, v * k))) });
  names.push(name); layers.push(d);
}
const speck = (...c) => (p) => p.each(() => p.pick(...c));
const cloth = (c) => (p) => p.each((x, y) => p.tone(c, ((x + y) % 2 ? .95 : 1.03) + (p.r() - .5) * .06));
const planks = (c, dark, n = 4) => (p) => { const h = S / n, off = [3, 11, 6, 14, 1, 9, 5, 12]; p.each((x, y) => { const row = Math.floor(y / h); if (y % h === h - 1) return dark; if (x === off[row]) return dark; return p.tone(c, .93 + p.r() * .10 + (((x * 7 + row * 5) % 11) < 2 ? -.07 : 0)); }); };

paint('grassTop', speck('#6aa84a', '#72b252', '#62a044', '#7abb58', '#6aa84a'));
paint('grassSide', (p) => p.each((x, y) => y < 3 + ((x * 5) % 3 === 0) + ((x * 3) % 7 === 0) ? p.pick('#6aa84a', '#62a044', '#72b252') : p.pick('#9a6b45', '#8f623e', '#a4744c')));
paint('dirt', speck('#9a6b45', '#8f623e', '#a4744c', '#875c3a'));
paint('sand', speck('#e6cf9c', '#dfc692', '#ecd7a8', '#e6cf9c'));
paint('sandstone', (p) => p.each((x, y) => (y === 7 || y === 15) ? '#b98f5c' : ((y < 7 ? x === 4 || x === 12 : x === 0 || x === 8) ? '#c39a66' : p.pick('#dcb67f', '#d6af77', '#e1bd88'))));
paint('stone', (p) => p.each((x, y) => (x === 15 || y === 15) ? '#c9c2b4' : p.pick('#ece6da', '#e6dfd1', '#f0ebe1')));
paint('paver', (p) => p.each((x, y) => ((x + (y >> 3) * 4) % 8 === 7 || y % 8 === 7) ? '#a18f76' : p.pick('#c5b397', '#bdaa8d', '#cbbaa0')));
paint('road', speck('#50535c', '#4b4e57', '#565963', '#50535c'));
paint('roadLine', (p) => p.each((x, y) => y > 6 && y < 10 && x < 11 ? '#f1ead6' : p.pick('#50535c', '#4b4e57', '#565963')));
paint('teak', planks('#b47542', '#81502b'));
paint('ash', planks('#dcbd8e', '#b89769'));
paint('deck', planks('#94603a', '#6a4227', 8));
paint('slat', (p) => p.each((x) => x % 4 === 3 ? '#4d2f1c' : x % 4 === 0 ? '#c78a53' : p.pick('#b27542', '#aa6e3c')));
paint('log', (p) => p.each((x) => x % 5 === 2 ? '#5a4030' : p.pick('#775843', '#6e503c', '#7f5f49')));
paint('logTop', (p) => p.each((x, y) => { const d = Math.max(Math.abs(x - 7.5), Math.abs(y - 7.5)); return d > 6.6 ? '#6e503c' : Math.floor(d) % 2 ? '#c79d6d' : '#b58a5b'; }));
paint('leaf', (p) => p.each((x, y) => { if (p.r() < .13) { p.px(x, y, '#2e5a2a', 0); return null; } return p.pick('#4c8a3c', '#437c35', '#579846', '#3b6f30'); }));
paint('leafGold', (p) => p.each((x, y) => { if (p.r() < .13) { p.px(x, y, '#a05c1c', 0); return null; } return p.pick('#f0a22e', '#e8902a', '#f6b545', '#dc7d25'); }));
paint('plaster', speck('#f3e9d8', '#efe4d1', '#f6eede', '#f3e9d8'));
paint('indigo', cloth('#34539a')); paint('clay', cloth('#d2643a')); paint('white', cloth('#f7f2e8')); paint('marigold', cloth('#f5a623')); paint('rose', cloth('#d8456b'));
paint('rug', (p) => p.each((x, y) => { const d = Math.abs((x % 8) - 3.5) + Math.abs((y % 8) - 3.5); return d < 1.5 ? '#d2643a' : d < 3 ? '#f7f2e8' : d < 4 ? '#34539a' : p.pick('#e9dcc2', '#e3d5b8'); }));
paint('print', (p) => p.each((x, y) => { const u = x % 8 - 3.5, v = y % 8 - 3.5, d = Math.hypot(u, v); return d < 1.2 ? '#f5a623' : d < 3.2 && (Math.abs(u) < 1 || Math.abs(v) < 1 || Math.abs(Math.abs(u) - Math.abs(v)) < .6) ? '#f7f2e8' : '#34539a'; }));
paint('zellige', (p) => { const c = ['#2f7d68', '#3a907a', '#276b59', '#46a088', '#33836d']; const t = Array.from({ length: 16 }, () => p.pick(...c)); p.each((x, y) => (x % 4 === 3 || y % 4 === 3) ? '#a9c6b8' : t[(y >> 2) * 4 + (x >> 2)]); });
paint('quartz', (p) => p.each((x, y) => (x + (y >> 1) === 13 || x === 3 + (y >> 2) && y > 6) ? '#e6e0d6' : p.pick('#faf7f1', '#f6f2eb', '#fcfaf5')));
paint('cab', (p) => p.each((x, y) => x === 0 || x === 15 || y === 15 ? '#2d4640' : x === 12 && y > 5 && y < 10 ? '#e0a848' : p.pick('#42645b', '#3e5f56')));
paint('brass', (p) => p.each((x, y) => (x + y) % 8 === 0 ? '#ffdf8e' : p.pick('#e4a93f', '#dca036', '#ecb44b')));
paint('dark', speck('#23262f', '#1f222a', '#272a34'));
paint('screen', (p) => p.each((x, y) => x === 0 || y === 0 || x === 15 || y === 15 ? '#2b2e38' : (x - y > 3 && x - y < 7) ? '#2a3a55' : '#141a28'));
paint('glass', (p) => p.each((x, y) => { const e = x === 0 || y === 0; p.px(x, y, e ? '#e9fbff' : (x - y === 4 || x - y === 5) ? '#f4feff' : '#aee3f2', e ? 150 : (x - y === 4 || x - y === 5) ? 120 : 44); }));
paint('water', (p) => p.each((x, y) => { p.px(x, y, ((x + ((y >> 2) * 5)) % 13 < 3 && y % 4 === 1) ? '#8fe0ee' : p.pick('#2fa3c9', '#2b9bc2', '#35abcf'), 190); }));
paint('pool', (p) => p.each((x, y) => { p.px(x, y, (x * 3 + y * 5) % 17 < 2 ? '#d6fffb' : p.pick('#3fd6d6', '#38cbd0', '#4ae0dd'), 190); }));
paint('lamp', (p) => p.each((x, y) => { const e = x === 0 || y === 0 || x === 15 || y === 15; return e ? '#e4a93f' : p.pick('#fff2c4', '#ffe9a8', '#fff7da'); }));
paint('lantern', (p) => p.each((x, y) => y < 2 || y > 13 ? '#a5532f' : (x % 5 === 0) ? '#ffcf70' : p.pick('#fff0bf', '#ffe6a0')));
paint('halo', (p) => p.each((x, y) => { const d = Math.hypot(x - 7.5, y - 7.5); return d < 5 ? p.pick('#bfe6ee', '#cdeef4') : d < 7 ? '#fff3cf' : '#2f7d68'; }));
paint('bookSide', (p) => { const c = Array.from({ length: 16 }, () => p.pick('#34539a', '#d2643a', '#f7f2e8', '#2f7d68', '#f5a623')); p.each((x, y) => y % 8 === 7 ? '#81502b' : y % 8 < 1 + (x >> 1) % 2 ? '#4d2f1c' : c[(x >> 1) + (y >> 3) * 8]); });
paint('fridge', (p) => p.each((x, y) => x === 0 || x === 15 ? '#9fa9ad' : x === 3 ? '#7f8a8f' : y === 15 ? '#a9b3b7' : '#cfd8da'));
paint('hob', (p) => p.each((x, y) => { const d = Math.min(Math.hypot(x - 4, y - 4), Math.hypot(x - 11, y - 4), Math.hypot(x - 4, y - 11), Math.hypot(x - 11, y - 11)); return d < 2.6 && d > 1.4 ? '#e8653b' : '#1f222a'; }));
paint('kite', (p) => p.each((x, y) => { const d = Math.abs(x - 7.5) + Math.abs(y - 7.5); return d > 8 ? '#efe3cc' : x < 8 ? (y < 8 ? '#d2643a' : '#34539a') : (y < 8 ? '#f5a623' : '#2f7d68'); }));
paint('sunArt', (p) => p.each((x, y) => Math.hypot(x - 9, y - 5) < 3.3 ? '#f5a623' : y > 11 + Math.sin(x * .8) ? '#34539a' : y > 8 + Math.sin(x * .6 + 2) ? '#8ea4c8' : '#efe3cc'));
paint('grassTuft', (p) => p.each((x, y) => { const h = [9, 4, 11, 6, 13, 7, 10, 3, 12, 6, 14, 8, 5, 11, 7, 12][x]; if (15 - y < h) return p.pick('#5c9c44', '#6fb050', '#4d8a3a'); p.px(x, y, '#5c9c44', 0); return null; }));
const flower = (c) => (p) => p.each((x, y) => { const d = Math.hypot(x - 7.5, y - 4.5); if (d < 1.3) return '#ffe28a'; if (d < 3.6) return c; if ((x === 7 || x === 8) && y > 6) return '#4d8a3a'; if (y > 10 && y < 13 && Math.abs(x - 7.5) < 4) return '#5c9c44'; p.px(x, y, c, 0); return null; });
paint('marigoldFlower', flower('#f5921e')); paint('roseFlower', flower('#e0527a'));
paint('diya', (p) => p.each((x, y) => { const f = Math.hypot((x - 7.5) * 1.6, y - 8); if (f < 2.6) return '#fff0a8'; if (f < 4.2 && y < 11) return '#ff9d2e'; if (y > 10 && Math.abs(x - 7.5) < 6 - (y - 11) * .9) return '#b4552e'; p.px(x, y, '#ff9d2e', 0); return null; }));
paint('mandir', (p) => p.each((x, y) => { const a = Math.hypot(x - 7.5, (y - 8) * .9); return y > 7 && Math.abs(x - 7.5) < 5 || a < 5 ? (Math.hypot(x - 7.5, y - 10) < 3 ? '#ffd257' : '#8a3d22') : p.pick('#e4a93f', '#dca036'); }));
paint('jali', (p) => p.each((x, y) => { const d = (Math.abs(x % 8 - 3.5) + Math.abs(y % 8 - 3.5)); if (d > 1.6 && d < 3.6) { p.px(x, y, '#dcb67f', 0); return null; } return p.pick('#e1bd88', '#d6af77'); }));
paint('roof', (p) => p.each((x, y) => (y % 4 === 3) ? '#8f3f24' : ((x + (y >> 2) * 2) % 4 === 3) ? '#a94e2d' : p.pick('#c8623a', '#c05b34')));
paint('winSmall', (p) => p.each((x, y) => x < 3 || x > 12 || y < 3 || y > 12 ? p.pick('#f0d9b0', '#ead2a7') : x === 7 || x === 8 || y === 7 ? '#81502b' : (x + y) % 7 === 0 ? '#ffe9a8' : '#7fc4dc'));

export const L = Object.fromEntries(names.map((n, i) => [n, i]));
const T = (a, b = a, c = a) => [L[a], L[b], L[c]];      // top, side, bottom
const def = [null];
export const B = { air: 0 };
function add(name, t, o = {}) { def.push({ name, t: T(...[].concat(t)), solid: true, opaque: true, light: 0, shape: 0, ...o }); B[name] = def.length - 1; }
// shape: 0 cube, 1 half slab, 2 crossed plant, 3 carpet, 4 post
add('grass', ['grassTop', 'grassSide', 'dirt']); add('dirt', 'dirt'); add('sand', 'sand'); add('sandstone', 'sandstone'); add('stone', 'stone'); add('paver', 'paver'); add('road', 'road'); add('roadLine', ['roadLine', 'road', 'road']);
add('teak', 'teak'); add('ash', 'ash'); add('deck', 'deck'); add('slat', ['teak', 'slat', 'teak']); add('log', ['logTop', 'log', 'logTop']); add('leaf', 'leaf', { opaque: false, dim: 1 }); add('leafGold', 'leafGold', { opaque: false, dim: 1 });
add('plaster', 'plaster'); add('indigo', 'indigo'); add('clay', 'clay'); add('white', 'white'); add('marigold', 'marigold'); add('rose', 'rose'); add('print', 'print'); add('zellige', 'zellige'); add('quartz', 'quartz'); add('cab', ['quartz', 'cab', 'dark']); add('brass', 'brass'); add('dark', 'dark'); add('screen', ['dark', 'screen', 'dark']);
add('glass', 'glass', { opaque: false, clear: true }); add('rail', 'glass', { opaque: false, clear: true, tall: 1.6 }); add('water', 'water', { opaque: false, solid: false, clear: true, liquid: true, dim: 1 }); add('pool', 'pool', { opaque: false, solid: false, clear: true, liquid: true, light: 11 });
add('lamp', 'lamp', { light: 15 }); add('lantern', 'lantern', { light: 14, opaque: false }); add('halo', ['zellige', 'halo', 'zellige'], { light: 12 }); add('books', ['teak', 'bookSide', 'teak']); add('fridge', 'fridge'); add('hob', ['hob', 'cab', 'dark']); add('kite', ['white', 'kite', 'white']); add('sunArt', ['white', 'sunArt', 'white']);
add('mandir', ['brass', 'mandir', 'brass'], { light: 12 }); add('jali', 'jali', { opaque: false }); add('roof', 'roof'); add('house', ['roof', 'winSmall', 'dirt'], { light: 0 });
add('slabTeak', 'teak', { opaque: false, shape: 1 }); add('slabIndigo', 'indigo', { opaque: false, shape: 1 }); add('slabWhite', 'white', { opaque: false, shape: 1 }); add('slabClay', 'clay', { opaque: false, shape: 1 }); add('slabQuartz', 'quartz', { opaque: false, shape: 1 }); add('slabSand', 'sandstone', { opaque: false, shape: 1 }); add('slabBrass', 'brass', { opaque: false, shape: 1 });
add('rug', 'rug', { opaque: false, shape: 3, solid: false }); add('rugIndigo', 'indigo', { opaque: false, shape: 3, solid: false }); add('tuft', 'grassTuft', { opaque: false, shape: 2, solid: false }); add('marigoldFlower', 'marigoldFlower', { opaque: false, shape: 2, solid: false }); add('roseFlower', 'roseFlower', { opaque: false, shape: 2, solid: false }); add('diya', 'diya', { opaque: false, shape: 2, solid: false, light: 11 });
add('post', 'teak', { opaque: false, shape: 4 }); add('postBrass', 'brass', { opaque: false, shape: 4 }); add('postLog', ['logTop', 'log', 'logTop'], { opaque: false, shape: 4 });
export const DEF = def;
export const HOTBAR = ['teak', 'stone', 'sandstone', 'indigo', 'clay', 'marigold', 'glass', 'lamp', 'leaf'];

export function makeTexture() {
  const N = layers.length, d = new Uint8Array(S * S * 4 * N);
  layers.forEach((l, i) => {
    // give see-through pixels a neighbouring colour so that distant mip levels do not darken
    d.set(l, i * S * S * 4);
  });
  const t = new THREE.DataArrayTexture(d, S, S, N);
  t.format = THREE.RGBAFormat; t.magFilter = THREE.NearestFilter; t.minFilter = THREE.NearestMipmapLinearFilter; t.generateMipmaps = true; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 4;
  t.colorSpace = THREE.SRGBColorSpace; t.needsUpdate = true; return t;
}
/** Small picture of a block for buttons. */
export function icon(name) {
  const c = document.createElement('canvas'); c.width = c.height = S; const x = c.getContext('2d'); const l = layers[DEF[B[name]].t[1]];
  x.putImageData(new ImageData(new Uint8ClampedArray(l.map((v, i) => name === 'glass' && i % 4 === 3 ? Math.min(255, v + 90) : v)), S, S), 0, 0); return c.toDataURL();
}
