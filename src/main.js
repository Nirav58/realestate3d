import * as THREE from 'three';
import cfg from '../config.js';
import { loadGlb } from './load.js';
import { makeWorld } from './world.js';
import { makeTower } from './tower.js';
import { makeHome } from './home.js';
import { makePost } from './post.js';
import { flight, look, route, soft } from './flight.js';
import { makeUI, facts } from './ui.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z);
const clamp = THREE.MathUtils.clamp, damp = THREE.MathUtils.damp, lerp = THREE.MathUtils.lerp;
const small = matchMedia('(max-width: 820px), (pointer: coarse)').matches;
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
const canvas = document.querySelector('#view');
const params = new URLSearchParams(location.search);

let renderer;
try { renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance' }); } catch { document.body.classList.add('nogl'); throw new Error('WebGL unavailable'); }
renderer.toneMapping = THREE.AgXToneMapping; renderer.toneMappingExposure = 1.12;
const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(35, 1, .08, 12000);
const time = { value: 0 };
const post = makePost(renderer, scene, camera, !small);

const S = {
  mode: 'load', floor: cfg.startFloor, side: 'B', room: null, hover: null, top: false,
  orbit: { th: .62, ph: 1.42, r: 268, y: 55 }, goal: { th: .62, ph: 1.42, r: 268, y: 55 }, spin: 0,
  map: { th: 0, ph: 0, z: 1 }, mapGoal: { th: 0, ph: 0, z: 1 },
  yaw: 0, pitch: 0, vy: 0, vp: 0, fovMul: 1, shift: 0, shiftGoal: 0, auto: false, hop: 0, roll: 0, wf: 0, wr: 0,
};
let W = 1, H = 1, dpr = 1, fly = null, tower, home, world, veil, homeReady;

const ui = makeUI(cfg, {
  topView: () => { S.top = !S.top; S.goal.ph = S.top ? .04 : 1.42; S.goal.y = S.top ? 0 : 55; S.goal.r = orbitR(); ui.top(S.top); },
  hover: (f, s) => setHover(f, s), pick: (f, s) => enter(f, s), room: (id) => toRoom(id), map: () => toMap(), tower: () => toTower(),
  floor: (f) => setFloor(f, S.side), side: (s) => setFloor(S.floor, s), auto: () => { S.auto = !S.auto; ui.auto(S.auto); },
});

const orbitR = () => { const a = Math.min(1, camera.aspect / 1.35); return (S.top ? 285 : 268) / Math.max(a, .42); };
const fitFov = (h) => { const v = 2 * Math.atan(Math.tan(h * Math.PI / 360) / camera.aspect) * 180 / Math.PI; return clamp(v, 34, 74); };

// ---------------------------------------------------------------- poses
function orbitPose(o = S.orbit) {
  const t = V(0, o.y, -5), p = V(Math.sin(o.th) * Math.sin(o.ph), Math.cos(o.ph), Math.cos(o.th) * Math.sin(o.ph)).multiplyScalar(o.r).add(t);
  p.y = Math.max(p.y, 3);
  const q = o.ph < .3 ? look(p, t.clone().add(V(-Math.sin(o.th) * .01, 0, -Math.cos(o.th) * .01))) : look(p, t);
  return { p, q, fov: 35 };
}
function mapPose() {
  const m = S.map, portrait = camera.aspect < .9;
  const avail = portrait ? 1 : 1 - ui.panelWidth() / W;
  const fov = 34, half = Math.tan(fov * Math.PI / 360);
  const need = Math.max(19.6 / (2 * half * camera.aspect * avail), (portrait ? 24 : 13.6) / (2 * half)) * m.z;
  const el = clamp(1.02 + m.ph, .55, 1.45), sx = S.side === 'B' ? 1 : -1;
  const c = home.toWorld([8.5, 0, portrait ? 3.4 : 3.6]);
  const p = V(Math.sin(m.th) * Math.cos(el), Math.sin(el), Math.cos(m.th) * Math.cos(el)).multiplyScalar(need).add(c);
  if (portrait) { const d = V(0, 0, need * .16); p.add(d); c.add(d); }
  return { p, q: look(p, c), fov };
}
function roomPose(id) {
  const r = cfg.rooms.find((r) => r.id === id), p = home.toWorld(r.at), t = home.toWorld(r.look);
  return { p, q: look(p, t), fov: fitFov(camera.aspect < .9 ? 52 : 84) };
}

// ---------------------------------------------------------------- moves
function start(stops, seconds, done, during) {
  if (calm) { ui.fade(() => { const s = stops.at(-1); camera.position.copy(s.p); camera.quaternion.copy(s.q); camera.fov = s.fov; camera.updateProjectionMatrix(); during?.(1); done(); }); S.mode = 'fly'; return; }
  S.mode = 'fly'; fly = { f: flight(stops, seconds), t: 0, done, during };
}
const here = () => ({ p: camera.position.clone(), q: camera.quaternion.clone(), fov: camera.fov });

async function enter(floor, side, room) {
  if (S.mode === 'fly') return;
  S.floor = floor; S.side = side; setHover(null);
  ui.mode('fly'); 
  if (!home) { ui.wait(true); await homeReady; ui.wait(false); }
  place(); S.map = { th: 0, ph: 0, z: 1 }; S.mapGoal = { th: 0, ph: 0, z: 1 };
  home.group.visible = true; await home.probe(renderer, scene, camera);
  const h = (x, y, d) => home.toWorld([x, y, d]);
  const at = (p, t) => ({ p, q: look(p, t) });
  S.shiftGoal = 0;
  if (room) { S.room = room; const e = roomPose(room); start([here(), { ...at(h(11.8, 3.2, -46), h(11.8, 1.5, 4)), fov: 40, w: .45 }, { ...at(h(11.7, 1.6, -2.4), h(12.2, 1.4, 6)), fov: e.fov, w: .8 }, { ...e, w: 1 }], 6, () => arriveRoom()); return; }
  const m = mapPose();
  start([here(), { ...at(h(11.8, 4.5, -58), h(11.6, 1.5, 4)), fov: 36, w: .30 }, { ...at(h(11.7, 1.75, -4.5), h(12.0, 1.4, 6)), fov: fitFov(78), w: .52 }, { ...at(h(11.8, 1.8, 1.4), h(12.6, 1.2, 8)), fov: fitFov(82), w: .64 }, { ...at(h(10.4, 6.4, -4.4), h(10.2, 0, 4.2)), fov: 50, w: .82 }, { ...m, w: 1 }],
    8.2, () => arriveMap(), (t) => { const e = soft(t); tower.floors(e < .6); veilTo(smooth(.66, .8, e)); S.shiftGoal = t > .72 ? ui.panelWidth() / 2 : 0; });
}
const smooth = (a, b, t) => { t = clamp((t - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
function place() { home.place(tower.floorY(S.floor), S.side); tower.open(S.floor, S.side); veil.position.set(home.group.position.x + 8.5 * home.group.scale.x, tower.floorY(S.floor) - .5, -3.6); }
function veilTo(k) { veil.visible = k > .001; veil.material.uniforms.k.value = k; const solid = k > .98; tower.group.visible = !solid; world.visible = !solid; }

function arriveMap() { S.mode = 'map'; S.room = null; veilTo(1); S.shiftGoal = ui.panelWidth() / 2; ui.home(S.floor, S.side); ui.mode('map'); hash(); }
function arriveRoom() {
  const e = new THREE.Euler().setFromQuaternion(camera.quaternion, 'YXZ'); S.yaw = e.y; S.pitch = e.x; S.vy = S.vp = S.roll = S.wf = S.wr = 0; S.fovMul = 1; S.baseFov = camera.fov;
  tower.floors(true); S.mode = 'room'; ui.mode('room'); hash();
}
function toRoom(id) {
  if (S.mode === 'fly' || id === S.room) return;
  const from = S.mode === 'map' ? null : S.room; S.room = id; S.auto = false; ui.auto(false);
  ui.room(cfg.rooms.find((r) => r.id === id), S.floor, S.side); ui.mode('room', true); S.shiftGoal = 0;
  const e = roomPose(id);
  if (!from) {
    const m = here(), over = e.p.clone().lerp(m.p, .30); over.y = home.group.position.y + 5.2;
    start([m, { p: over, q: m.q.clone().slerp(e.q, .45), fov: lerp(m.fov, e.fov, .6), w: .58 }, { ...e, w: 1 }], 3.4, arriveRoom, (t) => { const e = soft(t); tower.floors(false); veilTo(1 - smooth(.35, .75, e)); });
    return;
  }
  const way = route(from, id).map(([x, d]) => home.toWorld([x, 1.52, d]));
  let pts = [camera.position.clone(), ...way, e.p];
  pts = pts.filter((p, i) => i === 0 || i === pts.length - 1 || (p.distanceTo(pts[0]) > .9 && p.distanceTo(pts.at(-1)) > .9));
  const len = [0]; for (let i = 1; i < pts.length; i++) len.push(len[i - 1] + pts[i].distanceTo(pts[i - 1]));
  const L = len.at(-1), hereQ = camera.quaternion.clone(), f0 = camera.fov;
  const stops = pts.map((p, i) => {
    let q = i === 0 ? hereQ : i === pts.length - 1 ? e.q : look(p, pts[i + 1].clone().setY(p.y - .02));
    if (i && i === pts.length - 2) q = q.clone().slerp(e.q, .45);
    return { p, q, fov: lerp(f0, e.fov, i / (pts.length - 1)), w: L ? .06 + .88 * len[i] / L : i };
  });
  stops[0].w = 0; stops.at(-1).w = 1;
  start(stops, clamp(L / 3.4 + 1.2, 1.8, 5.6), arriveRoom);
}
function toMap() {
  if (S.mode !== 'room') return;
  ui.mode('fly'); S.map = { th: 0, ph: 0, z: 1 }; S.mapGoal = { th: 0, ph: 0, z: 1 };
  const m = mapPose(), a = here(), up = a.p.clone().lerp(m.p, .25); up.y = home.group.position.y + 5.6;
  S.shiftGoal = ui.panelWidth() / 2;
  start([a, { p: up, q: a.q.clone().slerp(m.q, .6), fov: lerp(a.fov, m.fov, .4), w: .42 }, { ...m, w: 1 }], 3.2, arriveMap, (t) => { tower.floors(false); veilTo(smooth(.2, .5, soft(t))); });
}
function toTower() {
  if (S.mode === 'fly') return;
  ui.mode('fly'); S.shiftGoal = 0; S.top = false; ui.top(false);
  Object.assign(S.goal, { th: .55 * home.group.scale.x, ph: 1.42, r: orbitR(), y: 55 }); Object.assign(S.orbit, S.goal);
  const h = (x, y, d) => home.toWorld([x, y, d]), o = orbitPose(), a = here();
  start([a, { p: h(11.7, 7, -20), q: look(h(11.7, 7, -20), h(9, 0, 3)), fov: 44, w: .32 }, { ...o, w: 1 }], 4.6, () => { S.mode = 'tower'; home.group.visible = false; tower.open(0, 'B'); ui.mode('tower'); hash(); },
    (t) => { const e = soft(t); tower.floors(e > .3); veilTo(1 - smooth(.05, .3, e)); });
}
function setFloor(f, side) {
  if (S.mode !== 'map') return;
  f = clamp(f, 1, cfg.floors); const up = f - S.floor || 1; if (f === S.floor && side === S.side) return;
  S.floor = f; S.side = side; place(); S.hop = Math.sign(up); ui.home(f, side); hash();
}
function setHover(f, side) { const k = f ? `${f}${side}` : null; if (k === S.hover) return; S.hover = k; tower?.hover(f, side); ui.hover(f, side); }
function hash() { if (params.has('shot')) return; const h = S.mode === 'tower' ? '' : `#floor-${S.floor}-${S.side.toLowerCase()}${S.mode === 'room' ? '/' + S.room : ''}`; try { history.replaceState(null, '', location.pathname + location.search + h); } catch {} }

// ---------------------------------------------------------------- input
const ray = new THREE.Raycaster(), ptr = new Map(); let moved = 0, pinch = 0, last = 0;
function hit(e) {
  const n = new THREE.Vector2(e.clientX / W * 2 - 1, 1 - e.clientY / H * 2); ray.setFromCamera(n, camera);
  const r = tower && ray.intersectObject(tower.pick)[0]; if (!r) return null;
  const f = clamp(Math.floor((r.point.y - cfg.baseHeight) / cfg.floorHeight) + 1, 1, cfg.floors); return [f, r.point.x >= 0 ? 'B' : 'A'];
}
canvas.addEventListener('pointerdown', (e) => { canvas.setPointerCapture(e.pointerId); ptr.set(e.pointerId, [e.clientX, e.clientY]); moved = 0; canvas.classList.add('drag'); });
canvas.addEventListener('pointermove', (e) => {
  const p = ptr.get(e.pointerId); last = performance.now();
  if (!p) { if (S.mode === 'tower' && e.pointerType === 'mouse') { const h = hit(e); setHover(...(h || [null])); if (h) ui.tip(e.clientX, e.clientY); } return; }
  const dx = e.clientX - p[0], dy = e.clientY - p[1]; p[0] = e.clientX; p[1] = e.clientY; moved += Math.abs(dx) + Math.abs(dy);
  if (ptr.size === 2) { const [a, b] = [...ptr.values()], d = Math.hypot(a[0] - b[0], a[1] - b[1]); if (pinch) zoom((pinch - d) * 3); pinch = d; return; }
  if (moved > 6) setHover(null);
  const u = 3.2 / Math.min(W, H * 1.4);
  if (S.mode === 'tower') { S.goal.th -= dx * u; if (!S.top) S.goal.ph = clamp(S.goal.ph - dy * u * .6, .5, 1.545); }
  else if (S.mode === 'map') { S.mapGoal.th = clamp(S.mapGoal.th - dx * u * .5, -.7, .7); S.mapGoal.ph = clamp(S.mapGoal.ph + dy * u * .4, -.4, .4); }
  else if (S.mode === 'room') { const k = camera.fov / 60 * u * .62; S.vy = dx * k; S.vp = dy * k; S.yaw += S.vy; S.pitch = clamp(S.pitch + S.vp, -.95, .95); S.auto = false; ui.auto(false); ui.looked(); }
});
const upp = (e) => {
  if (!ptr.delete(e.pointerId)) return; pinch = 0; if (!ptr.size) canvas.classList.remove('drag');
  if (moved < 6 && S.mode === 'tower' && e.type === 'pointerup') { const h = hit(e); if (h) { if (e.pointerType === 'touch' && S.hover !== h.join('')) { setHover(...h); ui.tip(e.clientX, e.clientY); } else enter(...h); } else setHover(null); }
};
canvas.addEventListener('pointerup', upp); canvas.addEventListener('pointercancel', upp);
canvas.addEventListener('pointerleave', (e) => e.pointerType === 'mouse' && S.mode === 'tower' && !ptr.size && setHover(null));
function zoom(d) {
  if (S.mode === 'tower') S.goal.r = clamp(S.goal.r * Math.exp(d * .0008), 95, orbitR() * 1.35);
  else if (S.mode === 'map') S.mapGoal.z = clamp(S.mapGoal.z * Math.exp(d * .0008), .55, 1.25);
  else if (S.mode === 'room') { S.roll = clamp(S.roll - d * .011, -5, 5); ui.looked(); }
}
addEventListener('wheel', (e) => { if (e.target !== canvas && !(S.mode === 'room' && e.target.closest?.('.roomui'))) return; e.preventDefault(); zoom(clamp(e.deltaY, -120, 120)); }, { passive: false });
addEventListener('keydown', (e) => {
  if (ui.busy() || e.target.closest?.('input,select')) return;
  if (e.key === 'Escape') { if (S.mode === 'room') toMap(); else if (S.mode === 'map') toTower(); }
  const a = { ArrowLeft: 1, ArrowRight: -1 }[e.key]; const b = { ArrowUp: 1, ArrowDown: -1 }[e.key];
  if (a) { if (S.mode === 'room') S.vy += a * .02; else if (S.mode === 'tower') S.goal.th -= a * .15; else if (S.mode === 'map') S.mapGoal.th = clamp(S.mapGoal.th - a * .12, -.7, .7); }
  if (b) { if (S.mode === 'map' && e.target === document.body) setFloor(S.floor + b, S.side); }
});

// ---------------------------------------------------------------- frame
function resize() { W = innerWidth; H = innerHeight; camera.aspect = W / H; renderer.setPixelRatio(dpr); renderer.setSize(W, H, false); post.size(W, H, dpr); if (S.mode === 'tower' || S.mode === 'load') S.goal.r = S.orbit.r = orbitR(); if (S.mode === 'map') S.shiftGoal = ui.panelWidth() / 2; if (S.mode === 'room') S.baseFov = roomPose(S.room).fov; camera.updateProjectionMatrix(); }
const maxDpr = Math.min(devicePixelRatio, 1.6); dpr = params.has('shot') ? +params.get('shot') || 1 : maxDpr; addEventListener('resize', resize);

const pq = new THREE.Quaternion(), pp = V(0, 0, 0), eul = new THREE.Euler(0, 0, 0, 'YXZ'), clock = new THREE.Timer(); let slow = 0, frames = 0;
function step(dt) {
  time.value += dt; world?.children.forEach((c) => c.userData.tick?.());
  pq.copy(camera.quaternion); pp.copy(camera.position);
  const near = S.mode === 'tower' || S.mode === 'fly' && !home?.group.visible ? 6 : S.mode === 'map' ? 1 : S.mode === 'fly' ? clamp(camera.position.distanceTo(home.toWorld([8.5, 1, 3])) * .06 - .5, .08, 6) : .08; if (camera.near !== near) { camera.near = near; camera.updateProjectionMatrix(); }   // more depth precision, no flicker
  if (S.mode === 'tower') {
    if (!calm && !ptr.size && !S.hover && performance.now() - last > 3500) S.goal.th += dt * .035;
    for (const k in S.goal) S.orbit[k] = damp(S.orbit[k], S.goal[k], k === 'th' || k === 'ph' ? 4.5 : 3.2, dt);
    apply(orbitPose());
  } else if (S.mode === 'map') {
    for (const k in S.mapGoal) S.map[k] = damp(S.map[k], S.mapGoal[k], 5, dt);
    S.hop = damp(S.hop, 0, 7, dt); apply(mapPose()); camera.position.y -= S.hop * 1.6; ui.pins(project);
  } else if (S.mode === 'room') {
    if (S.auto) S.vy = damp(S.vy, -.0042 * dt * 60, 3, dt);
    if (!ptr.size) { S.yaw += S.vy; S.pitch = clamp(S.pitch + S.vp, -.95, .95); const f = Math.exp(-5 * dt); if (!S.auto) S.vy *= f; S.vp *= f; }
    walk(dt); eul.set(S.pitch, S.yaw, 0); camera.quaternion.setFromEuler(eul); camera.fov = damp(camera.fov, S.baseFov * S.fovMul, 6, dt); camera.updateProjectionMatrix();
  } else if (fly) {
    fly.t += dt / fly.f.seconds; fly.f.at(fly.t, camera); fly.during?.(fly.t);
    if (fly.t >= 1) { const d = fly.done; fly = null; d(); }
  }
  S.shift = damp(S.shift, S.shiftGoal, 4, dt);
  if (Math.abs(S.shift) > .5) camera.setViewOffset(W, H, S.shift, 0, W, H); else if (camera.view?.enabled) camera.clearViewOffset();
  // motion blur from how far the view turned and advanced
  const v = post.vel;
  if (S.mode === 'fly' && dt > 0) {
    const r = pq.invert().multiply(camera.quaternion), k = clamp(.016 / dt, .2, 1.2), fw = pp.sub(camera.position).applyQuaternion(camera.quaternion.clone().invert());
    const near = home?.group.visible ? .05 : .0016;
    v.set(clamp(-r.y * 1.1 * k, -.05, .05), clamp(r.x * 1.1 * k, -.05, .05), clamp(fw.z * near * k, -.06, .06));
  } else v.multiplyScalar(.6);
  post.render();
}
/** Scroll, W/S and up/down walk where you look; A/D step sideways. Walls and furniture stop you. */
function walk(dt) {
  const f = (keys.KeyW || keys.ArrowUp ? 1 : 0) - (keys.KeyS || keys.ArrowDown ? 1 : 0), r = (keys.KeyD ? 1 : 0) - (keys.KeyA ? 1 : 0), k = 1 - Math.exp(-9 * dt);
  S.wf += (f * 2 - S.wf) * k; S.wr += (r * 1.6 - S.wr) * k; const roll = S.roll * (1 - Math.exp(-5.5 * dt)); S.roll -= roll; if (Math.abs(S.roll) < .002) S.roll = 0;
  const go = roll * .42 + S.wf * dt, side = S.wr * dt; if (Math.abs(go) + Math.abs(side) < 1e-5) return;
  const s = Math.sin(S.yaw), c = Math.cos(S.yaw), dx = -s * go + c * side, dz = -c * go - s * side, m = home.group.scale.x, p = home.toLocal(camera.position);
  if (home.floor.move(p, dx * m, dz) < 1e-5) S.roll *= .5; camera.position.x = p.x * m + home.group.position.x; camera.position.z = p.z + home.group.position.z; const y = home.group.position.y + 1.5; camera.position.y = damp(camera.position.y, y, 6, dt); S.moved = true;
}
const keys = {}; addEventListener('keydown', (e) => { if (!ui.busy() && !e.target.closest?.('input,select')) keys[e.code] = true; }); addEventListener('keyup', (e) => (keys[e.code] = false)); addEventListener('blur', () => { for (const k in keys) keys[k] = false; });
function apply(o) { camera.position.copy(o.p); camera.quaternion.copy(o.q); if (camera.fov !== o.fov) { camera.fov = o.fov; camera.updateProjectionMatrix(); } }
function project(pin) { const p = home.toWorld(pin).project(camera); return [(p.x + 1) / 2 * W, (1 - p.y) / 2 * H, p.z < 1]; }
function loop(now) {
  requestAnimationFrame(loop); clock.update(now); const raw = clock.getDelta(); if (document.hidden) return;
  // step the resolution down on slower machines
  if (S.mode !== 'load' && ++frames > 40 && !params.has('shot')) { slow = lerp(slow, raw, .04); if (slow > .030 && dpr > .8) { dpr = Math.max(.8, dpr * .82); slow = .016; frames = 0; resize(); } }
  step(Math.min(raw, .05));      // after any resize, so the screen is never left empty
}

// ---------------------------------------------------------------- load
(async () => {
  document.title = `${cfg.brand}, ${cfg.tagline.toLowerCase()}`;
  world = makeWorld(time, !small); scene.add(world);
  veil = new THREE.Mesh(new THREE.PlaneGeometry(3000, 3000).rotateX(-Math.PI / 2), new THREE.ShaderMaterial({ transparent: true, uniforms: { k: { value: 0 } },
    vertexShader: 'varying vec2 p; void main(){ p = position.xz; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
    fragmentShader: 'varying vec2 p; uniform float k; void main(){ float d = length(p * vec2(.75, 1.)); gl_FragColor = vec4(mix(vec3(.012, .032, .150), vec3(.004, .011, .062), smoothstep(3., 34., d)), k); }' }));
  veil.visible = false; veil.renderOrder = 2; scene.add(veil); scene.background = new THREE.Color(.004, .011, .062);
  resize();
  const gl = await loadGlb('assets/site.glb', (a, b) => ui.progress(.1 + .6 * a / (b || 2e6)));
  tower = await makeTower(gl, cfg, time); scene.add(tower.group); ui.progress(.9);
  homeReady = loadGlb('assets/home.glb').then((h) => makeHome(h, small)).then(async (h) => { home = h; scene.add(h.group); h.place(tower.floorY(S.floor), S.side); return h; });
  homeReady.then((h) => setTimeout(() => h.probe(renderer, scene, camera), 600)).catch(() => {});
  const m = location.hash.match(/^#floor-(\d+)-([ab])(?:\/(\w+))?/);
  if (m) { await homeReady; S.floor = clamp(+m[1], 1, cfg.floors); S.side = m[2].toUpperCase(); }
  ui.progress(1); clock.reset?.();
  if (m) {
    place(); home.group.visible = true; await home.probe(renderer, scene, camera);
    const r = cfg.rooms.find((r) => r.id === m[3]);
    if (r) { S.room = r.id; ui.home(S.floor, S.side); ui.room(r, S.floor, S.side); apply(roomPose(r.id)); arriveRoom(); } else { S.shift = ui.panelWidth() / 2; arriveMap(); }
  } else { S.mode = 'tower'; ui.mode('tower'); if (!calm) { S.orbit.th -= .9; S.orbit.r *= 1.25; S.orbit.ph = 1.2; } }
  ui.ready(); requestAnimationFrame(loop);
  window.app = { S, step, enter, toRoom, toMap, toTower, camera, renderer, get home() { return home; }, get fly() { return fly; } };
})().catch((e) => { console.error(e); ui.fail(); });
