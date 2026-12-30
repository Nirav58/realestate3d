import * as THREE from 'three';
import cfg from '../config.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { route, soft } from '../../src/flight.js';

const $ = (s) => document.querySelector(s), body = document.body, V = (x, y, z) => new THREE.Vector3(x, y, z), clamp = THREE.MathUtils.clamp, damp = THREE.MathUtils.damp, lerp = THREE.MathUtils.lerp, rad = Math.PI / 180;
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches, mob = () => innerWidth <= 820, nf = new Intl.NumberFormat('en-IN');
const fail = (t) => { $('#err').textContent = t; $('#err').hidden = false; $('#err').style.display = 'block'; };
let gl; try { gl = new THREE.WebGLRenderer({ canvas: $('#view'), antialias: true }); } catch { fail('This browser has 3D graphics turned off. Turn on hardware acceleration or open the page in another browser.'); throw new Error('no webgl'); }
gl.outputColorSpace = THREE.LinearSRGBColorSpace;            // pictures are shown exactly as photographed
const small = gl.capabilities.maxTextureSize < 5120 || matchMedia('(pointer: coarse)').matches ? '_s' : '';
const cam = new THREE.PerspectiveCamera(50, 1, .03, 3000), EYE = 1.5;
const S = { mode: 'load', floor: cfg.startFloor, side: 'B', spot: null, yaw: 0, pitch: 0, vy: 0, vp: 0, zoom: 1, auto: false, o: cfg.orbit.start, go: cfg.orbit.start, vo: 0, hover: null, fly: null };

const loader = new THREE.TextureLoader(), cache = new Map();
function picture(url) { if (!cache.has(url)) cache.set(url, new Promise((ok, no) => loader.load(url, (t) => { t.minFilter = t.magFilter = THREE.LinearFilter; t.generateMipmaps = false; t.colorSpace = THREE.NoColorSpace; ok(t); }, undefined, no)).catch((e) => { cache.delete(url); throw e; })); return cache.get(url); }

// ---------------------------------------------------------------- the tower: 49 photographs on a turntable
const O = cfg.orbit, frames = Array(O.frames).fill(null), quadScene = new THREE.Scene(), quadCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
const quadM = new THREE.ShaderMaterial({ depthTest: false, uniforms: { a: { value: null }, b: { value: null }, k: { value: 0 }, s: { value: new THREE.Vector2(1, 1) } }, vertexShader: 'varying vec2 u; void main(){ u = uv; gl_Position = vec4(position.xy, 0., 1.); }', fragmentShader: 'uniform sampler2D a, b; uniform float k; uniform vec2 s; varying vec2 u; void main(){ vec2 q = (u - .5) * s + .5; gl_FragColor = vec4(mix(texture2D(a, q).rgb, texture2D(b, q).rgb, k), 1.); }' });
quadScene.add(new THREE.Mesh(new THREE.PlaneGeometry(2, 2), quadM));
const near = (i) => { for (let d = 0; d < O.frames; d++) for (const j of [i - d, i + d]) if (frames[j]) return frames[j]; };
function drawOrbit() {
  const i = Math.floor(S.o), f = S.o - i, z = 1 / S.zoom, a = cam.aspect / (16 / 9); quadM.uniforms.a.value = near(clamp(i, 0, O.frames - 1)); quadM.uniforms.b.value = near(clamp(i + 1, 0, O.frames - 1)); quadM.uniforms.k.value = THREE.MathUtils.smoothstep(f, .2, .8);
  quadM.uniforms.s.value.set(a < 1 ? a * z : z, a < 1 ? z : z / a); gl.render(quadScene, quadCam);
}
function orbitCam() { const t = (O.from + S.o * O.step) * rad, hw = Math.tan(O.fov / 2 * rad), a = cam.aspect / (16 / 9); cam.position.set(O.radius * Math.sin(t), O.eye, O.radius * Math.cos(t) + 4); cam.up.set(0, 1, 0); cam.lookAt(0, O.aim, -4); cam.fov = 2 * Math.atan((a < 1 ? hw * 9 / 16 : hw / cam.aspect) / S.zoom) / rad; cam.updateProjectionMatrix(); cam.updateMatrixWorld(); }
async function loadFrames() {
  const order = []; for (const step of [8, 4, 2, 1]) for (let i = 0; i < O.frames; i += step) if (!order.includes(i)) order.push(i); order.sort((a, b) => (a % 8 ? 1 : 0) - (b % 8 ? 1 : 0)); let n = 0; const first = [O.start, ...order.filter((i) => i !== O.start)];
  await picture(`img/orbit/${String(O.start).padStart(2, '0')}.webp`).then((t) => (frames[O.start] = t)); $('#bar').style.transform = 'scaleX(.6)';
  const run = async () => { while (n < first.length) { const i = first[n++]; try { frames[i] = await picture(`img/orbit/${String(i).padStart(2, '0')}.webp`); } catch {} } }; Promise.all([run(), run(), run(), run()]);
}

// ---------------------------------------------------------------- rooms: 360 photographs projected on the real geometry
const world = new THREE.Scene(), at = (s) => V(s.at[0], EYE, -s.at[1]), byId = Object.fromEntries(cfg.spots.map((s) => [s.id, s]));
const roomU = { a: { value: null }, b: { value: null }, pa: { value: V(0, 0, 0) }, pb: { value: V(0, 0, 0) }, k: { value: 0 }, texel: { value: new THREE.Vector2(1 / 5120, 1 / 2560) }, eyeAt: { value: V(0, 0, 0) } };
const proj = (bg) => new THREE.ShaderMaterial({ uniforms: roomU, side: THREE.DoubleSide, depthWrite: !bg, defines: bg ? { BG: 1 } : {}, vertexShader: `varying vec3 w; void main(){
    #ifdef BG
      w = position; vec4 p = projectionMatrix * vec4(mat3(viewMatrix) * position, 1.); gl_Position = p.xyww;
    #else
      vec4 q = modelMatrix * vec4(position, 1.); w = q.xyz; gl_Position = projectionMatrix * viewMatrix * q;
    #endif
  }`, fragmentShader: `uniform sampler2D a, b; uniform vec3 pa, pb, eyeAt; uniform float k; uniform vec2 texel; varying vec3 w;
  vec2 eq(vec3 d){ d = normalize(d); return vec2(.5 + atan(d.x, -d.z) * .15915494, .5 + asin(clamp(d.y, -1., 1.)) * .31830989); }
  vec3 px(sampler2D t, vec3 d){ vec2 u = eq(d); vec3 c = texture2D(t, u).rgb; vec3 n = texture2D(t, vec2(u.x, u.y + texel.y)).rgb + texture2D(t, vec2(u.x, u.y - texel.y)).rgb + texture2D(t, vec2(fract(u.x + texel.x), u.y)).rgb + texture2D(t, vec2(fract(u.x - texel.x), u.y)).rgb; return clamp(c + (c - n * .25) * .45, 0., 1.); }
  void main(){
    #ifdef BG
      vec3 da = w, db = w;
    #else
      vec3 da = w - pa, db = w - pb;
    #endif
    vec3 c = k <= 0. ? px(a, da) : k >= 1. ? px(b, db) : mix(px(a, da), px(b, db), k); gl_FragColor = vec4(c, 1.); }` });
const bg = new THREE.Mesh(new THREE.SphereGeometry(1, 32, 24), proj(true)); bg.frustumCulled = false; bg.renderOrder = -1; world.add(bg);
let shape = false; const shapeReady = () => shape || (shape = new Promise((ok) => { const l = new GLTFLoader(); l.setMeshoptDecoder(MeshoptDecoder); l.load('shape.glb', (g) => { const m = proj(false); g.scene.traverse((o) => { if (o.isMesh) { o.material = m; o.frustumCulled = false; } }); world.add(g.scene); ok(true); }, undefined, () => ok(false)); }));
const pano = (id) => picture(`img/room/${id}${small}.webp`);
const lookYaw = (s) => Math.atan2(-(s.look[0] - s.at[0]), s.look[1] - s.at[1]), lookPitch = (s) => Math.atan2(s.look[2] - EYE, Math.hypot(s.look[0] - s.at[0], s.look[1] - s.at[1]));
const baseFov = () => clamp(2 * Math.atan(Math.tan((cam.aspect < .9 ? 58 : 82) / 2 * rad) / cam.aspect) / rad, 36, 74);
function roomCam(p) { cam.position.copy(p); cam.rotation.set(S.pitch, S.yaw, 0, 'YXZ'); cam.fov = baseFov() / S.zoom; cam.updateProjectionMatrix(); if (S.side === 'A') { cam.projectionMatrix.elements[0] *= -1; cam.projectionMatrixInverse.copy(cam.projectionMatrix).invert(); } cam.updateMatrixWorld(); }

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
const swap = async (fn) => { body.classList.add('swap'); await new Promise((r) => setTimeout(r, calm ? 0 : 430)); await fn(); body.classList.remove('swap'); };

async function openPlan(f, side) { home(f, side); wait(true); const im = $('#planImg'); if (!im.src) im.src = 'img/plan.webp'; try { await im.decode(); } catch {} wait(false); setMode('plan'); S.zoom = 1; S.auto = false; hash(); pano('living').catch(() => {}); shapeReady(); }
async function enter(id) {
  if (S.fly || body.classList.contains('waiting')) return; wait(true); let t; try { [t] = await Promise.all([pano(id), shapeReady()]); } catch { wait(false); return; } wait(false);
  const s = byId[id]; S.spot = id; roomU.a.value = roomU.b.value = t; texel(t); roomU.pa.value.copy(at(s)); roomU.pb.value.copy(at(s)); roomU.k.value = 0; S.yaw = lookYaw(s); S.pitch = lookPitch(s); S.vy = S.vp = 0; S.zoom = calm ? 1 : .86; S.gz = 1; setMode('room'); title(); hash(); warm();
}
const texel = (t) => roomU.texel.value.set(1 / t.image.width, 1 / t.image.height), warm = () => { const n = byId[S.spot].next; setTimeout(() => n.forEach((i) => pano(i).catch(() => {})), 400); };
async function walk(id) {
  if (S.fly || id === S.spot || body.classList.contains('waiting')) return; wait(true); let t; try { t = await pano(id); } catch { wait(false); return; } wait(false);
  const a = byId[S.spot], b = byId[id], k = (s) => (s.of || s.id), pts = [at(a), ...(k(a) === k(b) ? [] : route(k(a), k(b)).map(([x, d]) => V(x, EYE, -d))), at(b)].filter((p, i, l) => i === 0 || i === l.length - 1 || p.distanceTo(l[0]) > .8 && p.distanceTo(l.at(-1)) > .8);
  const len = [0]; for (let i = 1; i < pts.length; i++) len.push(len[i - 1] + pts[i].distanceTo(pts[i - 1])); roomU.b.value = t; roomU.pb.value.copy(at(b)); S.auto = false; $('#auto').setAttribute('aria-pressed', false); $('#auto').textContent = 'Look around in 360°';
  const turn = (y) => { let d = y - S.yaw; d = Math.atan2(Math.sin(d), Math.cos(d)); return S.yaw + d; }, y0 = S.yaw, p0 = S.pitch, L = len.at(-1); body.classList.add('moving'); S.spot = id; title();
  S.fly = { t: 0, d: calm ? .01 : clamp(L / 3.2 + .9, 1.5, 4.6), step(e) { const m = e * L; let i = 0; while (i < pts.length - 2 && m > len[i + 1]) i++; const q = clamp((m - len[i]) / (len[i + 1] - len[i] || 1), 0, 1); const p = pts[i].clone().lerp(pts[i + 1], q); roomU.k.value = THREE.MathUtils.smoothstep(e, .22, .78); S.yaw = lerp(y0, turnTo, soft(e)); S.pitch = lerp(p0, lookPitch(b), soft(e)); return p; }, done() { roomU.a.value = t; roomU.pa.value.copy(at(b)); roomU.k.value = 0; texel(t); S.fly = null; S.vy = S.vp = 0; body.classList.remove('moving'); hash(); warm(); } };
  const turnTo = turn(lookYaw(b)); S.gz = 1;
}
function tower() { if (S.fly) return; swap(() => { S.zoom = 1; setMode('tower'); hash(); }); }
$('#up').onclick = () => home(S.floor + 1, S.side); $('#down').onclick = () => home(S.floor - 1, S.side); document.querySelectorAll('[data-side]').forEach((n) => (n.onclick = () => home(S.floor, n.dataset.side))); $('#toTower').onclick = tower; $('#toPlan').onclick = () => !S.fly && openPlan(S.floor, S.side); $('#logo').onclick = (e) => { e.preventDefault(); if (S.mode !== 'tower') tower(); };
$('#auto').onclick = () => { S.auto = !S.auto; $('#auto').setAttribute('aria-pressed', S.auto); $('#auto').textContent = S.auto ? 'Stop turning' : 'Look around in 360°'; };
const dlg = $('#book'), form = $('#book form'); document.querySelectorAll('[data-book]').forEach((n) => (n.onclick = () => { form.hidden = false; $('#sent').hidden = true; form.home.value = S.mode === 'tower' ? 'Not decided yet' : `Floor ${S.floor}, Home ${S.side}`; const d = new Date(Date.now() + 864e5); form.day.min = new Date(d - d.getTimezoneOffset() * 6e4).toISOString().slice(0, 10); dlg.showModal(); })); dlg.onclick = (e) => { if (e.target === dlg || e.target.closest('[data-close]')) dlg.close(); };
form.onsubmit = (e) => { e.preventDefault(); const v = Object.fromEntries(new FormData(form)), t = `Hello ${cfg.brand}, I would like to book a site visit.\nName: ${v.name}\nPhone: ${v.phone}\nHome: ${v.home}\nPreferred day: ${v.day}, ${v.slot}`; if (cfg.whatsapp) open(`https://wa.me/${cfg.whatsapp}?text=${encodeURIComponent(t)}`, '_blank', 'noopener'); $('#sent p').textContent = cfg.whatsapp ? 'WhatsApp is open with your request filled in. Press send there to finish.' : 'Booking is not connected yet, so nothing was sent.'; form.hidden = true; $('#sent').hidden = false; };

// ---------------------------------------------------------------- picking a floor on the photograph
const ray = new THREE.Raycaster(), box = new THREE.Box3(V(-18.4, cfg.baseHeight, -10.4), V(18.4, cfg.baseHeight + cfg.floors * cfg.floorHeight, 2.8)), poly = $('#mark polygon');
function hit(e) { orbitCam(); ray.setFromCamera(new THREE.Vector2(e.clientX / innerWidth * 2 - 1, 1 - e.clientY / innerHeight * 2), cam); const p = ray.ray.intersectBox(box, V(0, 0, 0)); return p ? [clamp(Math.floor((p.y - cfg.baseHeight) / cfg.floorHeight) + 1, 1, cfg.floors), p.x >= 0 ? 'B' : 'A'] : null; }
function setHover(h, e) { S.hover = h; $('#tip').hidden = !h; if (!h) return poly.setAttribute('points', ''); $('#tip').innerHTML = `<b>Floor ${h[0]}, Home ${h[1]}</b><span>${facts(...h)}</span>${e?.pointerType === 'touch' ? '<em>Tap again to go inside</em>' : ''}`; if (e) $('#tip').style.transform = `translate(${clamp(e.clientX + 18, 10, innerWidth - 240)}px, ${Math.max(e.clientY - 26, 70)}px)`; outline(); }
function outline() { if (!S.hover) return; orbitCam(); const [f, s] = S.hover, y = cfg.baseHeight + (f - 1) * cfg.floorHeight - .3, k = s === 'B' ? 1 : -1, pts = []; for (const x of [0, 18.4 * k]) for (const yy of [y, y + cfg.floorHeight]) for (const z of [2.8, -10.4]) { const p = V(x, yy, z).project(cam); pts.push([(p.x + 1) / 2 * innerWidth, (1 - p.y) / 2 * innerHeight]); } pts.sort((a, b) => a[0] - b[0] || a[1] - b[1]); const cr = (o, a, b) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]), half = (l) => { const h = []; for (const p of l) { while (h.length > 1 && cr(h.at(-2), h.at(-1), p) <= 0) h.pop(); h.push(p); } h.pop(); return h; }; poly.setAttribute('points', [...half(pts), ...half([...pts].reverse())].map((p) => p.map((v) => v.toFixed(1)).join()).join(' ')); }

const view = $('#view'), ptr = new Map(); let moved = 0, pinch = 0, last = 0;
view.addEventListener('pointerdown', (e) => { view.setPointerCapture(e.pointerId); ptr.set(e.pointerId, [e.clientX, e.clientY]); moved = 0; view.classList.add('drag'); });
view.addEventListener('pointermove', (e) => { last = performance.now(); const p = ptr.get(e.pointerId); if (!p) { if (S.mode === 'tower' && e.pointerType === 'mouse') setHover(hit(e), e); return; } const dx = e.clientX - p[0], dy = e.clientY - p[1]; p[0] = e.clientX; p[1] = e.clientY; moved += Math.abs(dx) + Math.abs(dy);
  if (ptr.size === 2) { const [a, b] = [...ptr.values()], d = Math.hypot(a[0] - b[0], a[1] - b[1]); if (pinch) zoom((pinch - d) * 3); pinch = d; return; }
  if (S.mode === 'tower') { if (moved > 6) setHover(null); S.go = clamp(S.go - dx * 34 / Math.max(innerWidth, 700), 0, O.frames - 1); } else if (S.mode === 'room' && !S.fly) { const k = cam.fov * rad / innerHeight * (S.side === 'A' ? -1 : 1); S.vy = dx * k; S.vp = dy * Math.abs(k); S.yaw += S.vy; S.pitch = clamp(S.pitch + S.vp, -1.2, 1.2); if (S.auto) $('#auto').click(); } });
const upp = (e) => { if (!ptr.delete(e.pointerId)) return; pinch = 0; view.classList.remove('drag'); if (S.mode === 'tower') { S.go = Math.round(S.go); if (moved < 6 && e.type === 'pointerup') { const h = hit(e); if (!h) setHover(null); else if (e.pointerType === 'touch' && String(S.hover) !== String(h)) setHover(h, e); else swapPlan(...h); } } }; view.addEventListener('pointerup', upp); view.addEventListener('pointercancel', upp); view.addEventListener('pointerleave', (e) => e.pointerType === 'mouse' && !ptr.size && S.mode === 'tower' && setHover(null));
const swapPlan = (f, s) => { S.gz = 1.9; setHover(null); setTimeout(() => { openPlan(f, s); S.gz = 1; }, calm ? 0 : 480); };
const zoom = (d) => { S.gz = clamp((S.gz ?? S.zoom) * Math.exp(-d * .0009), S.mode === 'tower' ? 1 : .85, S.mode === 'tower' ? 2 : 1.9); setHover(null); };
view.addEventListener('wheel', (e) => { e.preventDefault(); zoom(clamp(e.deltaY, -120, 120)); }, { passive: false });
addEventListener('keydown', (e) => { if (dlg.open || e.target.closest?.('input,select')) return; if (e.key === 'Escape') S.mode === 'room' ? openPlan(S.floor, S.side) : S.mode === 'plan' && tower(); const d = { ArrowLeft: 1, ArrowRight: -1 }[e.key]; if (d) S.mode === 'tower' ? (S.go = clamp(Math.round(S.go) - d, 0, O.frames - 1)) : S.mode === 'room' && !S.fly && (S.vy += d * .03 * (S.side === 'A' ? -1 : 1)); });

// ---------------------------------------------------------------- frame
function resize() { cam.aspect = innerWidth / innerHeight; gl.setPixelRatio(Math.min(devicePixelRatio, 2)); gl.setSize(innerWidth, innerHeight, false); setHover(null); } addEventListener('resize', resize);
const v2 = V(0, 0, 0);
function step(dt) {
  S.zoom = damp(S.zoom, S.gz ?? 1, 4, dt);
  if (S.mode === 'tower' || S.mode === 'load') { if (!calm && S.mode === 'tower' && !ptr.size && !S.hover && performance.now() - last > 5000) { S.go += (S.dir ||= 1) * dt * .9; if (S.go >= O.frames - 1 || S.go <= 0) { S.dir *= -1; S.go = clamp(S.go, 0, O.frames - 1); } } S.o = clamp(damp(S.o, S.go, 7, dt), 0, O.frames - 1); if (Math.abs(S.o - Math.round(S.o)) < .01 && !ptr.size) S.o = Math.round(S.o); if (near(0)) drawOrbit(); }
  else if (S.mode === 'room') {
    let p = at(byId[S.spot]); if (S.fly) { S.fly.t += dt / S.fly.d; const f = S.fly; p = f.step(soft(Math.min(f.t, 1))); if (f.t >= 1) f.done(); }
    else { if (S.auto) S.yaw -= dt * .16; else if (!ptr.size) { S.yaw += S.vy; S.pitch = clamp(S.pitch + S.vp, -1.2, 1.2); const f = Math.exp(-5 * dt); S.vy *= f; S.vp *= f; } }
    roomCam(p); gl.render(world, cam);
    const n = S.fly ? [] : byId[S.spot].next; for (const [b, s] of rings) { let on = n.includes(s.id); if (on) { v2.set(s.at[0], .02, -s.at[1]).project(cam); on = v2.z < 1 && Math.abs(v2.x) < .96 && Math.abs(v2.y) < .94 && !(v2.y < -1 + 520 / innerHeight && v2.x < -1 + 900 / innerWidth) && !(innerWidth > 820 && v2.x > 1 - 330 / innerWidth); if (on) b.style.transform = `translate(${((v2.x + 1) / 2 * innerWidth).toFixed(1)}px, ${((1 - v2.y) / 2 * innerHeight).toFixed(1)}px)`; } b.classList.toggle('on', on); }
  }
}
let t0 = 0; function loop(t) { requestAnimationFrame(loop); const d = Math.min((t - t0) / 1000, .05); t0 = t; if (!document.hidden) step(d); }
(async () => {
  resize(); const m = location.hash.match(/^#floor-(\d+)-([ab])(?:-(\w+))?/);
  await loadFrames(); $('#bar').style.transform = 'scaleX(1)'; setMode('tower');
  if (m) { await openPlan(+m[1], m[2].toUpperCase()); if (byId[m[3]]) await enter(m[3]); }
  body.classList.add('ready'); requestAnimationFrame(loop); window.tour = { S, step, walk, enter, openPlan, tower, cam };
})().catch((e) => { console.error(e); fail('The pictures could not load. Check the connection and reload the page.'); });
