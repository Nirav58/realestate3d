// Storage, light and meshing for the block world.
import * as THREE from 'three';
import { DEF, B } from './blocks.js';

export const NX = 224, NY = 112, NZ = 224, C = 16;
const A = NX * NZ;
export const at = (x, y, z) => x + z * NX + y * A;
export const id = new Uint8Array(NX * NY * NZ);
const sun = new Uint8Array(id.length), lit = new Uint8Array(id.length);
const OP = DEF.map((d) => !!d?.opaque), LI = DEF.map((d) => d?.light || 0), DIM = DEF.map((d) => d?.dim || 0);

export const inside = (x, y, z) => x >= 0 && y >= 0 && z >= 0 && x < NX && y < NY && z < NZ;
export const get = (x, y, z) => inside(x, y, z) ? id[at(x, y, z)] : 0;
export const set = (x, y, z, b) => { if (inside(x, y, z)) id[at(x, y, z)] = b; };

// ---------------------------------------------------------------- light (flood fill, 0..15)
const Q = new Int32Array(1 << 22), MASK = Q.length - 1;
function flood(f, tail, box) {
  let head = 0; const D = [1, -1, NX, -NX, A, -A];
  while (head !== tail) {
    const i = Q[head]; head = (head + 1) & MASK; const v = f[i]; if (v < 2) continue;
    const x = i % NX, z = ((i / NX) | 0) % NZ, y = (i / A) | 0;
    for (let k = 0; k < 6; k++) {
      if (k === 0 && x === NX - 1 || k === 1 && x === 0 || k === 2 && z === NZ - 1 || k === 3 && z === 0 || k === 4 && y === NY - 1 || k === 5 && y === 0) continue;
      const j = i + D[k], b = id[j]; if (OP[b]) continue;
      const n = v - 1 - DIM[b]; if (f[j] < n) { f[j] = n; Q[tail] = j; tail = (tail + 1) & MASK; }
    }
  }
}
export function lightAll() {
  sun.fill(0); lit.fill(0); let t = 0;
  for (let z = 0; z < NZ; z++) for (let x = 0; x < NX; x++) { let v = 15; for (let y = NY - 1; y >= 0 && v; y--) { const i = at(x, y, z), b = id[i]; if (OP[b]) break; v = Math.max(0, v - DIM[b]); sun[i] = v; } }
  // only cells next to darker ones need to spread
  for (let y = 0; y < NY; y++) for (let z = 1; z < NZ - 1; z++) for (let x = 1; x < NX - 1; x++) { const i = at(x, y, z), v = sun[i]; if (v > 1 && (sun[i + 1] < v - 1 || sun[i - 1] < v - 1 || sun[i + NX] < v - 1 || sun[i - NX] < v - 1)) { Q[t++] = i; if (t > MASK - 8) { flood(sun, t); t = 0; } } }
  flood(sun, t); t = 0;
  for (let i = 0; i < id.length; i++) if (LI[id[i]]) { lit[i] = LI[id[i]]; Q[t++] = i; }
  flood(lit, t);
}
/** Re-light the neighbourhood of an edit. */
export function lightNear(cx, cy, cz) {
  const R = 15, x0 = Math.max(1, cx - R), x1 = Math.min(NX - 2, cx + R), z0 = Math.max(1, cz - R), z1 = Math.min(NZ - 2, cz + R), y0 = Math.max(0, cy - R - 12), y1 = Math.min(NY - 1, cy + R);
  let t = 0;
  for (const f of [sun, lit]) {
    t = 0;
    for (let y = y0; y <= y1; y++) for (let z = z0; z <= z1; z++) for (let x = x0; x <= x1; x++) f[at(x, y, z)] = 0;
    for (let z = z0; z <= z1; z++) for (let x = x0; x <= x1; x++) {
      if (f === sun) { let v = y1 === NY - 1 ? 15 : sun[at(x, y1 + 1, z)]; const direct = v === 15; for (let y = y1; y >= y0 && v; y--) { const i = at(x, y, z), b = id[i]; if (OP[b]) break; v = Math.max(0, v - DIM[b] - (direct ? 0 : 1)); f[i] = v; Q[t++] = i; } }
      else for (let y = y0; y <= y1; y++) { const i = at(x, y, z); if (LI[id[i]]) { f[i] = LI[id[i]]; Q[t++] = i; } }
    }
    const shell = (x, y, z) => { if (x < 0 || y < 0 || z < 0 || x >= NX || y >= NY || z >= NZ) return; const i = at(x, y, z); if (f[i] > 1) Q[t++] = i; };
    for (let y = y0; y <= y1; y++) { for (let z = z0; z <= z1; z++) { shell(x0 - 1, y, z); shell(x1 + 1, y, z); } for (let x = x0; x <= x1; x++) { shell(x, y, z0 - 1); shell(x, y, z1 + 1); } }
    for (let z = z0; z <= z1; z++) for (let x = x0; x <= x1; x++) { shell(x, y0 - 1, z); shell(x, y1 + 1, z); }
    flood(f, t);
  }
}

// ---------------------------------------------------------------- meshing
// face: normal, then four corners in order (counter clockwise from outside), with u,v
const FACES = [
  { n: [0, 1, 0], c: [[0, 1, 1], [1, 1, 1], [1, 1, 0], [0, 1, 0]], t: 0, s: 1 },
  { n: [0, -1, 0], c: [[0, 0, 0], [1, 0, 0], [1, 0, 1], [0, 0, 1]], t: 2, s: .55 },
  { n: [0, 0, 1], c: [[0, 0, 1], [1, 0, 1], [1, 1, 1], [0, 1, 1]], t: 1, s: .86 },
  { n: [0, 0, -1], c: [[1, 0, 0], [0, 0, 0], [0, 1, 0], [1, 1, 0]], t: 1, s: .72 },
  { n: [1, 0, 0], c: [[1, 0, 1], [1, 0, 0], [1, 1, 0], [1, 1, 1]], t: 1, s: .8 },
  { n: [-1, 0, 0], c: [[0, 0, 0], [0, 0, 1], [0, 1, 1], [0, 1, 0]], t: 1, s: .64 },
];
const UV = [[0, 1], [1, 1], [1, 0], [0, 0]];

export function mesh(x0, y0, z0, x1, y1, z1, top = NY) {
  const out = [{ p: [], a: [], l: [], i: [] }, { p: [], a: [], l: [], i: [] }];
  const G = (x, y, z) => y >= top ? 0 : get(x, y, z);
  const op = (x, y, z) => OP[G(x, y, z)];
  const S = (x, y, z) => y >= NY ? 15 : inside(x, y, z) ? sun[at(x, y, z)] : 12, K = (x, y, z) => inside(x, y, z) ? lit[at(x, y, z)] : 0;
  const quad = (o, P, layer, uv, light, ao) => {
    const b = o.p.length / 3; for (let k = 0; k < 4; k++) { o.p.push(P[k][0], P[k][1], P[k][2]); o.a.push(uv[k][0] * 16, uv[k][1] * 16, layer, 0); o.l.push(light[k][0], light[k][1], ao[k], light[k][2]); }
    if (ao[0] + ao[2] < ao[1] + ao[3]) o.i.push(b + 1, b + 2, b + 3, b + 1, b + 3, b); else o.i.push(b, b + 1, b + 2, b, b + 2, b + 3);
  };
  for (let y = y0; y < y1; y++) for (let z = z0; z < z1; z++) for (let x = x0; x < x1; x++) {
    const b = G(x, y, z); if (!b) continue; const d = DEF[b], o = out[d.clear ? 1 : 0];
    if (d.shape >= 2) {
      const s = S(x, y, z) * 17, l = Math.max(K(x, y, z), d.light) * 17, li = [[s, l, 255], [s, l, 255], [s, l, 255], [s, l, 255]], ao = [255, 255, 255, 255], L = d.t[1];
      if (d.shape === 2) for (const [ax, az, bx, bz] of [[.1, .1, .9, .9], [.9, .9, .1, .1], [.1, .9, .9, .1], [.9, .1, .1, .9]]) quad(o, [[x + ax, y, z + az], [x + bx, y, z + bz], [x + bx, y + .95, z + bz], [x + ax, y + .95, z + az]], L, UV, li, ao);
      else if (d.shape === 3) quad(o, FACES[0].c.map((c) => [x + c[0], y + .06, z + c[2]]), d.t[0], UV, li, ao);
      else { const m = [.36, .64]; for (let f = 0; f < 6; f++) { const F = FACES[f]; if (f === 0 && G(x, y + 1, z) === b || f === 1 && G(x, y - 1, z) === b) continue; const q = F.s * 255; quad(o, F.c.map((c) => [x + m[c[0]], y + c[1], z + m[c[2]]]), d.t[F.t], f < 2 ? UV.map((u) => [.36 + u[0] * .28, .36 + u[1] * .28]) : UV.map((u) => [.36 + u[0] * .28, u[1]]), li.map((v) => [v[0], v[1], q]), ao); } }
      continue;
    }
    const h = d.shape === 1 ? .5 : d.liquid && G(x, y + 1, z) !== b ? .86 : 1;
    for (let f = 0; f < 6; f++) {
      const F = FACES[f], [nx, ny, nz] = F.n, n = G(x + nx, y + ny, z + nz);
      if (!(f === 0 && h < 1)) {
        if (OP[n]) continue;
        if (n === b && (d.shape !== 1 || f > 1)) continue;
        if (d.clear && DEF[n]?.clear && !!DEF[n].liquid === !!d.liquid) continue;
      }
      const li = [], ao = [], P = [], up = f === 0 && h < 1;
      for (let k = 0; k < 4; k++) {
        const c = F.c[k]; P.push([x + c[0], y + c[1] * h, z + c[2]]);
        // the four cells touching this corner in front of the face
        const s = [c[0] * 2 - 1, c[1] * 2 - 1, c[2] * 2 - 1], t = [0, 1, 2].filter((q) => !F.n[q]);
        const fx = x + (up ? 0 : nx), fy = y + (up ? 0 : ny), fz = z + (up ? 0 : nz), e1 = [0, 0, 0], e2 = [0, 0, 0]; e1[t[0]] = s[t[0]]; e2[t[1]] = s[t[1]];
        const o1 = op(fx + e1[0], fy + e1[1], fz + e1[2]), o2 = op(fx + e2[0], fy + e2[1], fz + e2[2]), o3 = op(fx + e1[0] + e2[0], fy + e1[1] + e2[1], fz + e1[2] + e2[2]);
        let ss = S(fx, fy, fz), kk = K(fx, fy, fz), m = 1;
        const acc = (X, Y, Z) => { ss += S(X, Y, Z); kk += K(X, Y, Z); m++; };
        if (!o1) acc(fx + e1[0], fy + e1[1], fz + e1[2]); if (!o2) acc(fx + e2[0], fy + e2[1], fz + e2[2]); if (!o3 && !(o1 && o2)) acc(fx + e1[0] + e2[0], fy + e1[1] + e2[1], fz + e1[2] + e2[2]);
        li.push([ss / m * 17, Math.max(kk / m, d.light) * 17, F.s * 255]); ao.push(d.light ? 255 : [105, 160, 210, 255][o1 && o2 ? 0 : 3 - o1 - o2 - o3]);
      }
      const uv = f > 1 && h < 1 ? UV.map((u) => [u[0], u[1] ? 1 : 1 - h]) : UV;
      quad(o, P, d.t[F.t], uv, li, ao);
    }
  }
  return out.map((o) => {
    if (!o.i.length) return null; const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(o.p, 3)); g.setAttribute('aTex', new THREE.Uint8BufferAttribute(o.a, 4)); g.setAttribute('aLight', new THREE.Uint8BufferAttribute(o.l, 4, true)); g.setIndex(o.i); g.computeBoundingSphere(); return g;
  });
}

// ---------------------------------------------------------------- walking a ray through blocks
export function cast(o, d, far, hitLiquid = false) {
  let x = Math.floor(o.x), y = Math.floor(o.y), z = Math.floor(o.z); const s = [Math.sign(d.x), Math.sign(d.y), Math.sign(d.z)], inv = [1 / Math.abs(d.x || 1e-9), 1 / Math.abs(d.y || 1e-9), 1 / Math.abs(d.z || 1e-9)];
  const t = [(s[0] > 0 ? x + 1 - o.x : o.x - x) * inv[0], (s[1] > 0 ? y + 1 - o.y : o.y - y) * inv[1], (s[2] > 0 ? z + 1 - o.z : o.z - z) * inv[2]]; let n = [0, 0, 0], k = 0;
  while (k < far) {
    const b = get(x, y, z), D = DEF[b]; if (b && (hitLiquid || !D.liquid)) return { x, y, z, n, b, t: k };
    const a = t[0] < t[1] ? (t[0] < t[2] ? 0 : 2) : (t[1] < t[2] ? 1 : 2); k = t[a]; t[a] += inv[a]; n = [0, 0, 0]; n[a] = -s[a]; if (a === 0) x += s[0]; else if (a === 1) y += s[1]; else z += s[2];
  }
  return null;
}
export const lightValue = (x, y, z) => inside(x, y, z) ? [sun[at(x, y, z)], lit[at(x, y, z)]] : [15, 0];
