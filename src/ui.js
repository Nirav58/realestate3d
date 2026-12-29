const $ = (s, r = document) => r.querySelector(s);
const el = (h) => { const t = document.createElement('template'); t.innerHTML = h.trim(); return t.content.firstElementChild; };
const nf = new Intl.NumberFormat('en-IN');

let C;
export function facts(f, side) {
  const sold = C.sold.some(([a, b]) => a === f && b === side);
  const price = C.home.priceFrom + (f - 1) * C.home.pricePerFloor;
  return { sold, price: `₹${price.toFixed(2)} cr`, up: Math.round(C.baseHeight + (f - 1) * C.floorHeight) };
}

export function makeUI(cfg, on) {
  C = cfg; const b = document.body, mob = () => innerWidth <= 820;
  document.querySelectorAll('[data-brand]').forEach((n) => (n.textContent = cfg.brand)); $('[data-tagline]').textContent = cfg.tagline;
  $('#disclaimer').textContent = cfg.disclaimer;
  const tip = $('#tip'), panel = $('#panel'), pins = $('#pins'), rail = $('#rail'), dlg = $('#book'), ruler = $('#ruler');
  let cur = { floor: cfg.startFloor, side: 'B', room: null }, pinPos = [];

  // floor ruler
  for (let f = cfg.floors; f >= 1; f--) {
    const t = el(`<button type="button" aria-label="Floor ${f}"><i></i>${f % 5 === 0 || f === 1 || f === cfg.floors ? `<span>${f}</span>` : ''}</button>`);
    t.onpointerenter = () => { on.hover(f, cur.side); const r = t.getBoundingClientRect(); if (!mob()) tipAt(r.left - 250, r.top - 34); };
    t.onpointerleave = () => on.hover(null); t.onfocus = t.onpointerenter; t.onblur = t.onpointerleave; t.onclick = () => on.pick(f, cur.side); t.dataset.f = f; ruler.append(t);
  }
  // rooms
  for (const r of cfg.rooms) {
    const row = el(`<li><button type="button"><img src="assets/thumbs/${r.id}.webp" alt="" width="64" height="40" loading="lazy"><span>${r.name}</span><small>${nf.format(r.area)} sq ft</small></button></li>`);
    row.firstChild.onclick = () => on.room(r.id); $('#rooms').append(row);
    const pin = el(`<button type="button" class="pin" aria-label="${r.name}">${mob() ? r.short || r.name : r.name}</button>`); pin.onclick = () => on.room(r.id); pins.append(pin); pinPos.push([pin, r.pin]);
    const th = el(`<button type="button" data-id="${r.id}"><img src="assets/thumbs/${r.id}.webp" alt="" width="128" height="80" loading="lazy"><span>${r.name}</span></button>`); th.onclick = () => on.room(r.id); rail.append(th);
  }
  $('#top').onclick = on.topView; $('#toTower').onclick = on.tower; $('#toMap').onclick = on.map; $('#auto').onclick = on.auto;
  $('#up').onclick = () => on.floor(cur.floor + 1); $('#down').onclick = () => on.floor(cur.floor - 1);
  panel.querySelectorAll('[data-side]').forEach((n) => (n.onclick = () => on.side(n.dataset.side)));
  $('#logo').onclick = (e) => { e.preventDefault(); if (b.dataset.mode === 'room' || b.dataset.mode === 'map') on.tower(); };

  // booking
  const form = $('#book form'), note = $('#sent');
  document.querySelectorAll('[data-book]').forEach((n) => (n.onclick = () => {
    const inHome = b.dataset.mode !== 'tower'; form.hidden = false; note.hidden = true;
    form.home.value = inHome ? `Floor ${cur.floor}, Home ${cur.side}` : 'Not decided yet'; const d = new Date(Date.now() + 864e5); form.day.min = new Date(d - d.getTimezoneOffset() * 6e4).toISOString().slice(0, 10); dlg.showModal();
  }));
  dlg.addEventListener('click', (e) => { if (e.target === dlg || e.target.closest('[data-close]')) dlg.close(); });
  form.onsubmit = async (e) => {
    e.preventDefault(); const v = Object.fromEntries(new FormData(form));
    const day = new Date(v.day + 'T00:00').toLocaleDateString('en-IN', { weekday: 'long', day: 'numeric', month: 'long' });
    const text = `Hello ${cfg.brand}, I would like to book a site visit.\nName: ${v.name}\nPhone: ${v.phone}\nHome: ${v.home}\nPreferred day: ${day}, ${v.slot}`;
    if (cfg.whatsapp) { open(`https://wa.me/${cfg.whatsapp}?text=${encodeURIComponent(text)}`, '_blank', 'noopener'); note.querySelector('p').textContent = 'WhatsApp is open with your request filled in. Press send there to finish.'; }
    else { let ok = false; try { await navigator.clipboard.writeText(text); ok = true; } catch {} note.querySelector('p').textContent = `Booking is not connected on this preview, so nothing was sent.${ok ? ' Your request has been copied to the clipboard.' : ''}`; }
    form.hidden = true; note.hidden = false;
  };

  function tipAt(x, y) { const w = tip.offsetWidth || 220; tip.style.transform = `translate(${Math.round(Math.min(Math.max(x, 12), innerWidth - w - 12))}px, ${Math.round(Math.max(y, 70))}px)`; }
  const status = (f, s) => { const i = facts(f, s); return i.sold ? 'Sold' : `Available from ${i.price}`; };
  return {
    busy: () => dlg.open,
    panelWidth: () => (mob() ? 0 : panel.offsetWidth || 380),
    progress(k) { $('#bar').style.transform = `scaleX(${Math.min(k, 1)})`; },
    ready() { setTimeout(() => b.classList.add('ready'), 60); }, fail() { b.classList.add('failed'); }, wait(w) { b.classList.toggle('waiting', w); },
    fade(fn) { b.classList.add('cut'); setTimeout(() => { fn(); setTimeout(() => b.classList.remove('cut'), 80); }, 260); },
    mode(m, moving) { b.dataset.mode = m; b.classList.toggle('moving', !!moving); if (m === 'room' && !moving) b.classList.remove('moving'); },
    top(t) { $('#top').textContent = t ? 'Side view' : 'Top view'; b.classList.toggle('above', t); },
    auto(a) { $('#auto').setAttribute('aria-pressed', a); $('#auto').textContent = a ? 'Stop turning' : 'Look around in 360°'; },
    looked() { b.classList.add('looked'); },
    hover(f, s) {
      tip.hidden = !f; ruler.querySelectorAll('.on').forEach((n) => n.classList.remove('on')); if (!f) return;
      ruler.querySelector(`[data-f="${f}"]`).classList.add('on'); tip.innerHTML = `<b>Floor ${f}, Home ${s}</b><span>${status(f, s)}</span>${matchMedia('(pointer: coarse)').matches ? '<em>Tap again to go inside</em>' : ''}`;
    },
    tip: (x, y) => tipAt(x + 18, y - 24),
    home(f, s) {
      cur.floor = f; cur.side = s; const i = facts(f, s), h = cfg.home;
      $('#floor').textContent = `Floor ${f}`; panel.querySelectorAll('[data-side]').forEach((n) => n.setAttribute('aria-pressed', n.dataset.side === s));
      $('#facts').textContent = `${h.beds} bedrooms and ${h.baths} baths in ${nf.format(h.carpet)} sq ft, with a ${h.balcony} sq ft balcony. About ${i.up} m above the ground, facing the river. ${h.finish}.`;
      $('#price').textContent = status(f, s); $('#price').classList.toggle('sold', i.sold); $('#up').disabled = f >= cfg.floors; $('#down').disabled = f <= 1; $('#where').textContent = `Floor ${f}, Home ${s}`;
    },
    room(r, f, s) { cur.room = r.id; $('#roomName').textContent = r.name; $('#where').textContent = `Floor ${f}, Home ${s}`; rail.querySelectorAll('button').forEach((n) => { const o = n.dataset.id === r.id; n.setAttribute('aria-current', o); if (o && mob()) n.scrollIntoView({ inline: 'center', block: 'nearest', behavior: 'smooth' }); }); },
    pins(project) { for (const [n, p] of pinPos) { const [x, y, v] = project(p); n.style.transform = `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px) translate(-50%, -50%)`; n.style.visibility = v ? '' : 'hidden'; } },
  };
}
