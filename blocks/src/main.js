import * as THREE from 'three';
import cfg from '../config.js';
import { NX, NY, NZ, C, id, at, get, set, lightAll, lightNear, mesh, cast, inside } from './voxels.js';
import { B, DEF, HOTBAR, makeTexture, icon } from './blocks.js';
import { build, G, TZ, FH, TOP, KITES, floorY, hx, hz } from './build.js';
import { person, cow, rickshaw, kiteMesh, tint } from './actors.js';

const $ = (s) => document.querySelector(s), V = (x, y, z) => new THREE.Vector3(x, y, z), clamp = THREE.MathUtils.clamp, damp = THREE.MathUtils.damp, lerp = THREE.MathUtils.lerp;
const touch = matchMedia('(pointer: coarse)').matches, params = new URLSearchParams(location.search), test = params.has('test');
let renderer;
try { renderer = new THREE.WebGLRenderer({ canvas: $('#view'), antialias: true, powerPreference: 'high-performance' }); } catch { $('#err').hidden = false; $('#err').textContent = 'This browser has 3D graphics turned off. Turn on hardware acceleration or open the page in another browser.'; throw new Error('no webgl'); }
const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(60, 1, .08, 3000);
const U = { tex: { value: null }, sunL: { value: 1 }, sunC: { value: new THREE.Color() }, fogC: { value: new THREE.Color() }, fogD: { value: 1 / 420 }, t: { value: 0 }, top: { value: new THREE.Color() } };

// ---------------------------------------------------------------- materials
const vert = `attribute vec4 aTex; attribute vec4 aLight; varying vec3 uvl; varying vec4 li; varying float dist;
  void main(){ uvl = vec3(aTex.xy / 16., aTex.z); li = aLight; vec4 p = modelViewMatrix * vec4(position, 1.); dist = length(p.xyz); gl_Position = projectionMatrix * p; }`;
const frag = `precision highp sampler2DArray; uniform sampler2DArray tex; uniform float sunL, fogD, t, alphaCut; uniform vec3 sunC, fogC; varying vec3 uvl; varying vec4 li; varying float dist;
  void main(){ vec2 u = uvl.xy; float layer = floor(uvl.z + .5);
    #ifdef CLEAR
      if (layer == WATER_L || layer == POOL_L) u += vec2(floor(t * 3.) / 16., floor(t * 1.4) / 16.);
    #endif
    vec2 p = u * 16., fw = max(fwidth(uvl.xy * 16.), vec2(1e-4)), i = floor(p + .5); vec2 g = i + clamp((p - i) / fw, -.5, .5);      // crisp pixels with soft edges, no crawling
    vec4 c = textureGrad(tex, vec3(g / 16., layer), dFdx(uvl.xy), dFdy(uvl.xy));
    #ifndef CLEAR
      if (c.a < .5) discard;
    #endif
    float s = pow(li.x, 1.25) * sunL, k = pow(li.y, 1.35);
    vec3 L = sunC * s + vec3(1.22, .94, .66) * k * (1. - .55 * s) + .05; L *= li.w * li.z;
    vec3 o = c.rgb * L; o = mix(o, fogC, 1. - exp(-pow(dist * fogD, 2.)));
    gl_FragColor = vec4(o, c.a);
    #include <colorspace_fragment>
  }`;
const { L } = await import('./blocks.js');
const mk = (clear) => new THREE.ShaderMaterial({ uniforms: U, vertexShader: vert, fragmentShader: frag, transparent: clear, depthWrite: !clear, side: clear ? THREE.DoubleSide : THREE.FrontSide, defines: clear ? { CLEAR: 1, WATER_L: L.water.toFixed(1), POOL_L: L.pool.toFixed(1) } : {} });
const solidM = mk(false), clearM = mk(true);

// ---------------------------------------------------------------- sky, sun, clouds, sea, skyline
const skyM = new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, uniforms: { ...U, night: { value: 0 }, sun: { value: V(.5, .6, .6).normalize() } }, vertexShader: 'varying vec3 d; void main(){ d = position; vec4 p = projectionMatrix * vec4(mat3(viewMatrix) * position, 1.); gl_Position = p.xyww; }',
  fragmentShader: `varying vec3 d; uniform vec3 fogC, top, sun; uniform float night; float h(vec3 p){ return fract(sin(dot(p, vec3(12.9, 78.2, 37.7))) * 43758.5); }
  void main(){ vec3 v = normalize(d); vec3 c = mix(fogC, top, smoothstep(0., .55, floor(v.y * 26.) / 26.));
    vec3 a = normalize(cross(sun, vec3(0., 1., 0.))), b = cross(a, sun); float q = max(abs(dot(v, a)), abs(dot(v, b))); if (dot(v, sun) > 0.) { c = mix(c, mix(vec3(1., .93, .62), vec3(.93, .95, 1.), night), step(q, .055)); c += vec3(1., .75, .35) * .22 * (1. - night) * step(q, .085); }
    vec3 g = floor(v * 70.); c += vec3(.9) * night * step(.9965, h(g)) * step(.05, v.y); gl_FragColor = vec4(c, 1.);
    #include <colorspace_fragment>
  }` });
const sky = new THREE.Mesh(new THREE.BoxGeometry(10, 10, 10), skyM); sky.frustumCulled = false; sky.renderOrder = -5; scene.add(sky);
const flat = (c, k = 1) => new THREE.ShaderMaterial({ uniforms: { ...U, c: { value: new THREE.Color(c) }, win: { value: k } }, vertexShader: `varying float dist; varying vec3 n, w; void main(){ vec4 l = vec4(position, 1.); n = normal;
    #ifdef USE_INSTANCING
      l = instanceMatrix * l;
    #endif
    w = l.xyz; vec4 p = modelViewMatrix * l; dist = length(p.xyz); gl_Position = projectionMatrix * p; }`,
  fragmentShader: `uniform vec3 c, sunC, fogC; uniform float sunL, fogD, win; varying float dist; varying vec3 n, w; void main(){ float f = n.y > .5 ? 1. : abs(n.x) > .5 ? .74 : .86; vec3 o = c * (sunC * sunL * f + .05);
    if (win > 1.) { vec2 g = vec2(abs(n.x) > .5 ? w.z : w.x, w.y) / 5.; vec2 q = fract(g); float fr = smoothstep(.25, .7, max(fwidth(g.x), fwidth(g.y))); float r = fract(sin(dot(floor(g), vec2(12.9, 78.2))) * 43758.); if (n.y < .5 && q.x > .3 && q.x < .75 && q.y > .3 && q.y < .75) o = mix(o, mix(o * .72, vec3(1., .78, .42), step(.55, r) * (1. - sunL)), 1. - fr); if (n.y < .5) o *= 1. - .06 * fr; }
    o = mix(o, fogC, (1. - exp(-pow(dist * fogD * (win > 1. ? .55 : 1.), 2.))) ); gl_FragColor = vec4(o, 1.);
    #include <colorspace_fragment>
  }` });
const sea = new THREE.Mesh(new THREE.PlaneGeometry(6000, 6000).rotateX(-Math.PI / 2), flat('#2d9cc3')); sea.position.set(112, G - 2.2, 112); sea.position.y = 6.9; scene.add(sea);
const boxG = new THREE.BoxGeometry(1, 1, 1), M4 = new THREE.Matrix4(); const r01 = ((s) => () => ((s = Math.imul(s ^ (s >>> 15), 2246822519) + 0x9e3779b9 | 0) >>> 0) / 4294967296)(5);
const clouds = new THREE.InstancedMesh(boxG, new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: .82, depthWrite: false }), 90);
for (let i = 0, n = 0; n < 90; i++) { const x = (r01() - .5) * 900, z = (r01() - .5) * 900; for (let k = 0; k < 3 && n < 90; k++, n++) clouds.setMatrixAt(n, M4.makeScale(24 + r01() * 26, 5, 16 + r01() * 18).setPosition(x + (r01() - .5) * 30, 150 + k * 2, z + (r01() - .5) * 26)); } clouds.frustumCulled = false; scene.add(clouds);
const far = new THREE.InstancedMesh(boxG, flat('#c9b39a', 2), 240); for (let i = 0; i < 240; i++) { const s = i % 2 ? 1 : -1, x = 112 + (r01() - .5) * 1100, z = 112 + s * (330 + r01() * 160), h = 10 + r01() ** 3 * 90; far.setMatrixAt(i, M4.makeScale(12 + r01() * 14, h, 12 + r01() * 14).setPosition(x, 6 + h / 2, z)); } far.frustumCulled = false; scene.add(far);
const bank = new THREE.Group(); for (const s of [-1, 1]) { const b = new THREE.Mesh(boxG, flat('#74b058')); b.scale.set(1500, 8, 260); b.position.set(112, 6, 112 + s * 420); bank.add(b); } scene.add(bank);

// ---------------------------------------------------------------- world
const chunks = new Map(), world = new THREE.Group(), plan = new THREE.Group(); scene.add(world, plan); plan.visible = false;
function remesh(cx, cz) {
  const k = cx + cz * 64, old = chunks.get(k); if (old) for (const m of old) { world.remove(m); m.geometry.dispose(); }
  const x = cx * C, z = cz * C, ms = []; let top = 0; for (let y = NY - 1; y > 0 && !top; y--) for (let b = z; b < z + C && !top; b++) for (let a = x; a < x + C; a++) if (id[at(a, y, b)]) { top = y; break; }
  mesh(x, 4, z, x + C, top + 1, z + C).forEach((g, i) => { if (!g) return; const m = new THREE.Mesh(g, i ? clearM : solidM); m.renderOrder = i ? 2 : 0; m.matrixAutoUpdate = false; world.add(m); ms.push(m); }); chunks.set(k, ms);
}
const KEY = 'nc-blocks-edits-1'; let edits = {}; try { edits = JSON.parse(localStorage.getItem(KEY) || '{}'); } catch {}
function edit(x, y, z, b) {
  if (!inside(x, y, z) || x < 1 || z < 1 || x > NX - 2 || z > NZ - 2 || y < 5 || y > NY - 2) return; set(x, y, z, b); edits[`${x},${y},${z}`] = b; try { localStorage.setItem(KEY, JSON.stringify(edits)); } catch {}
  lightNear(x, y, z); const c0 = Math.max(0, (x - 15) >> 4), c1 = Math.min(NX / C - 1, (x + 15) >> 4), d0 = Math.max(0, (z - 15) >> 4), d1 = Math.min(NZ / C - 1, (z + 15) >> 4); const mx = x >> 4, mz = z >> 4;
  remesh(mx, mz); for (let a = c0; a <= c1; a++) for (let c = d0; c <= d1; c++) if (a !== mx || c !== mz) dirty.add(a + c * 64);
}
const dirty = new Set();

// ---------------------------------------------------------------- state
const S = { mode: 'load', floor: cfg.startFloor, side: 'B', hover: null, th: .7, ph: 1.28, r: 175, gth: .7, gph: 1.28, gr: 175, pth: 0, pz: 1, slot: 0, first: false, time: 0, tgt: 0, kites: new Set(), fly: null, sound: true };
const P = { p: V(112, G, 125), v: V(0, 0, 0), yaw: 0, pitch: -.1, ground: false, walk: 0, amt: 0, jump: false, face: 0, swing: 0, dist: 5.5 };
const hero = person(); scene.add(hero); hero.visible = false;
const folk = []; const addFolk = (m, x, z, sp) => { m.position.set(x, G, z); scene.add(m); folk.push({ m, x, z, a: r01() * 6, sp, t: 0, w: 0 }); };
[['#34539a', '#f5a623', null], ['#d8456b', '#ffe28a', null], ['#f5a623', '#d2643a', '#2f8f5b'], ['#f7f2e8', '#34539a', '#f5a623'], ['#2f8f5b', '#f5a623', null], ['#d2643a', '#f7f2e8', '#34539a']].forEach(([a, b, c], i) => addFolk(person({ top: a, trim: b, turban: c, moustache: !!c, legs: c ? '#f3e9d8' : a }), 100 + i * 5, 122 + (i % 3) * 14 + (i > 2 ? 24 : 0), 1.3)); addFolk(cow(), 70, 128, .7); addFolk(cow('#8a5a3a', '#f7f2e8'), 150, 82, .7); addFolk(cow('#e9ddc8', '#3a2a20'), 160, 130, .6);
const ricks = [0, 1, 2, 3].map((i) => { const m = rickshaw(); scene.add(m); return { m, x: 30 + i * 48, d: i % 2 ? 1 : -1 }; });
const golds = []; const frame = new THREE.LineSegments(new THREE.EdgesGeometry(boxG), new THREE.LineBasicMaterial({ color: '#17305e' })); frame.scale.setScalar(1.004); frame.visible = false; scene.add(frame);
const hov = new THREE.Mesh(new THREE.BoxGeometry(24.4, FH + .2, 19.4), new THREE.MeshBasicMaterial({ color: '#f5a623', transparent: true, opacity: .42, depthWrite: false })); hov.visible = false; scene.add(hov);

// ---------------------------------------------------------------- sound (made on the fly)
let ac; function blip(f, d = .08, type = 'square', v = .05, slide = .6) { if (!S.sound || test) return; try { ac ||= new AudioContext(); const o = ac.createOscillator(), g = ac.createGain(), t = ac.currentTime; o.type = type; o.frequency.setValueAtTime(f, t); o.frequency.exponentialRampToValueAtTime(f * slide, t + d); g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(.0001, t + d); o.connect(g).connect(ac.destination); o.start(); o.stop(t + d); } catch {} }

// ---------------------------------------------------------------- interface
const nf = new Intl.NumberFormat('en-IN'), sold = (f, s) => cfg.sold.some(([a, b]) => a === f && b === s), price = (f) => `₹${(cfg.home.priceFrom + (f - 1) * cfg.home.pricePerFloor).toFixed(2)} cr`, status = (f, s) => sold(f, s) ? 'Sold' : `Available from ${price(f)}`;
document.querySelectorAll('[data-brand]').forEach((n) => (n.textContent = cfg.brand));
const mode = (m) => { S.mode = m; document.body.dataset.mode = m; const w = m === 'walk'; hero.visible = w && !S.first; frame.visible = false; };
const toast = (t, ms = 2600) => { const n = $('#toast'); n.textContent = t; n.hidden = false; clearTimeout(toast.k); toast.k = setTimeout(() => (n.hidden = true), ms); };
const pinEls = []; for (const r of cfg.rooms) { const li = document.createElement('li'), b = document.createElement('button'); b.type = 'button'; b.innerHTML = '<span></span><small></small>'; b.children[0].textContent = r.name; b.children[1].textContent = `${r.area} sq ft`; b.onclick = () => walkIn(r.id); li.append(b); $('#rooms').append(li); const p = document.createElement('button'); p.type = 'button'; p.className = 'pin'; p.textContent = innerWidth < 820 ? r.short || r.name : r.name; p.onclick = () => walkIn(r.id); $('#pins').append(p); pinEls.push([p, r]); }
HOTBAR.forEach((n, i) => { const b = document.createElement('button'); b.type = 'button'; b.style.backgroundImage = `url(${icon(n)})`; b.setAttribute('aria-label', n); b.innerHTML = `<span>${i + 1}</span>`; b.onclick = () => slot(i); $('#bar').append(b); });
const slot = (i) => { S.slot = (i + HOTBAR.length) % HOTBAR.length; [...$('#bar').children].forEach((b, k) => b.setAttribute('aria-pressed', k === S.slot)); }; slot(0);
$('#help').textContent = 'W A S D to walk, Space to jump, Shift to run. Click breaks a block, right click places one. Scroll to zoom in or out, F to fly, 1 to 9 to choose a block.';
$('#garden').onclick = () => { spawn(112.5, G, 124.5, 0); toast('Find the 8 golden kites!'); }; $('#walk').onclick = () => walkIn('living'); $('#toPlan').onclick = () => openPlan(S.floor, S.side); $('#toTower').onclick = toTower; $('#logo').onclick = (e) => { e.preventDefault(); toTower(); };
$('#up').onclick = () => openPlan(S.floor + 1, S.side); $('#down').onclick = () => openPlan(S.floor - 1, S.side); document.querySelectorAll('[data-side]').forEach((n) => (n.onclick = () => openPlan(S.floor, n.dataset.side)));
$('#time').onclick = () => { S.tgt = (S.tgt + 1) % 3; $('#time').textContent = ['Evening', 'Night', 'Day'][S.tgt]; }; $('#sound').onclick = () => { S.sound = !S.sound; $('#sound').textContent = S.sound ? 'Sound on' : 'Sound off'; $('#sound').setAttribute('aria-pressed', S.sound); };
const cam = $('#cam'); cam.onclick = () => { S.first = !S.first; cam.textContent = S.first ? 'Third person' : 'First person'; hero.visible = !S.first && S.mode === 'walk'; };
const dlg = $('#book'), form = $('#book form'); document.querySelectorAll('[data-book]').forEach((n) => (n.onclick = () => { form.hidden = false; $('#sent').hidden = true; form.home.value = `Floor ${S.floor}, Home ${S.side}`; const d = new Date(Date.now() + 864e5); form.day.min = new Date(d - d.getTimezoneOffset() * 6e4).toISOString().slice(0, 10); dlg.showModal(); })); dlg.onclick = (e) => { if (e.target === dlg || e.target.closest('[data-close]')) dlg.close(); };
form.onsubmit = (e) => { e.preventDefault(); const v = Object.fromEntries(new FormData(form)), t = `Hello ${cfg.brand}, I would like to book a site visit.\nName: ${v.name}\nPhone: ${v.phone}\nHome: ${v.home}\nPreferred day: ${v.day}`; if (cfg.whatsapp) open(`https://wa.me/${cfg.whatsapp}?text=${encodeURIComponent(t)}`, '_blank', 'noopener'); $('#sent p').textContent = cfg.whatsapp ? 'WhatsApp is open with your request filled in. Press send there to finish.' : 'Booking is not connected yet, so nothing was sent.'; form.hidden = true; $('#sent').hidden = false; };

// ---------------------------------------------------------------- moving between views
function openPlan(f, side) {
  f = clamp(f, 1, cfg.floors); if (document.pointerLockElement) document.exitPointerLock(); S.floor = f; S.side = side; setHover(null);
  plan.clear(); const y = floorY(f), a = Math.min(hx(side, -1), hx(side, 22)), b = Math.max(hx(side, -1), hx(side, 22)); mesh(a, y, hz(14), b + 1, y + 5, hz(-4) + 1, y + 4).forEach((g, i) => g && plan.add(new THREE.Mesh(g, i ? clearM : solidM)));
  $('#floor').textContent = `Floor ${f}`; document.querySelectorAll('[data-side]').forEach((n) => n.setAttribute('aria-pressed', n.dataset.side === side)); $('#facts').textContent = `2 bedrooms and 2 baths in ${nf.format(cfg.home.carpet)} sq ft, with a ${cfg.home.balcony} sq ft balcony and a swing.`; $('#price').textContent = status(f, side); $('#up').disabled = f === cfg.floors; $('#down').disabled = f === 1;
  if (S.mode === 'tower') { const h = V(hx(side, 11), y + 3, hz(-4)); S.fly = { t: 0, d: 1.7, a: camera.position.clone(), b: h.clone().add(V(0, 5, 16)), la: V(112, 50, 108), lb: h, done: () => { showPlan(); } }; mode('fly'); } else showPlan();
}
function showPlan() { S.pth = 0; S.pz = 1; mode('plan'); view(true); }
function view(p) { plan.visible = p; for (const o of [world, sea, far, bank, clouds]) o.visible = !p; for (const f of folk) f.m.visible = !p; for (const r of ricks) r.m.visible = !p; for (const g of golds) g.m.visible = !p && !S.kites.has(g.i); }
function toTower() { if (S.mode === 'load' || S.mode === 'fly') return; if (document.pointerLockElement) document.exitPointerLock(); view(false); mode('tower'); }
function spawn(x, y, z, yaw, pitch = -.12) { view(false); P.p.set(x, y, z); P.v.set(0, 0, 0); P.yaw = P.face = yaw; P.pitch = pitch; P.fly = false; mode('walk'); kiteText(); }
function walkIn(rid) { const r = cfg.rooms.find((q) => q.id === rid), s = r.stand, f = r.face, y = floorY(S.floor), x = hx(S.side, s[0]) + .5, z = hz(s[2]) + .5, X = hx(S.side, f[0]) + .5, Z = hz(f[2]) + .5; spawn(x, y + s[1], z, Math.atan2(-(X - x), -(Z - z)), -.14); toast(`${r.name}, floor ${S.floor}`, 1800); }
const kiteText = () => { $('#kites').textContent = `Golden kites ${S.kites.size} of ${KITES.length}`; };
function setHover(f, s) { hov.visible = !!f; S.hover = f ? [f, s] : null; $('#tip').hidden = !f; if (f) { hov.position.set(s === 'B' ? 124 : 101, floorY(f) + FH / 2, 107.5); $('#tip').innerHTML = `<b>Floor ${f}, Home ${s}</b>${status(f, s)}${touch ? '<br>Tap again to look inside' : ''}`; } }

// ---------------------------------------------------------------- input
const keys = {}, el = $('#view'), ptr = new Map(); let moved = 0, pinch = 0; const ray = new THREE.Raycaster();
const pickBox = new THREE.Box3(V(89, 22, 98), V(136, TOP, 117));
function hit(e) { ray.setFromCamera(new THREE.Vector2(e.clientX / innerWidth * 2 - 1, 1 - e.clientY / innerHeight * 2), camera); const q = ray.ray.intersectBox(pickBox, V(0, 0, 0)); return q ? [clamp(Math.floor((q.y - 22) / FH) + 1, 1, cfg.floors), q.x >= 112.5 ? 'B' : 'A'] : null; }
const tipAt = (e) => { $('#tip').style.transform = `translate(${Math.min(e.clientX + 18, innerWidth - 240)}px, ${Math.max(e.clientY - 20, 70)}px)`; };
el.addEventListener('contextmenu', (e) => e.preventDefault());
el.addEventListener('pointerdown', (e) => {
  if (S.mode === 'walk' && !touch && e.pointerType === 'mouse') { if (document.pointerLockElement === el) { act(e.button === 2 ? 'place' : 'break'); return; } const q = el.requestPointerLock?.(); q?.catch?.(() => {}); }
  el.setPointerCapture(e.pointerId); ptr.set(e.pointerId, [e.clientX, e.clientY, e.button]); moved = 0;
});
addEventListener('pointermove', (e) => {
  if (document.pointerLockElement === el) { look(e.movementX, e.movementY, .0024); return; }
  const p = ptr.get(e.pointerId); if (!p) { if (S.mode === 'tower' && e.target === el && e.pointerType === 'mouse') { const h = hit(e); setHover(...(h || [null])); if (h) tipAt(e); } return; }
  const dx = e.clientX - p[0], dy = e.clientY - p[1]; p[0] = e.clientX; p[1] = e.clientY; moved += Math.abs(dx) + Math.abs(dy);
  if (ptr.size === 2 && S.mode !== 'walk') { const [a, b] = [...ptr.values()], d = Math.hypot(a[0] - b[0], a[1] - b[1]); if (pinch) zoom((pinch - d) * 3); pinch = d; return; }
  if (S.mode === 'tower') { if (moved > 6) setHover(null); S.gth -= dx * .006; S.gph = clamp(S.gph - dy * .004, .35, 1.5); } else if (S.mode === 'plan') S.pth = clamp(S.pth - dx * .004, -.8, .8); else if (S.mode === 'walk') look(dx, dy, .0055);
});
const up = (e) => { const p = ptr.get(e.pointerId); if (!ptr.delete(e.pointerId)) return; pinch = 0; if (e.type !== 'pointerup' || moved > 6) return; if (S.mode === 'tower') { const h = hit(e); if (!h) return setHover(null); if (e.pointerType === 'touch' && String(S.hover) !== String(h)) { setHover(...h); tipAt(e); } else openPlan(...h); } else if (S.mode === 'walk' && !touch && document.pointerLockElement !== el && P.click) act(p[2] === 2 ? 'place' : 'break'); P.click = true; };
el.addEventListener('pointerup', up); el.addEventListener('pointercancel', up);
const look = (dx, dy, k) => { P.yaw -= dx * k; P.pitch = clamp(P.pitch - dy * k, -1.5, 1.5); };
const zoom = (d) => { if (S.mode === 'tower') S.gr = clamp(S.gr * Math.exp(d * .0009), 60, 290); else if (S.mode === 'plan') S.pz = clamp(S.pz * Math.exp(d * .0009), .55, 1.3); else { P.dist = clamp((S.first ? .6 : P.dist) * Math.exp(d * .0022), .6, 11); const f = P.dist < 1.3; if (f && d > 0) P.dist = 2.2; if ((P.dist < 1.3) !== S.first) cam.click(); } };
el.addEventListener('wheel', (e) => { e.preventDefault(); zoom(clamp(e.deltaY, -120, 120)); }, { passive: false });
addEventListener('keydown', (e) => { if (dlg.open || e.target.closest?.('input')) return; keys[e.code] = true; if (S.mode === 'walk') { if (['Space', 'ArrowUp', 'ArrowDown'].includes(e.code)) e.preventDefault(); if (e.repeat) return; if (e.code === 'KeyV') cam.click(); if (e.code === 'KeyF') { P.fly = !P.fly; toast(P.fly ? 'Flying: Space up, Shift down' : 'Walking', 1500); } if (/^Digit[1-9]$/.test(e.code)) slot(+e.code[5] - 1); if (e.code === 'KeyP') openPlan(S.floor, S.side); if (e.code === 'KeyQ') act('break'); if (e.code === 'KeyE') act('place'); } else if (e.code === 'Escape' && S.mode === 'plan') toTower(); });
addEventListener('keyup', (e) => (keys[e.code] = false)); addEventListener('blur', () => { for (const k in keys) keys[k] = false; });
const stick = $('#stick'), knob = stick.firstElementChild; let sx = 0, sy = 0; const sm = (e) => { const r = stick.getBoundingClientRect(); let x = (e.clientX - r.left) / r.width * 2 - 1, y = (e.clientY - r.top) / r.height * 2 - 1; const l = Math.hypot(x, y); if (l > 1) { x /= l; y /= l; } sx = x; sy = y; knob.style.transform = `translate(${x * 37}px, ${y * 37}px)`; }; stick.onpointerdown = (e) => { stick.setPointerCapture(e.pointerId); sm(e); }; stick.onpointermove = (e) => stick.hasPointerCapture(e.pointerId) && sm(e); stick.onpointerup = stick.onpointercancel = () => { sx = sy = 0; knob.style.transform = ''; };
$('#tJump').onpointerdown = () => (keys.Space = true); $('#tJump').onpointerup = $('#tJump').onpointercancel = $('#tJump').onpointerleave = () => (keys.Space = false); $('#tBreak').onclick = () => act('break'); $('#tPlace').onclick = () => act('place');

// ---------------------------------------------------------------- player
const HW = .28, TALL = 1.76;
const blockTop = (b) => { const d = DEF[b]; return !d || !d.solid ? 0 : d.shape === 1 ? .5 : d.tall || 1; };
function hits(x, y, z) { for (let j = Math.floor(y) - 1; j <= Math.floor(y + TALL); j++) for (let k = Math.floor(z - HW); k <= Math.floor(z + HW); k++) for (let i = Math.floor(x - HW); i <= Math.floor(x + HW); i++) { const t = blockTop(get(i, j, k)); if (t && j + t > y + 1e-4 && j < y + TALL) return true; } return i0(x, z); }
const i0 = (x, z) => x < 2 || z < 2 || x > NX - 2 || z > NZ - 2;
function eye() { return V(P.p.x, P.p.y + 1.58, P.p.z); }
const dir = () => V(-Math.sin(P.yaw) * Math.cos(P.pitch), Math.sin(P.pitch), -Math.cos(P.yaw) * Math.cos(P.pitch));
function target() { const d = dir(), o = S.first ? eye() : camera.position.clone(); const h = cast(o, d, S.first ? 6 : 6 + P.cd); if (!h) return null; return V(h.x + .5, h.y + .5, h.z + .5).distanceTo(eye()) < 7 ? h : null; }
function act(k) {
  P.swing = .25; const h = target(); if (!h) return; if (k === 'break') { if (h.y < 6) return; blip(180, .1, 'triangle', .09, .4); let y = h.y; edit(h.x, y, h.z, 0); while (DEF[get(h.x, ++y, h.z)]?.shape === 2) edit(h.x, y, h.z, 0); }
  else { let [x, y, z] = [h.x + h.n[0], h.y + h.n[1], h.z + h.n[2]]; if ([2, 3].includes(DEF[h.b].shape)) [x, y, z] = [h.x, h.y, h.z]; const c = get(x, y, z); if (c && !DEF[c].liquid && ![2, 3].includes(DEF[c].shape)) return; if (x + 1 > P.p.x - HW && x < P.p.x + HW && z + 1 > P.p.z - HW && z < P.p.z + HW && y + 1 > P.p.y && y < P.p.y + TALL) return; edit(x, y, z, B[HOTBAR[S.slot]]); blip(320, .07, 'square', .05, 1.3); }
}
function move(dt) {
  let f = (keys.KeyW || keys.ArrowUp ? 1 : 0) - (keys.KeyS || keys.ArrowDown ? 1 : 0) - sy, r = (keys.KeyD || keys.ArrowRight ? 1 : 0) - (keys.KeyA || keys.ArrowLeft ? 1 : 0) + sx; const l = Math.hypot(f, r); if (l > 1) { f /= l; r /= l; }
  const wet = DEF[get(Math.floor(P.p.x), Math.floor(P.p.y + .5), Math.floor(P.p.z))]?.liquid, run = keys.ShiftLeft || keys.ShiftRight, sp = P.fly ? 13 : (run ? 7.4 : 4.7) * (wet ? .55 : 1), s = Math.sin(P.yaw), c = Math.cos(P.yaw), k = P.ground || P.fly ? 14 : 5;
  P.v.x = damp(P.v.x, (-s * f + c * r) * sp, k, dt); P.v.z = damp(P.v.z, (-c * f - s * r) * sp, k, dt);
  if (P.fly) P.v.y = damp(P.v.y, ((keys.Space ? 1 : 0) - (run ? 1 : 0)) * 9, 10, dt); else if (wet) { P.v.y = damp(P.v.y, keys.Space ? 4.2 : -1.6, 5, dt); } else { P.v.y = Math.max(P.v.y - 26 * dt, -34); if (keys.Space && P.ground) { P.v.y = 8.6; P.ground = false; blip(260, .09, 'sine', .05, 1.6); } }
  const n = Math.max(1, Math.ceil(P.v.length() * dt / .3)), h = dt / n; let ground = false;
  for (let i = 0; i < n; i++) {
    for (const a of ['x', 'z']) { const o = P.p[a]; P.p[a] += P.v[a] * h; if (hits(P.p.x, P.p.y, P.p.z)) { let ok = false; if ((P.ground || wet) && !P.fly) for (const st of [.55, 1.02]) if (!hits(P.p.x, P.p.y + st, P.p.z)) { P.p.y += st; P.lift = (P.lift || 0) - st; ok = true; break; } if (!ok) { P.p[a] = o; P.v[a] = 0; } } }
    const o = P.p.y; P.p.y += P.v.y * h; if (hits(P.p.x, P.p.y, P.p.z)) { if (P.v.y < 0) { let g = o; for (let q = 0; q < 12; q++) { const m = o + (P.p.y - o) * (1 - q / 11); if (!hits(P.p.x, m, P.p.z)) { g = m; break; } } P.p.y = g; ground = true; } else P.p.y = o; P.v.y = 0; }
  }
  P.ground = ground || (P.v.y <= 0 && hits(P.p.x, P.p.y - .06, P.p.z)); P.lift = damp(P.lift || 0, 0, 14, dt); if (P.p.y < 4) spawn(112.5, G, 124.5, 0);
  const v = Math.hypot(P.v.x, P.v.z); P.walk += v * dt * 2.4; P.amt = damp(P.amt, Math.min(v / 5, 1) * .9, 10, dt); if (P.ground && v > 1 && Math.floor(P.walk / Math.PI) !== P.st) { P.st = Math.floor(P.walk / Math.PI); blip(95 + r01() * 25, .04, 'triangle', .03); }
  if (v > .4) { let d = Math.atan2(-P.v.x, -P.v.z) - P.face; d = Math.atan2(Math.sin(d), Math.cos(d)); P.face += d * Math.min(1, dt * 12); } else if (S.first || P.swing > 0) P.face = P.yaw; P.swing = Math.max(0, P.swing - dt); hero.userData.parts.swing = P.swing; hero.userData.walk(P.walk, P.amt);
  hero.position.copy(P.p); hero.position.y += P.lift; hero.rotation.y = P.face; hero.userData.parts.head.rotation.x = clamp(P.pitch * .5, -.5, .5); tint(hero, lightAt(P.p.x, P.p.y + 1, P.p.z));
  for (const g of golds) if (!S.kites.has(g.i) && g.m.position.distanceTo(V(P.p.x, P.p.y + .9, P.p.z)) < 1.35) { S.kites.add(g.i); g.m.visible = false; kiteText(); [660, 880, 1180].forEach((q, i) => setTimeout(() => blip(q, .16, 'square', .05, 1.02), i * 90)); toast(S.kites.size === KITES.length ? 'All 8 golden kites found! You know this home by heart.' : `Golden kite ${S.kites.size} of ${KITES.length}`); }
}
import { lightValue } from './voxels.js';
const tmpC = new THREE.Color(); function lightAt(x, y, z) { const [a, b] = lightValue(Math.floor(x), Math.floor(y), Math.floor(z)), s = (a / 15) ** 1.25 * U.sunL.value, k = (b / 15) ** 1.35 * (1 - .55 * s); return tmpC.setRGB(U.sunC.value.r * s + 1.22 * k + .08, U.sunC.value.g * s + .94 * k + .08, U.sunC.value.b * s + .66 * k + .08); }
function follow(dt) {
  const e = eye(); e.y += P.lift || 0; const d = dir(); eul.set(P.pitch, P.yaw, 0); camera.quaternion.setFromEuler(eul); camera.fov = damp(camera.fov, S.first ? 72 : 64, 8, dt); camera.near = .06;
  if (S.first) { camera.position.copy(e); P.cd = 0; } else { const side = V(Math.cos(P.yaw), 0, -Math.sin(P.yaw)).multiplyScalar(.45), o = e.clone().add(V(0, .15, 0)); const h1 = cast(o, side.clone().normalize(), .7); if (!h1) o.add(side); const back = d.clone().negate(), h = cast(o, back, P.dist + .3), m = h ? Math.max(.4, h.t - .28) : P.dist; P.cd = m < (P.cd ?? 9) ? m : damp(P.cd, m, 6, dt); camera.position.copy(o).addScaledVector(back, P.cd); hero.visible = P.cd > 1.7; }
  const t = target(); frame.visible = !!t; if (t) { const h = DEF[t.b].shape === 1 ? .5 : 1; frame.scale.set(1.004, h * 1.004, 1.004); frame.position.set(t.x + .5, t.y + h / 2, t.z + .5); }
  const y = P.p.y, inT = P.p.x > 88 && P.p.x < 136 && P.p.z > 97 && P.p.z < 117.5 && y >= 22.5 && y < TOP + .5; if (inT) { S.floor = clamp(Math.floor((y - 22) / FH) + 1, 1, cfg.floors); S.side = P.p.x >= 112.5 ? 'B' : 'A'; } $('#place').textContent = inT ? `Floor ${S.floor}, Home ${S.side}` : y >= TOP ? 'Sky garden' : P.p.z < 78 ? 'Village road' : Math.abs(P.p.x - 112) < 15 && P.p.z > 128 && P.p.z < 158 ? 'Stepwell' : y < 21 && P.p.x > 90 && P.p.x < 135 && P.p.z > 98 && P.p.z < 112 ? 'Lobby' : 'Riverside garden';
}
const eul = new THREE.Euler(0, 0, 0, 'YXZ');

// ---------------------------------------------------------------- frame
const DAY = [{ l: 1, s: '#fff6e0', f: '#bfe6f7', t: '#3f9ee0', n: 0 }, { l: .74, s: '#ffc9a0', f: '#f6c3b4', t: '#5a74c8', n: 0 }, { l: .16, s: '#8fa8ff', f: '#1c2a5e', t: '#0a1238', n: 1 }].map((o) => ({ ...o, s: new THREE.Color(o.s), f: new THREE.Color(o.f), t: new THREE.Color(o.t) }));
const SUN = [V(.45, .62, .64), V(.75, .16, .64), V(-.4, .55, .72)].map((v) => v.normalize()); const now = { l: 1, n: 0 }; U.sunC.value.copy(DAY[0].s); U.fogC.value.copy(DAY[0].f); U.top.value.copy(DAY[0].t); skyM.uniforms.sun.value = SUN[0].clone();
function step(dt) {
  U.t.value += dt; const D = DAY[S.tgt], k = 1 - Math.exp(-dt * 1.6); now.l += (D.l - now.l) * k; now.n += (D.n - now.n) * k; U.sunL.value = now.l; skyM.uniforms.night.value = now.n; U.sunC.value.lerp(D.s, k); U.fogC.value.lerp(D.f, k); U.top.value.lerp(D.t, k); skyM.uniforms.sun.value.lerp(SUN[S.tgt], k).normalize(); clouds.material.color.copy(U.fogC.value).lerp(new THREE.Color('#fff'), .7 * now.l); clouds.position.x = (U.t.value * 1.4) % 300 - 150;
  U.fogD.value = S.mode === 'walk' ? 1 / 230 : 1 / 620;
  if (dirty.size) { const k = dirty.values().next().value; dirty.delete(k); remesh(k & 63, k >> 6); }
  if (S.mode !== 'plan') {
    for (const f of folk) { f.t -= dt; if (f.t < 0) { f.t = 2 + r01() * 4; f.go = r01() > .3; f.a += (r01() - .5) * 2.6; } if (f.go) { const x = f.m.position.x - Math.sin(f.a) * f.sp * dt, z = f.m.position.z - Math.cos(f.a) * f.sp * dt; if (!get(Math.floor(x), G, Math.floor(z)) || DEF[get(Math.floor(x), G, Math.floor(z))].shape === 2) { if (DEF[get(Math.floor(x), G - 1, Math.floor(z))]?.solid && Math.hypot(x - f.x, z - f.z) < 16) { f.m.position.x = x; f.m.position.z = z; } else f.a += 2; } else f.a += 2; f.w += dt * f.sp * 4; } f.m.rotation.y = f.a; f.m.userData.walk(f.w, f.go ? .7 : 0); tint(f.m, lightAt(f.m.position.x, G + 1, f.m.position.z)); }
    for (const r of ricks) { r.x += r.d * dt * 6; if (r.x > NX - 14) r.x = 14; if (r.x < 14) r.x = NX - 14; r.m.position.set(r.x, G, r.d > 0 ? 71 : 67.6); r.m.rotation.y = -r.d * Math.PI / 2; for (const w of r.m.userData.wheels) w.rotation.x += dt * 9; tint(r.m, lightAt(r.x, G + 1, 69)); }
    for (const g of golds) { g.m.rotation.y += dt * 1.8; g.m.position.y = g.y + Math.sin(U.t.value * 2 + g.i) * .12; }
  }
  if (S.mode === 'tower') { if (!ptr.size && !S.hover) S.gth += dt * .05; S.th = damp(S.th, S.gth, 5, dt); S.ph = damp(S.ph, S.gph, 5, dt); S.r = damp(S.r, S.gr * (camera.aspect < 1 ? 1.35 : 1), 4, dt); const t = V(112, 50, 112); camera.near = 4; camera.position.set(Math.sin(S.th) * Math.sin(S.ph), Math.cos(S.ph), Math.cos(S.th) * Math.sin(S.ph)).multiplyScalar(S.r).add(t); camera.fov = 45; camera.lookAt(t); shift(0); }
  else if (S.mode === 'fly') { const f = S.fly; f.t += dt / f.d; const e = 1 - (1 - Math.min(f.t, 1)) ** 3; camera.position.lerpVectors(f.a, f.b, e); camera.lookAt(f.la.clone().lerp(f.lb, Math.min(1, e * 1.4))); if (f.t >= 1) f.done(); }
  else if (S.mode === 'plan') { camera.near = 1; const y = floorY(S.floor), t = V(hx(S.side, 10.5) + .5, y, hz(4.2)), pw = innerWidth > 820 ? 366 : 0, a = camera.aspect * (1 - pw / innerWidth); camera.fov = 38; const d = Math.max(27 / (2 * .344 * a), pw ? 22 / (2 * .344) : 46) * S.pz * (pw ? 1 : 1.02); if (!pw) t.z += d * .18; camera.position.set(t.x + Math.sin(S.pth) * d * .56, y + d * .83, t.z + Math.cos(S.pth) * d * .56); camera.lookAt(t); shift(pw / 2); camera.updateMatrixWorld(); camera.updateProjectionMatrix(); for (const [p, r] of pinEls) { const q = V(hx(S.side, r.pin[0]) + .5, y + r.pin[1], hz(r.pin[2]) + .5).project(camera); p.style.transform = `translate(${((q.x + 1) / 2 * innerWidth).toFixed(1)}px, ${((1 - q.y) / 2 * innerHeight).toFixed(1)}px) translate(-50%, -50%)`; } }
  else if (S.mode === 'walk') { shift(0); move(dt); follow(dt); }
  camera.updateProjectionMatrix(); renderer.render(scene, camera);
}
function shift(x) { if (x) camera.setViewOffset(innerWidth, innerHeight, x, 0, innerWidth, innerHeight); else if (camera.view?.enabled) camera.clearViewOffset(); }
let dpr = test ? 1 : Math.min(devicePixelRatio, touch ? 1.5 : 2); function resize() { camera.aspect = innerWidth / innerHeight; renderer.setPixelRatio(dpr); renderer.setSize(innerWidth, innerHeight, false); } addEventListener('resize', resize);
let t0 = 0, slow = .016, fr = 0; function loop(t) { requestAnimationFrame(loop); const raw = (t - t0) / 1000; t0 = t; if (document.hidden || raw > 1) return; if (!test && ++fr > 60) { slow = lerp(slow, raw, .04); if (slow > .03 && dpr > .75) { dpr *= .82; resize(); slow = .016; fr = 0; } } step(Math.min(raw, .05)); }

// ---------------------------------------------------------------- load
const wait = () => new Promise((r) => setTimeout(r, 0)), prog = (k) => { $('#prog').style.transform = `scaleX(${k})`; };
(async () => {
  resize(); prog(.1); await wait(); U.tex.value = makeTexture(); build(); prog(.3); await wait();
  for (const k in edits) { const [x, y, z] = k.split(',').map(Number); if (inside(x, y, z) && edits[k] < DEF.length) set(x, y, z, edits[k]); }
  lightAll(); prog(.45); await wait(); const n = NX / C, m = NZ / C; for (let i = 0; i < n * m; i++) { remesh(i % n, (i / n) | 0); if (i % 8 === 7) { prog(.45 + .55 * i / (n * m)); await wait(); } }
  KITES.forEach(([x, y, z], i) => { const k = kiteMesh(); k.position.set(x, y, z); scene.add(k); golds.push({ m: k, i, y }); }); mode('tower'); document.body.classList.add('ready'); requestAnimationFrame(loop);
  window.game = { S, P, step, act, openPlan, walkIn, spawn, toTower, keys, renderer, get, camera, KITES, G };
})().catch((e) => { console.error(e); $('#err').hidden = false; $('#err').textContent = 'The world could not load. Reload the page to try again.'; });
