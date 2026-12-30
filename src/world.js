// River, far bank, neighbourhood, trees, traffic. All procedural, all instanced.
import * as THREE from 'three';
import { SKY, makeSky } from './sky.js';

const BANK = 900;           // far bank distance (z)
const WATER = -3.0;
const rnd = (s => () => ((s = Math.imul(s ^ s >>> 15, 2246822519) + 0x9e3779b9 | 0) >>> 0) / 4294967296)(77);

const HAZE = /* glsl */`
vec3 haze(vec3 c, vec3 wp){ vec3 v = wp - cameraPosition; float d = length(v); vec3 dir = v / d; dir.y = abs(dir.y) * .3;
  return mix(c, skyBase(normalize(dir)) * mix(.62, 1., smoothstep(1500., 5000., d)), 1. - exp(-d * .00027)); }`;

export function makeWorld(time, quality) {
  const g = new THREE.Group();
  g.add(makeSky(time));
  g.add(river(time), city(quality), land(), trees(quality), traffic(time), bridge(), boats(time));
  return g;
}

function river(t) {
  const m = new THREE.ShaderMaterial({
    uniforms: { t },
    vertexShader: 'varying vec3 w; void main(){ vec4 p = modelMatrix * vec4(position, 1.); w = p.xyz; gl_Position = projectionMatrix * viewMatrix * p; }',
    fragmentShader: /* glsl */`
      varying vec3 w; uniform float t; ${SKY} ${HAZE}
      vec3 streaks(vec3 p, vec3 r){
        if (r.z < .02) return vec3(0.);
        float k = (${BANK}. - p.z) / r.z; float x = p.x + r.x * k, y = r.y * k;
        vec3 s = vec3(0.);
        for (int i = 0; i < 3; i++) {
          float cell = 9. + float(i) * 13.; float id = floor(x / cell); float h = h11(id + float(i) * 91.7);
          float col = smoothstep(.5, .12, abs(fract(x / cell) - .5)); float wide = smoothstep(.10, .40, (length(p - cameraPosition) + k) * .0014 / cell); col = mix(col, .4, wide); h = mix(h, .62, wide);
          float top = 16. + 90. * h * h;
          vec3 c = mix(vec3(1., .62, .30), vec3(.75, .85, 1.), step(.80, h11(id * 3.1 + 5.)));
          s += c * col * step(.42, h) * smoothstep(top, top * .1, y) * (.5 + h);
        }
        return s * .62;
      }
      void main(){
        vec3 v = normalize(w - cameraPosition); float dist = length(w - cameraPosition);
        vec2 q = w.xz;
        float f = 1. / (1. + dist * .006);
        float a = vn(q * .55 + vec2(t * .5, t * .3)) + .5 * vn(q * 1.3 - vec2(t * .6, 0.)) - .75;
        float b = vn(q * .55 + 40. + vec2(-t * .35, t * .45)) + .5 * vn(q * 1.3 + 9. + vec2(0., t * .7)) - .75;
        float sw = vn(q * .035 + t * .03) - .5;
        vec3 n = normalize(vec3(a * .10 * f + sw * .012, 1., b * .20 * f + sw * .03));
        vec3 r = reflect(v, n); r.y = abs(r.y);
        float fr = .03 + .97 * pow(1. - max(dot(-v, n), 0.), 5.);
        vec3 c = mix(vec3(.004, .014, .055), sky(r, t), clamp(fr * 1.15 + .10, 0., 1.));
        vec3 r2 = reflect(v, normalize(vec3(a * .02, 1., b * .30 * f + .001))); r2.y = abs(r2.y);
        c += streaks(w, r2) * clamp(fr + .16, 0., 1.) * 1.25;
        float edge = smoothstep(3.2, .0, w.z - 66.6); c += vec3(1., .58, .27) * edge * (.25 + .35 * vn(vec2(q.x * .35, q.y * 2. + t)));
        gl_FragColor = vec4(haze(c, w), 1.);
      }`,
  });
  const p = new THREE.Mesh(new THREE.PlaneGeometry(9000, BANK - 60, 1, 1).rotateX(-Math.PI / 2), m);
  p.position.set(0, WATER, 60 + (BANK - 60) / 2);
  return p;
}

function windowMat() {
  return new THREE.ShaderMaterial({
    vertexShader: /* glsl */`
      varying vec3 w; varying vec3 n; varying vec3 l; varying float s; varying vec3 sc;
      void main(){ sc = vec3(length(instanceMatrix[0]), length(instanceMatrix[1]), length(instanceMatrix[2]));
        l = position * sc; s = fract(instanceMatrix[3].x * .137 + instanceMatrix[3].z * .291);
        vec4 p = instanceMatrix * vec4(position, 1.); w = p.xyz; n = normal; gl_Position = projectionMatrix * viewMatrix * p; }`,
    fragmentShader: /* glsl */`
      varying vec3 w; varying vec3 n; varying vec3 l; varying float s; varying vec3 sc; ${SKY} ${HAZE}
      void main(){
        float up = step(.5, n.y); vec2 u = abs(n.x) > .5 ? l.zy : l.xy;
        vec2 cell = vec2(3.2 + 2. * fract(s * 7.), 3.3); vec2 id = floor(u / cell), f = fract(u / cell);
        float h = h21(id + floor(s * 931.)); float dist = length(w - cameraPosition);
        float aa = clamp(1.4 - dist * .0011, .25, 1.);
        vec2 fw = fwidth(u / cell) + 1e-4; vec2 e = max(fw, vec2(.05));
        vec2 w0 = smoothstep(vec2(.18, .26) - e, vec2(.18, .26) + e, f) * smoothstep(vec2(.82, .81) + e, vec2(.82, .81) - e, f);
        float far = smoothstep(.28, .85, max(fw.x, fw.y)); float win = mix(w0.x * w0.y, .35, far);      // beyond a pixel, show the average
        float th = .64 + .22 * fract(s * 13.); float lit = mix(step(th, h), 1. - th, far);
        vec3 warm = mix(vec3(1., .66, .34), vec3(1., .86, .66), h21(id + 9.)); warm = mix(warm, vec3(.62, .8, 1.), step(.93, h21(id + 3.))); warm = mix(warm, vec3(1., .76, .50), far);
        vec3 wall = vec3(.012, .022, .070) * (.7 + .8 * fract(s * 23.)) * (1. + .5 * n.x) + vec3(.055, .030, .018) * exp(-l.y * .16);
        vec3 c = wall + warm * win * lit * (.8 + .9 * mix(h21(id + 1.), .5, far)) * aa * (1. - up);
        c = mix(c, vec3(.010, .018, .060), up);
        gl_FragColor = vec4(haze(c, w), 1.);
      }`,
  });
}

function city(q) {
  const box = new THREE.BoxGeometry(1, 1, 1).translate(0, .5, 0);
  const list = [];
  const add = (x, z, w, d, h) => list.push([x, z, w, d, h]);
  // far bank: dense, stepped away from the water
  for (let i = 0; i < (q ? 620 : 380); i++) {
    const x = (rnd() - .5) * 4600, z = BANK + 14 + rnd() ** 1.6 * 700;
    const core = Math.exp(-(((x - 520) / 520) ** 2)) + .8 * Math.exp(-(((x + 900) / 380) ** 2));
    add(x, z, 16 + rnd() * 26, 16 + rnd() * 22, 12 + rnd() * 26 + core * rnd() ** 2 * 120);
  }
  // our bank: blocks between streets behind the boulevard
  const S = 46;
  for (let i = -26; i <= 26; i++) for (let j = 0; j < 22; j++) {
    const x = i * S * 1.25, z = -118 - j * S * 1.15;
    if (i % 5 === 0 || j % 5 === 4 || rnd() < .1) continue;
    const near = Math.hypot(x, z + 100) < 210;
    const h = 9 + rnd() * 15 + (rnd() > .93 && !near ? 25 + rnd() * 45 : 0);
    add(x + (rnd() - .5) * 8, z, 24 + rnd() * 22, 22 + rnd() * 20, h);
    if (rnd() > .5) add(x + (rnd() - .5) * 20, z + 6, 14, 12, h + 4 + rnd() * 6);
  }
  for (const s of [-1, 1]) for (let i = 0; i < 90; i++) {
    const x = s * (175 + rnd() * 1300), z = 28 - rnd() * 100;
    add(x, z, 20 + rnd() * 20, 18 + rnd() * 16, 10 + rnd() * 22);
  }
  const m = new THREE.InstancedMesh(box, windowMat(), list.length), M = new THREE.Matrix4();
  list.forEach(([x, z, w, d, h], i) => m.setMatrixAt(i, M.makeScale(w, h, d).setPosition(x, z > 500 ? -1 : -.1, z)));
  m.frustumCulled = false;
  return m;
}

function land() {
  const g = new THREE.Group();
  const m = new THREE.ShaderMaterial({
    vertexShader: 'varying vec3 w; void main(){ vec4 p = modelMatrix * vec4(position, 1.); w = p.xyz; gl_Position = projectionMatrix * viewMatrix * p; }',
    fragmentShader: /* glsl */`
      varying vec3 w; ${SKY} ${HAZE}
      float road(float x, float s, float w0){ float a = abs(fract(x / s + .5) - .5) * s; return smoothstep(w0 + 1., w0, a); }
      void main(){
        if (abs(w.x) < 130. && w.z > -130. && w.z < 62.) discard;
        vec3 c = vec3(.012, .026, .052);
        float park = smoothstep(-76., -72., w.z) * step(w.z, 62.);
        float r = max(road(w.x, 287.5, 5.), road(w.z + 118. + 4. * 52.9, 264.5, 5.)) * (1. - park);
        float bl = smoothstep(7.6, 6.8, abs(w.z + 83.));
        r = max(r, bl);
        c = mix(c, vec3(.045, .050, .075), r);
        vec2 q = w.xz / 26.; vec2 f = (fract(q) - .5) * 26.;
        float d = exp(-dot(f, f) * .012);
        c += vec3(1., .60, .28) * r * (.16 + .30 * d);
        c += vec3(1., .62, .32) * park * .16 * exp(-pow((w.z - 59.) / 2.6, 2.)) * (1. + 2. * d);
        c += vec3(.012, .030, .016) * park * vn(w.xz * .08);
        float far = smoothstep(${BANK}. + 30., ${BANK}., w.z) * step(500., w.z);
        c += vec3(1., .62, .30) * far * .9;
        gl_FragColor = vec4(haze(c, w), 1.);
      }`,
  });
  const near = new THREE.Mesh(new THREE.PlaneGeometry(20000, 11000).rotateX(-Math.PI / 2), m); near.position.set(0, -.12, 62 - 5500);
  const far = new THREE.Mesh(new THREE.PlaneGeometry(9000, 3000).rotateX(-Math.PI / 2), m); far.position.set(0, -1.2, BANK + 1500);
  const wall = new THREE.Mesh(new THREE.PlaneGeometry(9000, 4), new THREE.MeshBasicMaterial({ color: new THREE.Color(.10, .075, .07) })); wall.position.set(0, -1.9, 62);
  const quay = new THREE.Mesh(new THREE.PlaneGeometry(9000, 3).rotateX(Math.PI), new THREE.MeshBasicMaterial({ color: new THREE.Color(.8, .46, .22), side: THREE.DoubleSide })); quay.position.set(0, -2.2, BANK - .5);
  // skip the plot itself, it brings its own ghat
  const w1 = wall.clone(), w2 = wall.clone(); w1.scale.x = w2.scale.x = .5; w1.position.x = 130 + 2250; w2.position.x = -130 - 2250;
  g.add(near, far, w1, w2, quay);
  return g;
}

function trees(q) {
  // crown: three lumpy blobs
  const parts = [];
  for (const [x, y, z, r] of [[0, 4.4, 0, 2.1], [1.2, 3.7, .5, 1.5], [-1.0, 3.9, -.7, 1.6]]) {
    const s = new THREE.IcosahedronGeometry(r, 2), p = s.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const k = 1 + .16 * Math.sin(p.getX(i) * 3.1 + x) * Math.cos(p.getY(i) * 2.7) + .10 * Math.sin(p.getZ(i) * 5.3);
      p.setXYZ(i, p.getX(i) * k + x, p.getY(i) * k * .85 + y, p.getZ(i) * k + z);
    }
    parts.push(s);
  }
  parts.push(new THREE.CylinderGeometry(.14, .22, 3.2, 6).translate(0, 1.6, 0).toNonIndexed());
  const n = parts.reduce((a, p) => a + p.attributes.position.count, 0), arr = new Float32Array(n * 3);
  let o = 0; for (const p of parts) { arr.set(p.attributes.position.array, o); o += p.attributes.position.array.length; }
  const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(arr, 3)); geo.computeVertexNormals();
  const mat = new THREE.ShaderMaterial({
    vertexShader: 'varying vec3 w, n, l; varying float s; void main(){ l = position; s = fract(instanceMatrix[3].x * 3.17 + instanceMatrix[3].z * 1.93); vec4 p = instanceMatrix * vec4(position, 1.); w = p.xyz; n = normalize(mat3(instanceMatrix) * normal); gl_Position = projectionMatrix * viewMatrix * p; }',
    fragmentShader: /* glsl */`
      varying vec3 w, n, l; varying float s; ${SKY} ${HAZE}
      void main(){
        float leaf = step(2.2, l.y);
        vec3 a = mix(vec3(.16, .10, .06), mix(vec3(.055, .13, .045), vec3(.11, .15, .045), s), leaf);
        float up = n.y * .5 + .5;
        vec3 L = mix(vec3(.03, .05, .11), vec3(.16, .27, .70), up * up);
        L += vec3(2.6, 1.45, .6) * (1. - up) * smoothstep(6.5, 1.5, l.y) * (.25 + .9 * step(.45, s));
        L *= .55 + .6 * vn(l.xz * 3. + l.y * 2.);
        gl_FragColor = vec4(haze(a * L, w), 1.);
      }`,
  });
  const free = (x, z) => {
    const y = -z, ax = Math.abs(x);
    if (ax < 33 && y > -48 && y < 24) return false;
    if (((x / 27) ** 2 + ((y - 43) / 21) ** 2) < 1 && !((x / 15) ** 2 + ((y - 43) / 9.5) ** 2 < 1 && Math.hypot(x, y - 43) > 7)) return false;
    if (y < -55 || y > 71) return false;
    if (ax > 38 && ax < 50 && y > -33 && y < -21) return false;
    if (ax < 98 && Math.abs(y - (-10 - 5 * Math.sin((ax - 22) / 75 * 9))) < 3) return false;
    if (Math.abs(y - (-44 + 4 * Math.cos((ax - 22) / 90 * 8))) < 3) return false;
    if (Math.abs(((ax - 44) / 15) ** 2 + ((y + 27) / 16.5) ** 2 - 1) < .32) return false;
    if (ax < 27 && ax > 14 && y > 56) return false;
    return true;
  };
  const list = [];
  for (let i = 0; i < (q ? 620 : 330) && list.length < 420; i++) {
    const x = (rnd() - .5) * 256, z = -70 + rnd() * 126;
    if (free(x, z)) list.push([x, z]);
  }
  for (let i = -48; i < 48; i++) { list.push([i * 12.5 + 3, -73.6]); if (Math.abs(i * 12.5) > 135) list.push([i * 12.5, 50 + rnd() * 6], [i * 12.5 + 5, 30 + rnd() * 14]); }
  const m = new THREE.InstancedMesh(geo, mat, list.length), M = new THREE.Matrix4(), Q = new THREE.Quaternion(), U = new THREE.Vector3(0, 1, 0);
  list.forEach(([x, z], i) => { const s = .5 + rnd() * .5; m.setMatrixAt(i, M.compose(new THREE.Vector3(x, 0, z), Q.setFromAxisAngle(U, rnd() * 6.3), new THREE.Vector3(s, s * (.9 + rnd() * .4), s))); });
  m.frustumCulled = false;
  return m;
}

function traffic(t) {
  // each car is a dark body with a head light, a tail light and a short glow on the road
  const N = 150, g = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2);
  const m = new THREE.InstancedMesh(g, new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { t },
    vertexShader: /* glsl */`
      attribute vec4 car; uniform float t; varying vec2 u; varying float dir;
      void main(){ dir = car.z; float L = 1500.; float x = mod(car.x + car.z * car.w * t + L * .5, L) - L * .5;
        u = uv; vec3 p = position * vec3(13., 1., 2.4); p.x *= dir; p += vec3(x, .35, car.y); gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.); }`,
    fragmentShader: /* glsl */`
      varying vec2 u; varying float dir;
      void main(){ vec2 q = vec2(u.x, abs(u.y - .5) * 2.);
        float lamp = smoothstep(.55, .25, abs(q.y - .42));
        float head = smoothstep(.62, .66, q.x) * exp(-(q.x - .62) * 9.) * lamp;
        float tail = smoothstep(.34, .30, q.x) * exp(-(.34 - q.x) * 12.) * lamp;
        gl_FragColor = vec4(vec3(1., .86, .66) * head * 2.4 + vec3(1., .10, .05) * tail * 1.7, 1.); }`,
  }), N);
  const a = new Float32Array(N * 4);
  for (let i = 0; i < N; i++) { const d = i % 2 ? 1 : -1; a.set([rnd() * 1500, -83 + d * (2.3 + (i % 4 > 1 ? 3.0 : 0)), d, 9 + rnd() * 6], i * 4); }
  g.setAttribute('car', new THREE.InstancedBufferAttribute(a, 4));
  m.frustumCulled = false; m.renderOrder = 3;
  return m;
}

function bridge() {
  const g = new THREE.Group(); g.position.set(430, 0, 0);
  const line = new THREE.MeshBasicMaterial({ color: new THREE.Color(2.2, 1.35, .7) }), dark = new THREE.MeshBasicMaterial({ color: new THREE.Color(.035, .05, .12) });
  const L = BANK - 60, deck = new THREE.Mesh(new THREE.BoxGeometry(13, 1.4, L), dark); deck.position.set(0, 8, 60 + L / 2); g.add(deck);
  for (const s of [-1, 1]) { const e = new THREE.Mesh(new THREE.BoxGeometry(.35, .35, L), line); e.position.set(s * 6.6, 8.9, 60 + L / 2); g.add(e); }
  const spans = 5, w = L / spans, wires = [];
  for (let i = 0; i < spans; i++) {
    const z0 = 60 + i * w, pts = [];
    for (let k = 0; k <= 28; k++) { const a = k / 28; pts.push(new THREE.Vector3(0, 8 + 34 * 4 * a * (1 - a), z0 + a * w)); if (k % 2 === 0 && k && k < 28) wires.push(0, 8, z0 + a * w, 0, 8 + 34 * 4 * a * (1 - a), z0 + a * w); }
    g.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 40, .55, 6), line));
    const p = new THREE.Mesh(new THREE.BoxGeometry(9, 12, 5), dark); p.position.set(0, 2, z0); g.add(p);
  }
  const wg = new THREE.BufferGeometry(); wg.setAttribute('position', new THREE.Float32BufferAttribute(wires, 3));
  g.add(new THREE.LineSegments(wg, new THREE.LineBasicMaterial({ color: new THREE.Color(.5, .36, .26) })));
  return g;
}

function boats(t) {
  const g = new THREE.Group();
  const hull = new THREE.MeshBasicMaterial({ color: new THREE.Color(.05, .035, .03) }), lamp = new THREE.MeshBasicMaterial({ color: new THREE.Color(2.4, 1.4, .65) });
  const shape = new THREE.SphereGeometry(1, 16, 8, 0, 6.3, 1.57, 1.57).scale(5.5, 1.3, 1.5);
  for (const [x, z, v] of [[-90, 150, 1.6], [120, 210, -1.2], [-260, 320, 1.1]]) {
    const b = new THREE.Group(); b.add(new THREE.Mesh(shape, hull));
    const roof = new THREE.Mesh(new THREE.BoxGeometry(5, .12, 2), hull); roof.position.y = 2; b.add(roof);
    for (let i = -2; i <= 2; i++) { const l = new THREE.Mesh(new THREE.SphereGeometry(.16, 8, 6), lamp); l.position.set(i * 1.1, 1.75, 1); b.add(l); const k = l.clone(); k.position.z = -1; b.add(k); }
    b.userData = { x, v }; b.position.set(x, WATER + .7, z); g.add(b);
    b.onBeforeRender = null;
  }
  g.userData.tick = () => g.children.forEach((b) => { b.position.x = ((b.userData.x + b.userData.v * t.value + 5400) % 1200) - 600; b.position.y = WATER + .75 + .08 * Math.sin(t.value + b.userData.x); });
  return g;
}
