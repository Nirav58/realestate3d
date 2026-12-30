import * as THREE from 'three';
import { bake, colourMap, tex } from './baked.js';
import { SKY } from './sky.js';
import { plain } from './load.js';

const hash = (a, b, c = 0) => { const s = Math.sin(a * 127.1 + b * 311.7 + c * 74.7) * 43758.5453; return s - Math.floor(s); };

// Windows with a small room painted behind the glass (interior mapping), so they shift as you move.
const winMat = (time, instanced) => new THREE.ShaderMaterial({
  uniforms: { t: time },
  defines: instanced ? { INST: 1 } : {},
  vertexShader: /* glsl */`
    varying vec2 u; varying vec3 v; varying vec3 nn; varying float seed;
    #ifdef INST
      attribute float aSeed;
    #endif
    void main(){ u = uv; 
      #ifdef INST
        vec4 p = modelMatrix * instanceMatrix * vec4(position, 1.); seed = aSeed;
      #else
        vec4 p = modelMatrix * vec4(position, 1.); seed = 3.;
      #endif
      nn = normal; v = p.xyz - cameraPosition; gl_Position = projectionMatrix * viewMatrix * p; }`,
  fragmentShader: /* glsl */`
    varying vec2 u; varying vec3 v; varying vec3 nn; varying float seed; uniform float t; ${SKY}
    void main(){
      float sd = floor(seed + .5), id = floor(u.x); vec2 q = vec2(fract(u.x), 1. - u.y);
      float h = h11(sd * 1.73 + id * 5.7), h2 = h11(sd * 3.1 + id * 11.9), h3 = h11(sd * 2.9 + id * 7.3);
      float back = step(4.5, id);
      vec3 d = normalize(v); float sx = nn.z > 0. ? 1. : -1.;
      vec3 r = vec3(d.x * sx, d.y, max(abs(d.z), .04));
      vec3 size = vec3(4., 2.56, 4.6);
      vec3 p0 = vec3(q * size.xy, 0.);
      vec3 inv = 1. / (r + vec3(1e-5));
      vec3 tt = max(-p0 * inv, (size - p0) * inv);
      float k = min(tt.x, min(tt.y, (size.z - p0.z) * inv.z));
      vec3 hp = p0 + r * k;
      vec3 warm = mix(vec3(1., .60, .30), vec3(1., .80, .56), h2);
      vec3 col = vec3(.62, .52, .42);
      if (hp.y > size.y - .02) col = vec3(1.5, 1.2, .9); else if (hp.y < .02) col = vec3(.34, .23, .15);
      else if (hp.z > size.z - .02) { vec2 a = hp.xy; col = mix(vec3(.70, .60, .48), vec3(.42, .27, .16), step(.45, h3) * .6);
        col = mix(col, vec3(.10, .16, .32), step(abs(a.x - 2.), .7) * step(abs(a.y - 1.5), .42) * step(h3, .6)); }
      col *= .45 + .8 * exp(-length(hp - vec3(2., 2.3, 2.4)) * .35);
      float sofa = step(hp.z, 9.) * smoothstep(.02, 0., (p0 + r * ((2.6 - p0.z) * inv.z)).y - .75) * step(abs((p0 + r * ((2.6 - p0.z) * inv.z)).x - 2.), 1.3);
      col = mix(col, vec3(.09, .10, .16), sofa * .85);
      float cur = smoothstep(.02, .0, min(q.x, 1. - q.x) - (.05 + .22 * h3)); col = mix(col, vec3(.60, .50, .40) * (.8 + .16 * sin(q.x * 70.) * (1. - smoothstep(.02, .06, fwidth(u.x)))), cur * .8);
      float lit = step(.34 + back * .3, h); float dimm = mix(.55, 1.15, h2);
      vec3 c = col * warm * lit * dimm * 1.25 + vec3(.010, .018, .05) * (1. - lit);
      vec3 rd = reflect(d, vec3(0., 0., sx)); float fr = .05 + .6 * pow(1. - abs(d.z), 4.);
      c = c * (1. - fr) + skyBase(normalize(vec3(rd.x, abs(rd.y), rd.z))) * fr * 1.3;
      float fz = smoothstep(.10, .45, fwidth(u.x)); c = mix(c, warm * lit * dimm * .42 + vec3(.014, .022, .055), fz);
      gl_FragColor = vec4(c, 1.);
    }`,
});

const lobbyMat = () => new THREE.ShaderMaterial({
  vertexShader: 'varying vec2 u; void main(){ u = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
  fragmentShader: /* glsl */`varying vec2 u; ${SKY}
    void main(){ float y = 1. - u.y; vec2 p = vec2(u.x * 3., y);
      vec3 c = mix(vec3(1., .56, .24), vec3(1., .74, .46), y) * (.35 + .75 * y);
      float shelf = step(.5, fract(p.x * 4.)) * .18; c *= 1. - shelf * step(y, .72);
      c += vec3(1., .8, .5) * smoothstep(.05, .0, length((vec2(fract(p.x) - .5, y - .72)) * vec2(2.9, 1.))) * 2.5;
      c *= .8 + .2 * vn(p * vec2(9., 4.));
      gl_FragColor = vec4(c * .9, 1.); }`,
});

const coreMat = () => new THREE.ShaderMaterial({
  vertexShader: 'varying vec2 u; varying vec3 w; void main(){ u = uv; w = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
  fragmentShader: /* glsl */`varying vec2 u; ${SKY}
    void main(){ float y = -u.y, f = fract(y), id = floor(y); float h = h11(id + 4.);
      float m = smoothstep(.10, .14, f) * smoothstep(.95, .9, f) * smoothstep(.02, .04, abs(u.x - .5));
      vec3 c = mix(vec3(1., .66, .36), vec3(1., .82, .6), h) * (.10 + .42 * f) * (.35 + .8 * h * h); m *= smoothstep(.0, .05, abs(fract(u.x * 6.) - .5));
      gl_FragColor = vec4(mix(vec3(.03, .035, .06), c, m), 1.); }`,
});

export const poolMat = (time) => new THREE.ShaderMaterial({
  uniforms: { t: time },
  vertexShader: 'varying vec2 u; varying vec3 w; void main(){ u = uv; vec4 p = modelMatrix * vec4(position, 1.); w = p.xyz; gl_Position = projectionMatrix * viewMatrix * p; }',
  fragmentShader: /* glsl */`varying vec2 u; varying vec3 w; uniform float t; ${SKY}
    float ca(vec2 p){ float a = vn(p + t * .25), b = vn(p * 1.3 - t * .2 + 9.); return pow(1. - abs(a - b), 9.); }
    void main(){ float e = min(min(u.x, 1. - u.x), min(u.y, 1. - u.y));
      vec3 c = mix(vec3(.10, .95, 1.0), vec3(.015, .30, .46), smoothstep(0., .3, e));
      c += vec3(.25, .7, .75) * ca(w.xz * 1.1) * .7;
      vec3 v = normalize(w - cameraPosition); vec3 n = normalize(vec3(vn(w.xz * 2. + t * .6) - .5, 9., vn(w.xz * 2. - t * .5) - .5));
      float fr = .04 + .9 * pow(1. - max(dot(-v, n), 0.), 5.); vec3 r = reflect(v, n);
      gl_FragColor = vec4(mix(c * .95, skyBase(vec3(r.x, abs(r.y), r.z)), fr), 1.); }`,
});

export async function makeTower(gltf, cfg, time) {
  const g = new THREE.Group(), y = (f) => cfg.baseHeight + (f - 1) * cfg.floorHeight;
  const [lmSite, lmMod, ground] = await Promise.all([tex('assets/lm_site.webp', { srgb: false, repeat: false, aniso: 4, channel: 1 }), tex('assets/lm_mod.webp', { srgb: false, repeat: false, aniso: 4, channel: 1 }), tex('assets/tex/ground.webp', { aniso: 16, repeat: false })]);
  const inst = [];
  const N = cfg.floors;
  const lit = [], seeds = [];
  for (let s = 0; s < 2; s++) { lit.push(new Float32Array(N).map((_, f) => .55 + .9 * hash(f, s, 2))); seeds.push(new Float32Array(N).map((_, f) => 1 + Math.floor(hash(f, s) * 900))); }
  const meshes = plain(gltf);
  for (const o of meshes) {
    const [base, group] = o.material.name.split('@');
    let m;
    if (base === 'win') m = winMat(time, true);
    else if (base === 'corewin') m = coreMat();
    else if (base === 'lobby') m = lobbyMat();
    else if (base === 'pool') m = poolMat(time);
    else if (base === 'strip' || base === 'lamp') m = new THREE.MeshBasicMaterial({ color: base === 'strip' ? new THREE.Color(2.6, 1.5, .72) : new THREE.Color(4.2, 2.9, 1.6) });
    else {
      const src = o.material, name = base === 'deck2' ? 'deck' : base;
      const isMod = group === 'mod';
      m = new THREE.MeshStandardMaterial({ color: src.color, roughness: .9, metalness: 0, lightMap: isMod ? lmMod : lmSite });
      if (base === 'bronze') m.color.set('#5d4937');
      const map = base === 'ground' ? ground : base === 'sand' ? null : await colourMap(name);
      if (map) { m.map = map; m.color.set('#ffffff'); }
      bake(m, { gain: isMod ? 1.5 : 1.35, lit: isMod });
    }
    if (group === 'mod') {
      for (const [k, sx] of [[0, 1], [1, -1]]) {
        const geo = o.geometry.clone();
        if (sx < 0) mirror(geo);
        geo.setAttribute('aLit', new THREE.InstancedBufferAttribute(lit[k], 1));
        geo.setAttribute('aSeed', new THREE.InstancedBufferAttribute(seeds[k], 1));
        const im = new THREE.InstancedMesh(geo, m, N), M = new THREE.Matrix4();
        for (let f = 1; f <= N; f++) im.setMatrixAt(f - 1, M.makeTranslation(sx, y(f), 0));
        im.frustumCulled = false; im.userData.side = k; inst.push(im); g.add(im);
      }
    } else { o.material = m; g.add(o); }
  }
  // hover frame
  const frame = new THREE.Group(), fm = new THREE.MeshBasicMaterial({ color: new THREE.Color(4, 2.3, .8), transparent: true });
  const bar = (w, h, d, x, yy, z) => { const b = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), fm); b.position.set(x, yy, z); frame.add(b); };
  for (const yy of [-.17, cfg.floorHeight - .19]) { bar(17.5, .12, .12, 9.6, yy, 2.86); bar(.12, .12, 13.2, 18.45, yy, -3.8); bar(17.5, .12, .12, 9.6, yy, -10.45); }
  bar(.12, cfg.floorHeight, .12, .9, cfg.floorHeight / 2 - .18, 2.86); bar(.12, cfg.floorHeight, .12, 18.45, cfg.floorHeight / 2 - .18, 2.86); bar(.12, cfg.floorHeight, .12, 18.45, cfg.floorHeight / 2 - .18, -10.45);
  frame.visible = false; g.add(frame);

  const pick = new THREE.Mesh(new THREE.BoxGeometry(37, N * cfg.floorHeight, 19.5)); pick.position.set(0, cfg.baseHeight + N * cfg.floorHeight / 2, -7); pick.updateMatrixWorld();
  const M = new THREE.Matrix4();
  return {
    group: g, pick, floorY: y,
    hover(floor, side) { frame.visible = !!floor; if (floor) { frame.position.y = y(floor); frame.scale.x = side === 'B' ? 1 : -1; } },
    /** Other floors are hidden while the camera rises through the ceiling. */
    floors(v) { for (const im of inst) im.visible = v; },
    /** Leaves a gap where the real home sits. */
    open(floor, side) {
      for (const im of inst) for (let f = 1; f <= N; f++) {
        const gone = f === floor && (im.userData.side === 0) === (side === 'B');
        im.setMatrixAt(f - 1, gone ? M.makeScale(0, 0, 0) : M.makeTranslation(im.userData.side ? -1 : 1, y(f), 0)); im.instanceMatrix.needsUpdate = true;
      }
    },
  };
}

function mirror(geo) {
  const p = geo.attributes.position, n = geo.attributes.normal;
  for (let i = 0; i < p.count; i++) { p.setX(i, -p.getX(i)); if (n) n.setX(i, -n.getX(i)); }
  const ix = geo.index; for (let i = 0; i < ix.count; i += 3) { const a = ix.getX(i); ix.setX(i, ix.getX(i + 1)); ix.setX(i + 1, a); }
}
