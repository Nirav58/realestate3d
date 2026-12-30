import * as THREE from 'three';
import { plain } from './load.js';
import { Floor } from './walk.js';
import { bake, vertexBaked, colourMap, tex } from './baked.js';

// Boxes used for reflections, [min, max, probe] in home metres (x across, y up, z = -depth).
const PROBES = {
  living: [[9.4, 0, -10], [17, 2.95, 0], [13.2, 1.5, -3.6]], kitchen: [[9.4, 0, -10], [17, 2.95, 0], [13.0, 1.5, -6.6]],
  primary: [[0, 0, -6.5], [4.8, 2.95, 0], [3.0, 1.5, -4.6]], bath: [[0, 0, -10], [4.8, 2.6, -6.65], [2.6, 1.5, -8.2]],
  bed2: [[4.95, 0, -5.2], [9.25, 2.95, 0], [7.6, 1.5, -2.4]], balcony: [[-.2, 0, 0], [17.2, 2.7, 60], [10.6, 1.5, 1.3]],
};

/** Two inside walls end exactly flush with the front wall; the two surfaces would flicker, so the hidden end caps go. */
function unflush(g) {
  const p = g.attributes.position, x = g.index; if (!x) return 0; let n = 0;
  for (let i = 0; i < x.count; i += 3) { const v = [0, 1, 2].map((k) => x.getX(i + k)); if (v.every((j) => Math.abs(p.getZ(j)) < .003) && [[4.8, 4.95], [9.25, 9.4]].some(([a, b]) => v.every((j) => p.getX(j) > a - .004 && p.getX(j) < b + .004))) { x.setX(i + 1, v[0]); x.setX(i + 2, v[0]); n++; } }
  g.userData.capped = n; return n;
}
export async function makeHome(gltf, small) {
  const g = new THREE.Group();
  const s = small ? '_s' : '';
  const lm = Object.fromEntries(await Promise.all(['shell', 'furn', 'soft'].map(async (n) => [n, await tex(`assets/lm_${n}${s}.webp`, { srgb: false, repeat: false, aniso: 4, channel: 1 })])));
  const origin = { value: new THREE.Vector3() }, mirror = { value: new THREE.Vector3(1, 1, 1) };
  const byRoom = {}, floor = new Floor();
  const meshes = plain(gltf);
  for (const o of meshes) {
    if (o.userData.atlas === 'shell') unflush(o.geometry);
    const src = o.material, [base, room] = src.name.split('@');
    const atlas = o.userData.atlas;
    if (atlas === 'shell' || atlas === 'furn' || atlas === 'soft' || base === 'glass') floor.add(o.geometry.attributes.position, o.geometry.index);
    const map = await colourMap(base);
    let m;
    if (atlas === 'glow') m = new THREE.MeshBasicMaterial({ color: src.emissive.clone().multiplyScalar({ globe: 1.9, cove: 1.9, bulb: 5, shade: 1.25, flame: 6 }[base] || 3) });
    else if (atlas === 'flat') m = new THREE.MeshBasicMaterial({ color: '#22315f' });
    else if (atlas === 'glass') m = new THREE.MeshStandardMaterial({ color: '#000000', roughness: .04, metalness: 0, transparent: true, opacity: .07, envMapIntensity: 2.2, side: THREE.DoubleSide, depthWrite: false });
    else if (atlas === 'veg' && base === 'brass') m = new THREE.MeshBasicMaterial({ color: '#8a6636' });
    else if (atlas === 'veg') m = vertexBaked(new THREE.MeshBasicMaterial({ color: src.color, side: base === 'leaf' ? THREE.DoubleSide : THREE.FrontSide }), base === 'leaf' ? 1.0 : .7);
    else {
      m = new THREE.MeshStandardMaterial({ color: map ? '#ffffff' : src.color, map, roughness: src.roughness, metalness: src.metalness, lightMap: lm[atlas], side: atlas === 'shell' ? THREE.FrontSide : THREE.DoubleSide });
    }
    if (m.isMeshStandardMaterial) {
      const [a, b, p] = PROBES[room] || PROBES.living;
      (byRoom[room] ||= []).push(m);
      bake(m, { gain: .92, tint: [.90, .985, 1.13], probe: { uOrigin: origin, uMirror: mirror, uBoxMin: { value: new THREE.Vector3(...a) }, uBoxMax: { value: new THREE.Vector3(...b) }, uProbe: { value: new THREE.Vector3(...p) } } });
    }
    m.name = src.name; o.material = m; o.frustumCulled = true;
    if (atlas === 'glass') o.renderOrder = 5;
    g.add(o);
  }
  g.visible = false;

  let warmed = null;
  return {
    group: g, floor,
    place(y, side) {
      const s = side === 'B' ? 1 : -1;
      g.position.set(s, y, 0); g.scale.set(s, 1, 1); g.updateMatrixWorld(true);
      origin.value.copy(g.position); mirror.value.set(s, 1, 1);
    },
    /** Photograph each room once from inside; glossy surfaces reflect these. Spread over frames so nothing freezes. */
    probe(renderer, scene, camera) {
      return warmed ||= (async () => {
        const tick = () => new Promise((r) => setTimeout(r, 0));
        for (const t of [...Object.values(lm)]) { renderer.initTexture(t); await tick(); }
        const pm = new THREE.PMREMGenerator(renderer), save = [g.position.clone(), g.scale.x];
        for (let pass = 0; pass < 2; pass++) for (const r in PROBES) {
          const was = g.visible, now = [g.position.y, g.scale.x > 0 ? 'B' : 'A']; this.place(now[0], 'B'); g.visible = true;
          const t = pm.fromScene(scene, 0, .05, 4000, { size: 256, position: new THREE.Vector3(...PROBES[r][2]).add(g.position) }).texture;
          for (const m of byRoom[r] || []) { m.envMap = t; if (!pass) m.needsUpdate = true; } if (r === 'living') for (const q in byRoom) if (!PROBES[q]) for (const m of byRoom[q]) { m.envMap = t; if (!pass) m.needsUpdate = true; }
          g.visible = was; this.place(...now); await tick();
        }
        pm.dispose(); const was = g.visible; g.visible = true; try { await renderer.compileAsync(g, camera, scene); } catch {} g.visible = was;
      })();
    },
    toLocal(v) { return { x: (v.x - g.position.x) * g.scale.x, z: v.z - g.position.z }; },
    toWorld(p, side) { return new THREE.Vector3(p[0] * g.scale.x, p[1], -p[2]).add(g.position); },
  };
}
