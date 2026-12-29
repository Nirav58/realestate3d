// Camera moves. A pose is { p: position, q: orientation, fov }.
import * as THREE from 'three';

const M = new THREE.Matrix4(), UP = new THREE.Vector3(0, 1, 0);
export const look = (p, t) => new THREE.Quaternion().setFromRotationMatrix(M.lookAt(p, t, UP));
export const ease = (t) => t < .5 ? 8 * t ** 4 : 1 - 8 * (1 - t) ** 4;
export const soft = (t) => t * t * t * (t * (6 * t - 15) + 10);

/** stops: [{p, q, fov, w}] where w is the share of time at which the stop is reached (0..1). */
export function flight(stops, seconds, curve = soft) {
  const c = new THREE.CatmullRomCurve3(stops.map((s) => s.p), false, 'centripetal');
  const n = stops.length - 1;
  const w = stops.map((s, i) => s.w ?? i / n);
  const q = new THREE.Quaternion(), p = new THREE.Vector3();
  return {
    seconds,
    at(t, cam) {
      const e = curve(Math.min(Math.max(t, 0), 1));
      let i = 0; while (i < n - 1 && e > w[i + 1]) i++;
      const k = Math.min(Math.max((e - w[i]) / (w[i + 1] - w[i]), 0), 1);
      c.getPoint((i + k) / n, p);
      cam.position.copy(p);
      // smooth orientation: blend neighbouring slerps (quaternion Catmull-Rom would overshoot)
      const a = stops[i], b = stops[i + 1], s = k * k * (3 - 2 * k);
      q.copy(a.q).slerp(b.q, n > 1 ? .5 * (k + s) : k); cam.quaternion.copy(q);
      cam.fov = a.fov + (b.fov - a.fov) * s; cam.updateProjectionMatrix();
    },
  };
}

// ---- walking between rooms: a small graph of doorways (home metres: across, depth)
const NODE = {
  living: [12.6, 5.0], kitchen: [10.3, 5.75], hall: [8.6, 5.95], corridor: [6.4, 5.95], pdoor: [4.6, 5.92], pin: [3.9, 5.6],
  bdoor: [3.9, 6.6], bath: [3.8, 7.1], b2door: [8.52, 5.3], b2: [8.5, 4.4], foyer: [9.0, 6.6], out: [11.85, .1], deck: [11.6, -.75], mid: [10.7, 2.8],
};
const EDGE = [['mid', 'kitchen'], ['mid', 'out'], ['out', 'deck'], ['kitchen', 'hall'], ['hall', 'corridor'], ['corridor', 'pdoor'], ['pdoor', 'pin'], ['pin', 'bdoor'], ['bdoor', 'bath'], ['hall', 'b2door'], ['b2door', 'b2'], ['kitchen', 'foyer'], ['foyer', 'hall']];
const NEAR = { living: 'mid', kitchen: 'kitchen', primary: 'pin', bath: 'bath', bed2: 'b2', foyer: 'kitchen', balcony: 'deck' };

export function route(a, b) {
  const s = NEAR[a], e = NEAR[b], prev = { [s]: null }, dist = { [s]: 0 }, open = [s];
  const len = (m, n) => Math.hypot(NODE[m][0] - NODE[n][0], NODE[m][1] - NODE[n][1]);
  while (open.length) {
    open.sort((x, y) => dist[x] - dist[y]); const n = open.shift(); if (n === e) break;
    for (const [x, y] of EDGE) for (const [u, v] of [[x, y], [y, x]]) if (u === n) { const d = dist[n] + len(u, v); if (!(v in dist) || d < dist[v]) { dist[v] = d; prev[v] = n; open.push(v); } }
  }
  const r = []; for (let n = e; n; n = prev[n]) r.unshift(NODE[n]);
  return r;
}
