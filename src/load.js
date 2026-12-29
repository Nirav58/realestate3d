import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';

export function loadGlb(url, onProgress) {
  const l = new GLTFLoader(); l.setMeshoptDecoder(MeshoptDecoder);
  return new Promise((ok, no) => l.load(url, ok, (e) => onProgress?.(e.loaded, e.total), no));
}

/** Flat list of meshes with node transforms (and quantisation) folded into plain float positions. */
export function plain(gltf) {
  const out = []; gltf.scene.updateMatrixWorld(true);
  gltf.scene.traverse((o) => o.isMesh && out.push(o));
  const v = new THREE.Vector3();
  for (const o of out) {
    let top = o; while (top.parent && top.parent !== gltf.scene) top = top.parent;
    o.userData.atlas = top.name.split(/[._]/)[0];
    const p = o.geometry.attributes.position, a = new Float32Array(p.count * 3);
    for (let i = 0; i < p.count; i++) v.fromBufferAttribute(p, i).applyMatrix4(o.matrixWorld).toArray(a, i * 3);
    o.geometry.setAttribute('position', new THREE.BufferAttribute(a, 3)); o.geometry.computeBoundingBox(); o.geometry.computeBoundingSphere();
  }
  for (const o of out) { o.removeFromParent(); o.position.set(0, 0, 0); o.quaternion.identity(); o.scale.set(1, 1, 1); o.updateMatrix(); }
  return out;
}
