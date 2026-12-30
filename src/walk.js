// Where can a person stand? A 10 cm grid of the home, filled in from the real geometry.
const X0 = -1, Z0 = -11, W = 200, H = 150, S = 10;      // cells per metre
export class Floor {
  constructor() { this.g = new Uint8Array(W * H); }
  /** positions: flat xyz array in home metres (x across, y up, z = -depth). Anything between knee and head height blocks. */
  add(p, index, m) {
    const n = index ? index.count : p.count, v = [[0, 0, 0], [0, 0, 0], [0, 0, 0]];
    for (let i = 0; i < n; i += 3) {
      for (let k = 0; k < 3; k++) { const j = index ? index.getX(i + k) : i + k; let x = p.getX(j), y = p.getY(j), z = p.getZ(j); if (m) { const e = m.elements; [x, y, z] = [e[0] * x + e[4] * y + e[8] * z + e[12], e[1] * x + e[5] * y + e[9] * z + e[13], e[2] * x + e[6] * y + e[10] * z + e[14]]; } v[k][0] = x; v[k][1] = y; v[k][2] = z; }
      const [a, b, c] = v, lo = Math.min(a[1], b[1], c[1]), hi = Math.max(a[1], b[1], c[1]); if (hi < .22 || lo > 1.75) continue;
      const q = Math.min(60, Math.ceil(Math.max(Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]), Math.hypot(c[0] - a[0], c[1] - a[1], c[2] - a[2])) * S * 1.3) + 1);
      for (let s = 0; s <= q; s++) for (let t = 0; t <= q - s; t++) { const f = s / q, h = t / q, y = a[1] + (b[1] - a[1]) * f + (c[1] - a[1]) * h; if (y < .22 || y > 1.75) continue; const x = Math.floor((a[0] + (b[0] - a[0]) * f + (c[0] - a[0]) * h - X0) * S), z = Math.floor((a[2] + (b[2] - a[2]) * f + (c[2] - a[2]) * h - Z0) * S); if (x >= 0 && z >= 0 && x < W && z < H) this.g[x + z * W] = 1; }
    }
  }
  free(x, z, r = .24) { if (z > 2.2 || x < .1 || x > 16.9 || z < -9.8) return false; const a = Math.floor((x - r - X0) * S), b = Math.floor((x + r - X0) * S), c = Math.floor((z - r - Z0) * S), d = Math.floor((z + r - Z0) * S); for (let j = c; j <= d; j++) for (let i = a; i <= b; i++) { const u = (i + .5) / S + X0 - x, v = (j + .5) / S + Z0 - z; if (u * u + v * v <= r * r && this.g[i + j * W]) return false; } return true; }
  /** Moves p = {x, z} by dx, dz, sliding along walls. Returns the distance actually covered. */
  move(p, dx, dz) {
    const n = Math.max(1, Math.ceil(Math.hypot(dx, dz) / .06)), x0 = p.x, z0 = p.z; dx /= n; dz /= n; const stuck = !this.free(p.x, p.z);
    for (let i = 0; i < n; i++) { if (stuck && !this.free(p.x + dx, p.z + dz)) { const nx = p.x + dx, nz = p.z + dz; if (nx > .3 && nx < 16.7 && nz < 2.1 && nz > -9.7 && Math.hypot(nx - x0, nz - z0) < .9) { p.x = nx; p.z = nz; } continue; } if (this.free(p.x + dx, p.z + dz)) { p.x += dx; p.z += dz; } else if (this.free(p.x + dx, p.z)) p.x += dx; else if (this.free(p.x, p.z + dz)) p.z += dz; }
    return Math.hypot(p.x - x0, p.z - z0);
  }
}
