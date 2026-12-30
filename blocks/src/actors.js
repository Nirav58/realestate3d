// The player character, villagers, cows and rickshaws, all made of boxes.
import * as THREE from 'three';

const mats = new Map();
export const glow = { value: new THREE.Color(1, 1, 1) };
function mat(c) { if (!mats.has(c)) mats.set(c, new THREE.MeshBasicMaterial({ color: c })); return mats.get(c); }
const shade = [.80, .64, 1, .55, .86, .72];
function boxMesh(w, h, d, c, faces) {
  const g = new THREE.BoxGeometry(w, h, d), col = new Float32Array(g.attributes.position.count * 3); for (let f = 0; f < 6; f++) for (let k = 0; k < 4; k++) col.fill(shade[f], (f * 4 + k) * 3, (f * 4 + k) * 3 + 3); g.setAttribute('color', new THREE.BufferAttribute(col, 3));
  const make = (o) => { const m = new THREE.MeshBasicMaterial({ ...o, vertexColors: true }); m.userData.base = m.color.clone(); return m; };
  return new THREE.Mesh(g, faces ? [0, 1, 2, 3, 4, 5].map((i) => faces[i] ? make({ map: faces[i] }) : make({ color: c })) : make({ color: c }));
}
function pic(fn, n = 8) { const c = document.createElement('canvas'); c.width = c.height = n; const x = c.getContext('2d'); fn((a, b, col, w = 1, h = 1) => { x.fillStyle = col; x.fillRect(a, b, w, h); }); const t = new THREE.CanvasTexture(c); t.magFilter = t.minFilter = THREE.NearestFilter; t.generateMipmaps = false; t.colorSpace = THREE.SRGBColorSpace; return t; }

/** A person: head, turban or bun, flared top, arms and legs. Feet at y = 0, 1.8 high, facing -z. */
export function person({ skin = '#b97a4e', top = '#f7f2e8', trim = '#d2643a', legs = '#f3e9d8', turban = '#d8362f', hair = '#2a1d18', moustache = true } = {}) {
  const g = new THREE.Group(), P = {};
  const limb = (x, y, w, h, d, c) => { const p = new THREE.Group(); p.position.set(x, y, 0); const m = boxMesh(w, h, d, c); m.position.y = -h / 2; p.add(m); g.add(p); return p; };
  P.ll = limb(-.12, .72, .2, .72, .22, legs); P.lr = limb(.12, .72, .2, .72, .22, legs);
  for (const l of [P.ll, P.lr]) { const s = boxMesh(.21, .1, .3, '#6e3f22'); s.position.set(0, -.68, -.03); l.add(s); }
  const front = pic((p) => { p(0, 0, top, 8, 8); p(3, 0, trim, 2, 6); p(0, 6, trim, 8, 1); p(1, 2, '#f5a623'); p(6, 2, '#f5a623'); p(1, 4, '#34539a'); p(6, 4, '#34539a'); });
  const body = boxMesh(.5, .56, .28, top, [, , , , front, front]); body.position.y = 1.0; g.add(body);
  const skirt = boxMesh(.62, .16, .4, top); skirt.position.y = .74; g.add(skirt); const hem = boxMesh(.64, .05, .42, trim); hem.position.y = .67; g.add(hem);
  P.al = limb(-.33, 1.26, .16, .56, .2, top); P.ar = limb(.33, 1.26, .16, .56, .2, top); for (const a of [P.al, P.ar]) { const h = boxMesh(.15, .12, .18, skin); h.position.y = -.6; a.add(h); }
  const face = pic((p) => { p(0, 0, skin, 8, 8); p(1, 3, '#fff', 2, 1); p(5, 3, '#fff', 2, 1); p(2, 3, '#22160f'); p(5, 3, '#22160f'); p(1, 2, hair, 2, 1); p(5, 2, hair, 2, 1); if (moustache) p(2, 5, hair, 4, 1); p(3, 6, '#8f4a35', 2, 1); });
  P.head = new THREE.Group(); P.head.position.y = 1.3; const hd = boxMesh(.42, .42, .42, skin, [, , , , , face]); hd.position.y = .21; P.head.add(hd);
  if (turban) { const a = boxMesh(.52, .14, .52, turban), b = boxMesh(.42, .12, .42, turban), c = boxMesh(.14, .2, .08, '#f5a623'); a.position.y = .42; b.position.y = .53; c.position.set(.12, .58, -.24); P.head.add(a, b, c); }
  else { const a = boxMesh(.46, .16, .46, hair), b = boxMesh(.46, .4, .1, hair), c = boxMesh(.2, .2, .16, hair); a.position.y = .42; b.position.set(0, .22, .2); c.position.set(0, .3, .3); P.head.add(a, b, c); }
  g.add(P.head); g.userData.walk = (t, amt) => { const s = Math.sin(t) * amt; P.ll.rotation.x = s; P.lr.rotation.x = -s; P.al.rotation.x = -s * .8; P.ar.rotation.x = P.swing > 0 ? -1.4 : s * .8; }; g.userData.parts = P; return g;
}
export function cow(c = '#f7f2e8', patch = '#8a5a3a') {
  const g = new THREE.Group(), L = []; const add = (w, h, d, x, y, z, col) => { const m = boxMesh(w, h, d, col); m.position.set(x, y, z); g.add(m); return m; };
  add(.7, .7, 1.3, 0, 1.0, 0, c); add(.72, .4, .5, 0, 1.1, .25, patch); add(.3, .25, .4, 0, 1.45, -.25, c); add(.44, .44, .5, 0, 1.35, -.85, c); add(.34, .2, .14, 0, 1.22, -1.12, '#d9a58c'); for (const s of [-1, 1]) { add(.08, .26, .08, s * .22, 1.68, -.8, '#4b3a30'); add(.22, .1, .08, s * .32, 1.45, -.72, patch); add(.06, .08, .02, s * .13, 1.42, -1.11, '#1a1412'); } add(.74, .06, .2, 0, 1.2, -.62, '#f5a623');
  for (const x of [-.24, .24]) for (const z of [-.5, .5]) { const p = new THREE.Group(); p.position.set(x, .66, z); const m = boxMesh(.2, .66, .2, c); m.position.y = -.33; p.add(m); g.add(p); L.push(p); }
  g.userData.walk = (t, a) => L.forEach((l, i) => (l.rotation.x = Math.sin(t + (i % 3 ? Math.PI : 0)) * a * .7)); return g;
}
export function rickshaw() {
  const g = new THREE.Group(), W = []; const add = (w, h, d, x, y, z, col) => { const m = boxMesh(w, h, d, col); m.position.set(x, y, z); g.add(m); return m; };
  add(1.5, .5, 2.4, 0, .62, .1, '#2f8f5b'); add(1.5, .16, 2.4, 0, .92, .1, '#f5b52a'); add(1.56, .12, 1.9, 0, 2.05, .3, '#f5b52a'); add(1.5, .5, .1, 0, 1.72, 1.2, '#2f8f5b'); for (const x of [-.7, .7]) for (const z of [-.6, 1.2]) add(.08, 1.1, .08, x, 1.45, z, '#23262f');
  add(1.2, .22, .6, 0, 1.1, .75, '#d2643a'); add(1.2, .5, .12, 0, 1.35, 1.06, '#d2643a'); add(1.1, .7, .06, 0, 1.6, -.72, '#aee3f2'); add(.8, .4, .5, 0, .62, -1.2, '#2f8f5b'); add(.22, .22, .06, 0, .74, -1.46, '#fff2c4');
  for (const [x, z] of [[-.7, .9], [.7, .9], [0, -1.15]]) W.push(add(.2, .56, .56, x, .3, z, '#23262f')); const d = person({ turban: '#f5a623', top: '#c9b48a', trim: '#8f6a3e' }); d.scale.setScalar(.8); d.position.set(0, .5, -.25); g.add(d); g.userData.wheels = W; return g;
}
export function kiteMesh() { const g = new THREE.Group(); const c = ['#ffcf3f', '#ffe28a', '#ffb52a', '#fff0b8']; [[-1, 1], [1, 1], [-1, -1], [1, -1]].forEach(([a, b], i) => { const s = new THREE.Shape(); s.moveTo(0, 0); s.lineTo(a * .36, 0); s.lineTo(0, b * .46); const m = new THREE.Mesh(new THREE.ShapeGeometry(s), new THREE.MeshBasicMaterial({ color: c[i], side: THREE.DoubleSide })); g.add(m); }); const t = boxMesh(.06, .3, .03, '#d2643a'); t.position.y = -.6; g.add(t); return g; }
export function tint(o, k) { o.traverse((m) => { if (!m.isMesh) return; for (const q of [].concat(m.material)) if (q.userData.base) q.color.copy(q.userData.base).multiply(k); }); }
