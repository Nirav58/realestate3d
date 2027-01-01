import * as THREE from 'three';
import cfg from '../config.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { route, soft } from '../../src/flight.js';
import { Floor } from '../../src/walk.js';
import { Pictures } from './pictures.js';
import { City } from './city.js';

const $ = (s) => document.querySelector(s), body = document.body, V = (x, y, z) => new THREE.Vector3(x, y, z), clamp = THREE.MathUtils.clamp, damp = THREE.MathUtils.damp, lerp = THREE.MathUtils.lerp, rad = Math.PI / 180;
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches, mob = () => innerWidth <= 820, nf = new Intl.NumberFormat('en-IN');
const fail = (t) => { $('#err').textContent = t; $('#err').hidden = false; $('#err').style.display = 'block'; };
let gl; try { gl = new THREE.WebGLRenderer({ canvas: $('#view'), antialias: true }); } catch { fail('This browser has 3D graphics turned off. Turn on hardware acceleration or open the page in another browser.'); throw new Error('no webgl'); }
gl.outputColorSpace = THREE.LinearSRGBColorSpace;            // pictures are shown exactly as photographed
const phone = matchMedia('(pointer: coarse)').matches, light = phone || (navigator.deviceMemory || 8) < 4 || navigator.connection?.saveData, max = gl.capabilities.maxTextureSize;
const BIG = light ? '_m' : '';                                // sharpest set this device should load
const cam = new THREE.PerspectiveCamera(50, 1, .03, 20000), EYE = 1.5;
const S = { mode: 'load', floor: cfg.startFloor, side: 'B', spot: null, yaw: 0, pitch: 0, vy: 0, vp: 0, zoom: 1, auto: false, o: cfg.orbit.start, go: cfg.orbit.start, hover: null, fly: null, fade: null, p: new THREE.Vector3(), roll: 0, wf: 0, wr: 0 }, held = new Set();

const pics = new Pictures(gl);

// ---------------------------------------------------------------- the tower: photographs projected on a simple model of the city
const O = cfg.orbit, N = O.views.length, city = new City(gl, O), vUrl = (i, q) => `img/city/${i}${q}.webp`;
const viewPic = (i) => pics.ready(vUrl(i, BIG)) || pics.ready(vUrl(i, '_s'));
// between the nine big photographs there is a smaller one every 2 degrees, shown while the tower turns
const TURN = Array.from({ length: (N - 1) * 16 / O.fine - 1 }, (_, i) => (i + 1) * O.fine).filter((d) => d % 16).map((d) => ({ o: d / 16, deg: O.views[0] + d, url: `img/turn/${String(d).padStart(3, '0')}.webp` })), MAIN = O.views.map((deg, i) => ({ o: i, deg, i }));
const frames = () => { const l = []; for (const f of MAIN) { const t = viewPic(f.i); if (t) l.push({ ...f, t }); } for (const f of TURN) { const t = pics.ready(f.url); if (t) l.push({ ...f, t }); } return l; };
let busyTurn = 0; function stream() {
  const near = light ? .8 : 1.15; for (const f of TURN) if (Math.abs(f.o - S.o) > near + .4 && pics.ready(f.url)) pics.drop(f.url);
  if (S.mode !== 'tower' || S.dive || !viewPic(Math.round(S.go))) return; const l = TURN.filter((f) => !bad.has(f.url) && !pics.has(f.url) && Math.abs(f.o - S.o) <= near).sort((a, b) => Math.abs(a.o - S.go) - Math.abs(b.o - S.go));
  while (busyTurn < 4 && l.length) { const f = l.shift(); busyTurn++; pics.get(f.url, { mip: true }).catch((e) => { if (e.message !== 'dropped') { bad.add(f.url); setTimeout(() => bad.delete(f.url), 15000); } }).finally(() => busyTurn--); }
  if (!l.length && !busyTurn && !light) pics.hold(TURN.map((f) => f.url));
}
const smooth = (a, b) => TURN.every((f) => f.o <= Math.min(a, b) || f.o >= Math.max(a, b) || pics.ready(f.url) || bad.has(f.url));

// a click flies towards the chosen floor before the plan opens, and the way back is the same flight reversed
const glide = (t) => t * t * t * (t * (t * 6 - 15) + 10), q0 = new THREE.Quaternion();
const floorAt = (f, s) => V(s === 'B' ? 9 : -9, cfg.baseHeight + (f - .5) * cfg.floorHeight, 1);
function dive(f, s, dir, then) { S.hover && setHover(null); S.to = undefined; S.dive = { t: 0, d: calm ? .01 : dir > 0 ? 1.9 : 1.7, dir, p: floorAt(f, s), z0: dir > 0 ? S.zoom : 1, z1: 4.2, then }; S.gz = S.zoom = 1; body.classList.toggle('flying', dir > 0); }
function diving(dt) { const d = S.dive; d.t = Math.min(1, d.t + dt / d.d); if (d.then && d.t > .66) { const t = d.then; d.then = null; t(); } if (d.t >= 1 && S.mode !== 'load') { if (d.dir < 0) { S.dive = null; last = performance.now(); } else if (S.mode === 'plan' && (d.over = (d.over || 0) + dt) > .7) { S.dive = null; body.classList.remove('flying'); } } }
function orbitCam() { const i = Math.min(Math.floor(S.o), N - 2), hw = Math.tan(O.fov / 2 * rad) * .94, a = cam.aspect / (16 / 9); city.stand(cam, lerp(O.views[i], O.views[i + 1], S.o - i)); if (cam.near !== 20) { cam.near = 20; } let z = S.zoom; if (S.dive) { const d = S.dive, e = glide(d.dir > 0 ? d.t : 1 - d.t); z = Math.exp(lerp(Math.log(d.z0), Math.log(d.z1), e)); q0.copy(cam.quaternion); cam.lookAt(d.p); cam.quaternion.copy(q0.slerp(cam.quaternion, glide(Math.min(1, (d.dir > 0 ? d.t : 1 - d.t) * 1.25)))); } cam.fov = 2 * Math.atan((a < 1 ? hw * 9 / 16 : hw / cam.aspect) / z) / rad; cam.updateProjectionMatrix(); cam.updateMatrixWorld(); }
function drawOrbit() { orbitCam(); return city.draw(S.o, cam, frames()); }
async function loadCity() {
  let data; if (self.DecompressionStream) try { const r = await fetch('city.glb.gz'); if (r.ok) data = await new Response(r.body.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer(); } catch {}
  data ||= await (await fetch('city.glb')).arrayBuffer(); city.add((await new GLTFLoader().parseAsync(data, '')).scene);
}
async function loadViews() {
  await Promise.all([loadCity(), pics.get('img/city/sky.webp').then((t) => (city.u.clear.value = t)), pics.get(vUrl(O.start, '_s'), { mip: true }).then(() => ($('#bar').style.transform = 'scaleX(.7)'))]);
  (async () => { for (const d of [1, 2, 3, 4, 5, 6, 7, 8]) await Promise.all([O.start - d, O.start + d].filter((i) => i >= 0 && i < N).map((i) => pics.get(vUrl(i, '_s'), { mip: true }).catch(() => {}))); })();
}
// the sharp ones follow the visitor: the view in front first, then its neighbours; far ones leave the graphics memory
const bad = new Set(); let sharpening = false; async function sharpen() {
  if (sharpening || S.mode !== 'tower') return; const c = Math.round(S.go), want = [c, c + 1, c - 1].filter((i) => i >= 0 && i < N), i = want.find((j) => !bad.has(j) && !pics.ready(vUrl(j, BIG))); for (let j = 0; j < N; j++) if (Math.abs(j - S.o) > 2.2 && pics.ready(vUrl(j, BIG))) pics.drop(vUrl(j, BIG)); if (i === undefined) return;
  sharpening = true; try { await pics.get(vUrl(i, BIG), { mip: true }); } catch { bad.add(i); setTimeout(() => bad.delete(i), 8000); } sharpening = false;
}

// ---------------------------------------------------------------- rooms: 360 photographs projected on the real geometry
const world = new THREE.Scene(), at = (s) => V(s.at[0], EYE, -s.at[1]), byId = Object.fromEntries(cfg.spots.map((s) => [s.id, s]));
const roomU = { a: { value: null }, b: { value: null }, pa: { value: V(0, 0, 0) }, pb: { value: V(0, 0, 0) }, k: { value: 0 }, ta: { value: new THREE.Vector2(1, 1) }, tb: { value: new THREE.Vector2(1, 1) }, eyeAt: { value: V(0, 0, 0) } };
const proj = (bg) => new THREE.ShaderMaterial({ uniforms: roomU, side: THREE.DoubleSide, depthWrite: !bg, defines: bg ? { BG: 1 } : {}, vertexShader: `varying vec3 w; void main(){
    #ifdef BG
      w = position; vec4 p = projectionMatrix * vec4(mat3(viewMatrix) * position, 1.); gl_Position = p.xyww;
    #else
      vec4 q = modelMatrix * vec4(position, 1.); w = q.xyz; gl_Position = projectionMatrix * viewMatrix * q;
    #endif
  }`, fragmentShader: `uniform sampler2D a, b; uniform vec3 pa, pb, eyeAt; uniform float k; uniform vec2 ta, tb; varying vec3 w;
  vec2 eq(vec3 d){ d = normalize(d); return vec2(.5 + atan(d.x, -d.z) * .15915494, .5 + asin(clamp(d.y, -1., 1.)) * .31830989); }
  vec3 px(sampler2D t, vec3 d, vec2 texel){ vec2 u = eq(d); vec3 c = texture2D(t, u).rgb; vec3 n = texture2D(t, vec2(u.x, u.y + texel.y)).rgb + texture2D(t, vec2(u.x, u.y - texel.y)).rgb + texture2D(t, vec2(fract(u.x + texel.x), u.y)).rgb + texture2D(t, vec2(fract(u.x - texel.x), u.y)).rgb; return clamp(c + (c - n * .25) * .45, 0., 1.); }
  void main(){
    #ifdef BG
      vec3 da = w, db = w;
    #else
      vec3 da = w - pa, db = w - pb;
    #endif
    vec3 c = k <= 0. ? px(a, da, ta) : k >= 1. ? px(b, db, tb) : mix(px(a, da, ta), px(b, db, tb), k); gl_FragColor = vec4(c, 1.); }` });
const bg = new THREE.Mesh(new THREE.SphereGeometry(1, 32, 24), proj(true)); bg.frustumCulled = false; bg.renderOrder = -1; world.add(bg);
const floor = new Floor(); let shape = false; const shapeReady = () => shape || (shape = new Promise((ok) => { const l = new GLTFLoader(); l.setMeshoptDecoder(MeshoptDecoder); l.load('shape.glb', (g) => { const m = proj(false); g.scene.traverse((o) => { if (o.isMesh) { o.material = m; o.frustumCulled = false; o.updateWorldMatrix(true, false); floor.add(o.geometry.attributes.position, o.geometry.index, o.matrixWorld); } }); world.add(g.scene); ok(true); }, undefined, () => ok(false)); }));
const rUrl = (id, q) => `img/room/${id}${q}.webp`, sharpRoom = max >= 8192 ? BIG : '_m', best = (id) => pics.ready(rUrl(id, sharpRoom)) || pics.ready(rUrl(id, '_s'));
const pano = async (id) => best(id) || pics.get(rUrl(id, '_s')), put = (q, t, id) => { roomU[q].value = t; roomU[`p${q}`].value.copy(at(byId[id])); roomU[`t${q}`].value.set(1 / t.size[0], 1 / t.size[1]); };
/** Blends the picture on the walls into another one, without moving. */
function fadeTo(id, t, s = .5) { if (S.fly || S.fade) return false; put('b', t, id); roomU.k.value = 0; S.fade = { t: 0, s, id }; return true; }
let polishing = false; async function polish() {
  if (polishing || S.mode !== 'room' || S.fly) return; const id = S.spot, u = rUrl(id, sharpRoom); for (const s of cfg.spots) { const x = rUrl(s.id, sharpRoom), t = pics.ready(x); if (t && s.id !== id && !byId[id].next.slice(0, light ? 0 : 1).includes(s.id) && roomU.a.value !== t && roomU.b.value !== t) pics.drop(x); }
  const t = pics.ready(u); if (t) { if (roomU.a.value !== t && !S.fade) fadeTo(id, t, .35); return; } polishing = true; try { await pics.get(u); } catch { await new Promise((k) => setTimeout(k, 4000)); } polishing = false;
}
const lookYaw = (s) => Math.atan2(-(s.look[0] - s.at[0]), s.look[1] - s.at[1]), lookPitch = (s) => Math.atan2(s.look[2] - EYE, Math.hypot(s.look[0] - s.at[0], s.look[1] - s.at[1]));
const baseFov = () => clamp(2 * Math.atan(Math.tan((cam.aspect < .9 ? 58 : 82) / 2 * rad) / cam.aspect) / rad, 36, 74);
function roomCam(p) { cam.near = .03; cam.position.copy(p); cam.rotation.set(S.pitch, S.yaw, 0, 'YXZ'); cam.fov = baseFov() / S.zoom; cam.updateProjectionMatrix(); if (S.side === 'A') { cam.projectionMatrix.elements[0] *= -1; cam.projectionMatrixInverse.copy(cam.projectionMatrix).invert(); } cam.updateMatrixWorld(); }

// ---------------------------------------------------------------- interface
const facts = (f, s) => { const sold = cfg.sold.some(([a, b]) => a === f && b === s); return sold ? 'Sold' : `Available from ₹${(cfg.home.priceFrom + (f - 1) * cfg.home.pricePerFloor).toFixed(2)} cr`; };
document.querySelectorAll('[data-brand]').forEach((n) => (n.textContent = cfg.brand)); $('[data-tagline]').textContent = cfg.tagline; $('#note').textContent = `${cfg.disclaimer} Views are shown from floor ${cfg.viewFloor}.`; { const c = document.createElement('a'); c.href = 'https://github.com/Nirav58/realestate3d/blob/main/realistic/CREDITS.md'; c.textContent = 'Credits'; c.style.color = 'inherit'; $('#note').append(' ', c); }
const setMode = (m) => { S.mode = m; body.dataset.mode = m; if (m !== 'tower') setHover(null); }, wait = (v) => body.classList.toggle('waiting', v);
const main = cfg.spots.filter((s) => !s.of), pins = [];
{ const p = cfg.plan, c = new THREE.PerspectiveCamera(2 * Math.atan(Math.tan(p.fov / 2 * rad) * p.ratio) / rad, 1 / p.ratio, .1, 100); c.position.set(p.eye[0], p.eye[2], -p.eye[1]); c.lookAt(p.aim[0], p.aim[2], -p.aim[1]); c.updateMatrixWorld();
  for (const s of main) {
    const q = V(s.pin[0], .6, -s.pin[1]).project(c), b = document.createElement('button'); b.type = 'button'; b.className = 'pin'; b.textContent = mob() ? s.short || s.name : s.name; b.setAttribute('aria-label', s.name); b.onclick = () => enter(s.id); $('#pins').append(b); pins.push([b, (q.x + 1) * 50, (1 - q.y) * 50]);
    const li = document.createElement('li'); li.innerHTML = `<button type="button"><img src="img/thumb/${s.id}.webp" alt="" width="64" height="40" loading="lazy"><span></span><small>${s.area} sq ft</small></button>`; li.querySelector('span').textContent = s.name; li.firstChild.onclick = () => enter(s.id); $('#rooms').append(li);
    const r = document.createElement('button'); r.type = 'button'; r.dataset.id = s.id; r.innerHTML = `<img src="img/thumb/${s.id}.webp" alt="" width="128" height="80" loading="lazy"><span></span>`; r.querySelector('span').textContent = s.name; r.onclick = () => walk(s.id); $('#rail').append(r);
  } }
const rings = cfg.spots.map((s) => { const b = document.createElement('button'); b.type = 'button'; b.className = 'ring'; b.innerHTML = '<i></i><span></span>'; b.lastChild.textContent = s.name; b.setAttribute('aria-label', `Walk to ${s.name}`); b.onclick = () => walk(s.id); $('#rings').append(b); return [b, s]; });
function home(f, side) {
  S.floor = f = clamp(f, 1, cfg.floors); S.side = side; $('#floor').textContent = `Floor ${f}`; document.querySelectorAll('[data-side]').forEach((n) => n.setAttribute('aria-pressed', n.dataset.side === side)); const h = cfg.home;
  $('#facts').textContent = `${h.beds} bedrooms and ${h.baths} baths in ${nf.format(h.carpet)} sq ft, with a ${h.balcony} sq ft balcony. About ${Math.round(cfg.baseHeight + (f - 1) * cfg.floorHeight)} m above the ground, facing the river. ${h.finish}.`;
  const t = facts(f, side); $('#price').textContent = t; $('#price').classList.toggle('sold', t === 'Sold'); $('#up').disabled = f === cfg.floors; $('#down').disabled = f === 1; $('.board').classList.toggle('flip', side === 'A'); for (const [b, x, y] of pins) { b.style.left = `${side === 'A' ? 100 - x : x}%`; b.style.top = `${y}%`; } $('#where').textContent = `Floor ${f}, Home ${side}`; hash();
}
function title() { const s = byId[S.spot], id = s.of || s.id; $('#roomName').textContent = s.name; document.querySelectorAll('#rail button').forEach((n) => { const on = n.dataset.id === id; n.setAttribute('aria-current', on); if (on && mob()) n.scrollIntoView({ inline: 'center', block: 'nearest' }); }); }
function hash() { const h = S.mode === 'room' ? `#floor-${S.floor}-${S.side.toLowerCase()}-${S.spot}` : S.mode === 'plan' ? `#floor-${S.floor}-${S.side.toLowerCase()}` : ''; try { history.replaceState(null, '', location.pathname + location.search + h); } catch {} }
const wait_ = (ms) => new Promise((ok) => setTimeout(ok, calm ? 0 : ms));
const aimPlan = (id) => { const s = byId[id], p = pins[main.findIndex((m) => m.id === (s.of || s.id))]; if (p) $('.board').style.transformOrigin = `${S.side === 'A' ? 100 - p[1] : p[1]}% ${p[2]}%`; };
const swap = async (fn) => { body.classList.add('swap'); await new Promise((r) => setTimeout(r, calm ? 0 : 430)); await fn(); body.classList.remove('swap'); };

async function openPlan(f, side) { home(f, side); wait(true); const im = $('#planImg'); if (!im.src) im.src = 'img/plan.webp'; try { await im.decode(); } catch {} wait(false); if (S.mode === 'room') { aimPlan(S.spot); const b = $('.board'); b.style.transition = 'none'; body.classList.add('into'); void b.offsetWidth; b.style.transition = ''; } else $('.board').style.transformOrigin = '50% 50%'; setMode('plan'); body.classList.remove('into'); S.zoom = S.gz = 1; S.auto = false; hash(); shapeReady(); for (const s of main) pano(s.id).catch(() => {}); }
async function enter(id) {
  if (S.fly || body.classList.contains('waiting') || body.classList.contains('into')) return; wait(true); let t; try { [t] = await Promise.all([pano(id), shapeReady()]); } catch { wait(false); return; } wait(false);
  if (S.mode === 'plan' && !S.boot) { S.dive = null; body.classList.remove('flying'); aimPlan(id); body.classList.add('into'); await wait_(520); setTimeout(() => body.classList.remove('into'), 900); }
  const s = byId[id]; S.spot = id; S.fade = null; put('a', t, id); put('b', t, id); roomU.k.value = 0; S.p.copy(at(s)); S.roll = S.wf = S.wr = 0; S.yaw = lookYaw(s); S.pitch = lookPitch(s); S.vy = S.vp = 0; S.zoom = calm ? 1 : .78; S.gz = 1; setMode('room'); title(); hash(); warm();
}
const warm = () => { const n = byId[S.spot].next; setTimeout(() => n.forEach((i) => pano(i).catch(() => {})), 300); };
async function walk(id, keep) {
  if (S.fly || id === S.spot && S.p.distanceTo(at(byId[id])) < .3 || body.classList.contains('waiting')) return; wait(true); let t; try { t = await pano(id); } catch { wait(false); return; } wait(false);
  if (S.fade) { const f = S.fade; put('a', roomU.b.value, f.id); S.fade = null; } const a = byId[S.spot], b = byId[id], k = (s) => (s.of || s.id), pts = [S.p.clone(), ...(k(a) === k(b) ? [] : route(k(a), k(b)).map(([x, d]) => V(x, EYE, -d))), at(b)].filter((p, i, l) => i === 0 || i === l.length - 1 || p.distanceTo(l[0]) > .8 && p.distanceTo(l.at(-1)) > .8);
  const len = [0]; for (let i = 1; i < pts.length; i++) len.push(len[i - 1] + pts[i].distanceTo(pts[i - 1])); put('b', t, id); roomU.k.value = 0; S.roll = S.wf = S.wr = 0; S.auto = false; $('#auto').setAttribute('aria-pressed', false); $('#auto').textContent = 'Look around in 360°';
  const turn = (y) => { let d = y - S.yaw; d = Math.atan2(Math.sin(d), Math.cos(d)); return S.yaw + d; }, y0 = S.yaw, p0 = S.pitch, L = len.at(-1); body.classList.add('moving'); S.spot = id; title();
  S.fly = { t: 0, d: calm ? .01 : clamp(L / 2.7 + 1.2, 1.9, 5.4), step(e) { const m = e * L; let i = 0; while (i < pts.length - 2 && m > len[i + 1]) i++; const q = clamp((m - len[i]) / (len[i + 1] - len[i] || 1), 0, 1); const p = pts[i].clone().lerp(pts[i + 1], q); roomU.k.value = THREE.MathUtils.smoothstep(e, .22, .78); if (keep) { S.yaw += S.vy; S.vy *= .9; } else { S.yaw = lerp(y0, turnTo, soft(e)); S.pitch = lerp(p0, lookPitch(b), soft(e)); } return p; }, done() { put('a', t, id); roomU.k.value = 0; S.p.copy(at(b)); S.fly = null; S.vy = S.vp = 0; body.classList.remove('moving'); hash(); warm(); } };
  const turnTo = turn(lookYaw(b)); S.gz = 1;
}
function tower() { if (S.fly || S.dive || body.classList.contains('into')) return; const go = () => { setMode('tower'); dive(S.floor, S.side, -1); hash(); }; S.mode === 'plan' ? go() : swap(go); }
$('#up').onclick = () => home(S.floor + 1, S.side); $('#down').onclick = () => home(S.floor - 1, S.side); document.querySelectorAll('[data-side]').forEach((n) => (n.onclick = () => home(S.floor, n.dataset.side))); $('#toTower').onclick = tower; $('#toPlan').onclick = () => !S.fly && openPlan(S.floor, S.side); $('#logo').onclick = (e) => { e.preventDefault(); if (S.mode !== 'tower') tower(); };
$('#auto').onclick = () => { S.auto = !S.auto; $('#auto').setAttribute('aria-pressed', S.auto); $('#auto').textContent = S.auto ? 'Stop turning' : 'Look around in 360°'; };
const dlg = $('#book'), form = $('#book form'); document.querySelectorAll('[data-book]').forEach((n) => (n.onclick = () => { form.hidden = false; $('#sent').hidden = true; form.home.value = S.mode === 'tower' ? 'Not decided yet' : `Floor ${S.floor}, Home ${S.side}`; const d = new Date(Date.now() + 864e5); form.day.min = new Date(d - d.getTimezoneOffset() * 6e4).toISOString().slice(0, 10); dlg.showModal(); })); dlg.onclick = (e) => { if (e.target === dlg || e.target.closest('[data-close]')) dlg.close(); };
form.onsubmit = (e) => { e.preventDefault(); const v = Object.fromEntries(new FormData(form)), t = `Hello ${cfg.brand}, I would like to book a site visit.\nName: ${v.name}\nPhone: ${v.phone}\nHome: ${v.home}\nPreferred day: ${v.day}, ${v.slot}`; if (cfg.whatsapp) open(`https://wa.me/${cfg.whatsapp}?text=${encodeURIComponent(t)}`, '_blank', 'noopener'); $('#sent p').textContent = cfg.whatsapp ? 'WhatsApp is open with your request filled in. Press send there to finish.' : 'Booking is not connected yet, so nothing was sent.'; form.hidden = true; $('#sent').hidden = false; };

// ---------------------------------------------------------------- picking a floor on the photograph
const ray = new THREE.Raycaster(), box = new THREE.Box3(V(-18.5, cfg.baseHeight, -10.6), V(18.5, cfg.baseHeight + cfg.floors * cfg.floorHeight, 2.75)), poly = $('#mark polygon');
function hit(e) { orbitCam(); ray.setFromCamera(new THREE.Vector2(e.clientX / innerWidth * 2 - 1, 1 - e.clientY / innerHeight * 2), cam); const p = ray.ray.intersectBox(box, V(0, 0, 0)); return p ? [clamp(Math.floor((p.y - cfg.baseHeight) / cfg.floorHeight) + 1, 1, cfg.floors), p.x >= 0 ? 'B' : 'A'] : null; }
function setHover(h, e) { S.hover = h; $('#tip').hidden = !h; if (!h) return poly.setAttribute('points', ''); $('#tip').innerHTML = `<b>Floor ${h[0]}, Home ${h[1]}</b><span>${facts(...h)}</span>${e?.pointerType === 'touch' ? '<em>Tap again to go inside</em>' : ''}`; if (e) $('#tip').style.transform = `translate(${clamp(e.clientX + 18, 10, innerWidth - 240)}px, ${Math.max(e.clientY - 26, 70)}px)`; outline(); }
function outline() { if (!S.hover) return; orbitCam(); const [f, s] = S.hover, y = cfg.baseHeight + (f - 1) * cfg.floorHeight - .3, k = s === 'B' ? 1 : -1, pts = []; for (const x of [0, 18.4 * k]) for (const yy of [y, y + cfg.floorHeight]) for (const z of [2.8, -10.4]) { const p = V(x, yy, z).project(cam); pts.push([(p.x + 1) / 2 * innerWidth, (1 - p.y) / 2 * innerHeight]); } pts.sort((a, b) => a[0] - b[0] || a[1] - b[1]); const cr = (o, a, b) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]), half = (l) => { const h = []; for (const p of l) { while (h.length > 1 && cr(h.at(-2), h.at(-1), p) <= 0) h.pop(); h.push(p); } h.pop(); return h; }; poly.setAttribute('points', [...half(pts), ...half([...pts].reverse())].map((p) => p.map((v) => v.toFixed(1)).join()).join(' ')); }

const view = $('#view'), ptr = new Map(); let moved = 0, pinch = 0, last = 0;
view.addEventListener('pointerdown', (e) => { view.setPointerCapture(e.pointerId); ptr.set(e.pointerId, [e.clientX, e.clientY]); moved = 0; view.classList.add('drag'); });
view.addEventListener('pointermove', (e) => { last = performance.now(); const p = ptr.get(e.pointerId); if (!p) { if (S.mode === 'tower' && !S.dive && e.pointerType === 'mouse') setHover(hit(e), e); return; } const dx = e.clientX - p[0], dy = e.clientY - p[1]; p[0] = e.clientX; p[1] = e.clientY; moved += Math.abs(dx) + Math.abs(dy);
  if (ptr.size === 2) { const [a, b] = [...ptr.values()], d = Math.hypot(a[0] - b[0], a[1] - b[1]); if (pinch) S.mode === 'room' ? roll((pinch - d) * 1.4) : zoom((pinch - d) * 3); pinch = d; return; }
  if (S.dive) return; if (S.mode === 'tower') { if (moved > 6) setHover(null); S.go = clamp(S.go - dx * 5.4 / Math.max(innerWidth, 700), 0, N - 1); } else if (S.mode === 'room' && !S.fly) { const k = cam.fov * rad / innerHeight * (S.side === 'A' ? -1 : 1); S.vy = dx * k; S.vp = dy * Math.abs(k); S.yaw += S.vy; S.pitch = clamp(S.pitch + S.vp, -1.2, 1.2); if (S.auto) $('#auto').click(); } });
const upp = (e) => { if (!ptr.delete(e.pointerId)) return; pinch = 0; view.classList.remove('drag'); if (S.mode === 'tower') { if (moved < 6 && e.type === 'pointerup' && !S.dive) { const h = hit(e); if (!h) setHover(null); else if (e.pointerType === 'touch' && String(S.hover) !== String(h)) setHover(h, e); else swapPlan(...h); } } }; view.addEventListener('pointerup', upp); view.addEventListener('pointercancel', upp); view.addEventListener('pointerleave', (e) => e.pointerType === 'mouse' && !ptr.size && S.mode === 'tower' && setHover(null));
const swapPlan = (f, s) => { const im = $('#planImg'); if (!im.src) im.src = 'img/plan.webp'; dive(f, s, 1, () => openPlan(f, s)); };
const zoom = (d) => { if (S.dive) return; S.to = undefined; S.gz = clamp((S.gz ?? S.zoom) * Math.exp(-d * .0009), 1, 2.6); setHover(null); };
const roll = (d) => { if (S.fly) return; S.roll = clamp(S.roll - d * .011, -5, 5); body.classList.add('looked'); };
addEventListener('wheel', (e) => { if (dlg.open || S.mode === 'plan' || e.target.closest?.('#rail')) return; e.preventDefault(); const d = clamp(e.deltaY * (e.deltaMode ? 33 : 1), -120, 120); last = performance.now(); if (S.mode === 'room') roll(d); else if (S.mode === 'tower') zoom(d); }, { passive: false });
addEventListener('keydown', (e) => { if (dlg.open || e.target.closest?.('input,select')) return; if (S.dive) return; if (e.key === 'Escape') S.mode === 'room' ? openPlan(S.floor, S.side) : S.mode === 'plan' && tower(); const d = { ArrowLeft: 1, ArrowRight: -1 }[e.key]; if (d) S.mode === 'tower' ? (S.to = undefined, S.go = clamp(Math.round(S.go) - d, 0, N - 1), last = performance.now()) : S.mode === 'room' && !S.fly && (S.vy += d * .03 * (S.side === 'A' ? -1 : 1)); });

const KEYS = { KeyW: 'f', ArrowUp: 'f', KeyS: 'b', ArrowDown: 'b', KeyA: 'l', KeyD: 'r' }; addEventListener('keydown', (e) => { if (S.mode === 'room' && !dlg.open && KEYS[e.code]) { held.add(KEYS[e.code]); body.classList.add('looked'); e.preventDefault(); } }); addEventListener('keyup', (e) => held.delete(KEYS[e.code])); addEventListener('blur', () => held.clear());

// ---------------------------------------------------------------- frame
let dirty = false; addEventListener('resize', () => (dirty = true));
function resize() { cam.aspect = innerWidth / innerHeight; gl.setPixelRatio(Math.min(devicePixelRatio, phone ? 2 : 1.6)); gl.setSize(innerWidth, innerHeight, false); setHover(null); }
const v2 = V(0, 0, 0);
const LEASH = 1.05;
/** Scroll, W/S and up/down walk where you look; A/D step sideways. Walls and furniture stop you. */
function stroll(dt) {
  const f = held.has('f') - held.has('b'), r = held.has('r') - held.has('l'), e = 1 - Math.exp(-8 * dt); S.wf += (f * 1.9 - S.wf) * e; S.wr += (r * 1.5 - S.wr) * e; const g = S.roll * (1 - Math.exp(-5.5 * dt)); S.roll -= g; if (Math.abs(S.roll) < .002) S.roll = 0;
  const go = g * .42 + S.wf * dt, side = S.wr * dt * (S.side === 'A' ? -1 : 1); if (Math.abs(go) + Math.abs(side) > 1e-5) { const s = Math.sin(S.yaw), c = Math.cos(S.yaw); const x = -s * go + c * side, z = -c * go - s * side, m = at(byId[S.spot]), d0 = S.p.distanceTo(m), rest = clamp(((byId[S.spot].leash || LEASH) - Math.hypot(S.p.x + x - m.x, S.p.z + z - m.z)) / .35, 0, 1);
    // a photograph stretches when you stray far from where it was taken: slow down there and glide on to the next point ahead
    const out = Math.hypot(S.p.x + x - m.x, S.p.z + z - m.z) > d0, slow = out ? rest : 1; if (floor.move(S.p, x * slow, z * slow) < 1e-5 && !out) S.roll *= .5;
    if (out && slow < .35 && !S.fade) { const l = Math.hypot(x, z); let to = null, best_ = .72; for (const id of byId[S.spot].next) { const q = at(byId[id]).sub(S.p), a = (q.x * x + q.z * z) / (l * Math.hypot(q.x, q.z) || 1); if (a > best_) { best_ = a; to = id; } } S.roll = 0; if (to) { walk(to, true); return; } } }
  // closer to another camera point than to this one: its photograph takes over
  if (S.fade) { S.fade.t += dt / S.fade.s; roomU.k.value = THREE.MathUtils.smoothstep(S.fade.t, 0, 1); if (S.fade.t >= 1) { put('a', roomU.b.value, S.fade.id); roomU.k.value = 0; S.fade = null; } return; }
  const d = (id) => at(byId[id]).distanceTo(S.p), here = d(S.spot); let to = null, m = here - .35; for (const id of byId[S.spot].next) if (d(id) < m && best(id) && !(S.p.x > byId[id].upTo)) { m = d(id); to = id; }
  if (to && fadeTo(to, best(to), .7)) { S.spot = to; title(); hash(); warm(); }
}
let tick = 0;
function step(dt) {
  S.zoom = damp(S.zoom, S.gz ?? 1, S.mode === 'room' ? 2.2 : 3.2, dt); if ((tick = (tick + 1) % 12) === 0) S.mode === 'tower' ? (sharpen(), stream()) : S.mode === 'room' && polish();
  if (S.mode === 'tower' || S.mode === 'load' || S.dive) {
    if (S.dive) diving(dt);
    const rest = performance.now() - last; if (S.mode === 'tower' && !ptr.size && !S.dive) { if (!calm && !S.hover && rest > 7000 && S.zoom < 1.05) { last = performance.now(); S.dir ||= 1; const i = Math.round(S.go) + S.dir; if (i < 0 || i > N - 1) S.dir *= -1; const to = Math.round(S.go) + S.dir; if (smooth(S.go, to)) S.to = to; } else if (S.to !== undefined) { S.go += clamp(S.to - S.go, -dt * .45, dt * .45); if (Math.abs(S.to - S.go) < 1e-4) S.to = undefined; } else if (rest > 350) S.go = damp(S.go, Math.round(S.go), 1.6, dt); } else S.to = undefined;
    const o = S.o; S.o = clamp(damp(S.o, S.go, 7, dt), 0, N - 1); drawOrbit(); if (S.hover && Math.abs(o - S.o) > 1e-4) outline();
  }
  else if (S.mode === 'room') {
    if (S.fly) { S.fly.t += dt / S.fly.d; const f = S.fly; S.p.copy(f.step(soft(Math.min(f.t, 1)))); if (f.t >= 1) f.done(); }
    else { stroll(dt); if (S.auto) S.yaw -= dt * .16; else if (!ptr.size) { S.yaw += S.vy; S.pitch = clamp(S.pitch + S.vp, -1.2, 1.2); const f = Math.exp(-5 * dt); S.vy *= f; S.vp *= f; } }
    const p = S.p;
    roomCam(p); gl.render(world, cam);
    const n = S.fly ? [] : byId[S.spot].next; for (const [b, s] of rings) { let on = n.includes(s.id); if (on) { v2.set(s.at[0], .02, -s.at[1]).project(cam); on = v2.z < 1 && Math.abs(v2.x) < .96 && Math.abs(v2.y) < .94 && !(v2.y < -1 + 520 / innerHeight && v2.x < -1 + 900 / innerWidth) && !(innerWidth > 820 && v2.x > 1 - 330 / innerWidth); if (on) b.style.transform = `translate(${((v2.x + 1) / 2 * innerWidth).toFixed(1)}px, ${((1 - v2.y) / 2 * innerHeight).toFixed(1)}px)`; } b.classList.toggle('on', on); }
  }
}
let t0 = 0; function loop(t) { requestAnimationFrame(loop); const d = Math.min((t - t0) / 1000, .05); t0 = t; if (dirty) { dirty = false; resize(); } if (!document.hidden) step(d); }
(async () => {
  resize(); const m = location.hash.match(/^#floor-(\d+)-([ab])(?:-(\w+))?/);
  await loadViews(); $('#bar').style.transform = 'scaleX(1)'; setMode('tower');
  S.boot = true; if (m) { await openPlan(+m[1], m[2].toUpperCase()); if (byId[m[3]]) await enter(m[3]); }
  S.boot = false; body.classList.add('ready'); setTimeout(() => { const im = $('#planImg'); if (!im.src) im.src = 'img/plan.webp'; }, 4000); requestAnimationFrame(loop); window.tour = { S, step, walk, enter, openPlan, tower, cam, pics, city, floor, held, dive, frames, TURN };
})().catch((e) => { console.error(e); fail('The pictures could not load. Check the connection and reload the page.'); });
