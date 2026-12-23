import { Globe } from './globe.js';
import { Film, country, PALETTE, TRANSFER, same } from './film.js';
import { FLAGS } from './flags.js';
const $ = id => document.getElementById(id), el = (t, p = {}, ...k) => { const e = Object.assign(document.createElement(t), p); e.append(...k); return e; };
const svg = (d, vb = 24) => `<svg viewBox="0 0 ${vb} ${vb}" aria-hidden="true">${d}</svg>`;
const MODES = {
  plane: ['เครื่องบิน', svg('<path d="M21.5 15.5v-2l-8-5V3.2a1.5 1.5 0 0 0-3 0v5.3l-8 5v2l8-2.5v5.2L8 20v1.5l4-1.1 4 1.1V20l-2.5-1.8V13z"/>')],
  car: ['รถยนต์', svg('<path d="M18.7 6.4A1.9 1.9 0 0 0 17 5H7a1.9 1.9 0 0 0-1.7 1.4L3 12.6V20h3v-2h12v2h3v-7.4zM7 7h10l1.6 4.5H5.4zM6.8 15.8a1.4 1.4 0 1 1 0-2.8 1.4 1.4 0 0 1 0 2.8zm10.4 0a1.4 1.4 0 1 1 0-2.8 1.4 1.4 0 0 1 0 2.8z"/>')],
  bus: ['รถบัส', svg('<path fill-rule="evenodd" d="M7 3h10a3 3 0 0 1 3 3v11.5h-1V20h-3v-2.500H8V20H5v-2.500H4V6a3 3 0 0 1 3-3zm-1 4v5h12V7zm1.500 9a1.300 1.300 0 1 0 0-2.600 1.300 1.300 0 0 0 0 2.600zm9 0a1.300 1.300 0 1 0 0-2.600 1.300 1.300 0 0 0 0 2.600z"/>')],
  train: ['รถไฟ', svg('<path fill-rule="evenodd" d="M12 2c4.500 0 7 1.300 7 4.500V14a3.500 3.500 0 0 1-3 3.400L18 21h-2.300l-1.300-2.500H9.600L8.300 21H6l2-3.600A3.500 3.500 0 0 1 5 14V6.500C5 3.300 7.500 2 12 2zM7 7v4h4V7zm6 0v4h4V7zm-1 8.500a1.300 1.300 0 1 0 0-2.600 1.300 1.300 0 0 0 0 2.600z"/>')],
  ship: ['เรือ', svg('<path d="M10 2h4v3h3.500v5.300L21 11.700 18.700 17c-.9 0-1.500-.5-2.200-1-1.300 1.300-3.100 1.300-4.500 0-1.400 1.300-3.200 1.300-4.500 0-.7.5-1.300 1-2.200 1L3 11.700l3.500-1.400V5H10zm-1.500 5v2.600L12 8.300l3.500 1.300V7zM3 19c1.600 0 2.900-.4 4.500-1.300 1.500.9 3 .9 4.500 0 1.500.9 3 .9 4.500 0C18.100 18.600 19.400 19 21 19v2c-1.600 0-3.100-.3-4.500-1-1.500.8-3 .8-4.500 0-1.500.8-3 .8-4.500 0-1.400.7-2.900 1-4.500 1z"/>')]
};
const PLAY = svg('<path d="M7 4l14 8-14 8z"/>'), PAUSE = svg('<path d="M6 4h4v16H6zM14 4h4v16h-4z"/>');
const I = { pen: svg('<path d="M4 20l1-4L16 5l3 3L8 19zM14 7l3 3"/>'), bin: svg('<path d="M5 7h14M9 7V4h6v3M7 7l1 13h8l1-13"/>'), swap: svg('<path d="M7 20V4M3 8l4-4 4 4M17 4v16M13 16l4 4 4-4"/>'), up: svg('<path d="M12 19V5M6 11l6-6 6 6"/>'), grip: svg('<path d="M8 5h3v3H8zM13 5h3v3h-3zM8 10.500h3v3H8zM13 10.500h3v3h-3zM8 16h3v3H8zM13 16h3v3h-3z"/>') };

let P = [], trip, film, globe, t = 0, playing = false, last = 0, busy = false, ready = false, job = 0, loaded = '';
const KEY = 'trip-map-1';
const setFlag = (e, cc) => { const i = FLAGS.indexOf(cc); e.style.visibility = i < 0 ? 'hidden' : ''; e.style.backgroundPosition = `${i % 16 / 15 * 100}% ${(i / 16 | 0) / 15 * 100}%`; };
const find = (en, cc) => { const p = P.find(p => p.en === en && p.cc === cc); return p && { ...p }; };
const chain = (start, legs) => { let from = start; return { legs: legs.map(l => { const r = { mode: l.mode, from: from && { ...from }, to: l.to, ...(l.round && { round: true }) }; from = arrive(r); return r; }) }; };
const sample = () => chain(find('Bangkok', 'TH'), [['plane', 'Chiang Mai', 'TH', true], ['plane', 'Osaka', 'JP'], ['train', 'Kyoto', 'JP'], ['bus', 'Fujikawaguchiko', 'JP'], ['car', 'Tokyo', 'JP'], ['plane', 'Bangkok', 'TH']].map(([mode, n, c, round]) => ({ mode, round, to: find(n, c) })));
const upgrade = t => !t?.legs?.length ? null : 'start' in t ? chain(t.start, t.legs) : t; // trips saved by the first version

/* ---------- city search ---------- */
const norm = s => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[\s\-'.]/g, '');
function search(q) {
  const c = q.match(/^\s*(-?\d+(?:\.\d+)?)\s*[, ]\s*(-?\d+(?:\.\d+)?)\s*$/);
  if (c && Math.abs(c[1]) <= 90 && Math.abs(c[2]) <= 180) return [{ en: 'พิกัด ' + c[1] + ', ' + c[2], th: '', cc: '', lat: +c[1], lng: +c[2] }];
  const n = norm(q); if (!n) return P.slice(0, 30); const A = [], B = [], C = [];
  for (const p of P) { if (p.k1.startsWith(n) || p.k2 && p.k2.startsWith(n)) A.push(p); else if (p.k1.includes(n) || p.k2.includes(n)) B.push(p); else if (p.k3.startsWith(n)) C.push(p); if (A.length > 40) break; }
  return [...A, ...(n.length > 1 ? B : []), ...C].slice(0, 40);
}
let late = null; const settle = () => { const f = late; late = null; f?.(); }; document.addEventListener('click', settle, true);
function picker(value, label, onPick) {
  const id = 'p' + Math.random().toString(36).slice(2), inp = el('input', { type: 'text', autocomplete: 'off', placeholder: 'พิมพ์ชื่อเมือง ไทยหรืออังกฤษ' }), fl = el('span', { className: 'flag' }), ul = el('ul', { className: 'list', id, hidden: true }), box = el('div', { className: 'pick' }, inp, fl, ul);
  for (const [a, b] of Object.entries({ role: 'combobox', 'aria-label': label, 'aria-expanded': 'false', 'aria-controls': id, 'aria-autocomplete': 'list' })) inp.setAttribute(a, b); ul.setAttribute('role', 'listbox');
  let R = [], at = 0, typed = false; const show = v => { inp.value = v ? v.th || v.en : ''; setFlag(fl, v?.cc); inp.classList.toggle('bad', !v && ready); }; show(value);
  const close = () => { ul.hidden = true; inp.setAttribute('aria-expanded', 'false'); inp.removeAttribute('aria-activedescendant'); };
  const mark = () => [...ul.children].forEach((l, i) => { l.setAttribute('aria-selected', i === at); if (i === at && l.id) { inp.setAttribute('aria-activedescendant', l.id); l.scrollIntoView({ block: 'nearest' }); } });
  const list = q => {
    R = search(q); at = 0; ul.replaceChildren(...R.map((p, i) => { const f = el('span', { className: 'flag' }); setFlag(f, p.cc); const li = el('li', { id: id + i }, f, el('span', {}, p.th || p.en, el('small', { textContent: [p.th && p.en, country(p.cc)].filter(Boolean).join(' · ') }))); li.setAttribute('role', 'option'); li.onpointerdown = e => e.preventDefault(); li.onclick = () => take(i); return li; }));
    if (!R.length) ul.append(el('li', { textContent: 'ไม่พบเมืองนี้ ลองชื่ออังกฤษ หรือวางพิกัด เช่น 13.75, 100.50' })); ul.hidden = false; inp.setAttribute('aria-expanded', 'true'); mark();
  };
  const take = i => { if (!R[i]) return; typed = false; delete inp.dataset.typing; const { en, th, cc, lat, lng } = R[i]; value = { en, th, cc, lat, lng }; show(value); close(); onPick(value); };
  inp.onfocus = () => { inp.select(); list(''); }; inp.oninput = () => { typed = true; inp.dataset.typing = 1; list(inp.value); }; inp.onblur = () => { const q = norm(inp.value), hit = typed && q.length > 1 && R[0] && (R[0].k1?.startsWith(q) || R[0].k2?.startsWith(q)) ? R[0] : null; typed = false; close(); if (!hit) return show(value); show(hit); late = () => { if (inp.isConnected && document.activeElement !== inp) { R = [hit]; take(0); } }; setTimeout(settle, 250); }; // a name typed but not tapped still counts
  inp.onkeydown = e => { if (e.isComposing) return; if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); if (ul.hidden) return list(inp.value); at = (at + (e.key === 'ArrowDown' ? 1 : -1) + R.length) % (R.length || 1); mark(); } else if (e.key === 'Enter' && !ul.hidden) { e.preventDefault(); take(at); } else if (e.key === 'Escape') { close(); } };
  box.input = inp; return box;
}

/* ---------- press, hold and drag to reorder ---------- */
let held = null;
$('stops').addEventListener('touchmove', e => { if (held) e.preventDefault(); }, { passive: false });
$('stops').addEventListener('touchend', e => { if (held) e.preventDefault(); }, { passive: false });
$('stops').addEventListener('contextmenu', e => { if (held) e.preventDefault(); });
// item: the thing that moves. grip: starts at once. zone: starts after a long press by finger. fold: shrink the cards meanwhile.
function sortable(item, grip, zone, moved, fold) {
  const begin = (y, id) => {
    const box = item.parentElement, from = [...box.children].indexOf(item), top0 = item.getBoundingClientRect().top; if (box.children.length < 2) return;
    stop(); document.activeElement?.blur(); settle(); if (!item.isConnected) return;
    if (fold) { box.classList.add('fold'); scrollBy(0, item.getBoundingClientRect().top - top0); }
    const kids = [...box.children], R = kids.map(k => { const r = k.getBoundingClientRect(); return { top: r.top + scrollY, h: r.height }; }), me = R[from], hold = fold ? me.h / 2 : y - top0, gap = R.length > 1 ? R[1].top - R[0].top - R[0].h : 0;
    let to = from, cur = y, raf; box.classList.add('sorting'); item.classList.add('held'); held = item; navigator.vibrate?.(15);
    const place = () => {
      const top = cur + scrollY - hold, mid = top + me.h / 2; item.style.transform = `translateY(${top - me.top}px)`;
      to = R.reduce((n, r, k) => k !== from && (k < from ? mid < r.top + r.h / 2 + me.h / 2 - 4 && mid < r.top + r.h : false) ? n - 1 : k > from && mid > r.top ? n + 1 : n, from);
      kids.forEach((k, n) => { if (k !== item) k.style.transform = n > from && n <= to ? `translateY(${-me.h - gap}px)` : n < from && n >= to ? `translateY(${me.h + gap}px)` : ''; });
    };
    const roll = () => { const v = cur < 110 ? cur - 110 : cur > innerHeight - 130 ? cur - innerHeight + 130 : 0; if (v) { scrollBy(0, v / 6); place(); } raf = requestAnimationFrame(roll); };
    const move = e => { if (e.pointerId === id) { cur = e.clientY; place(); } };
    const end = e => {
      if (e.pointerId !== id) return; cancelAnimationFrame(raf); for (const [t, f] of [['pointermove', move], ['pointerup', end], ['pointercancel', end]]) removeEventListener(t, f);
      const y1 = item.getBoundingClientRect().top; box.classList.remove('sorting', 'fold'); kids.forEach(k => { k.style.transform = ''; k.classList.remove('held'); }); setTimeout(() => held = null, 60);
      const eat = c => { c.stopPropagation(); c.preventDefault(); }; addEventListener('click', eat, true); setTimeout(() => removeEventListener('click', eat, true), 80);
      const ok = e.type === 'pointerup' && to !== from; if (ok) moved(from, to);
      if (fold) { const c = $('stops').children[ok ? to : from]; scrollBy(0, c.getBoundingClientRect().top - Math.max(70, y1)); }
    };
    addEventListener('pointermove', move); addEventListener('pointerup', end); addEventListener('pointercancel', end); place(); raf = requestAnimationFrame(roll);
  };
  grip.onpointerdown = e => { if (e.button || held) return; e.preventDefault(); e.stopPropagation(); begin(e.clientY, e.pointerId); };
  grip.onkeydown = e => { const d = { ArrowUp: -1, ArrowDown: 1 }[e.key], n = item.parentElement.children, i = [...n].indexOf(item); if (!d) return; e.preventDefault(); if (i + d >= 0 && i + d < n.length) moved(i, i + d, true); };
  zone.addEventListener('pointerdown', e => {
    if (e.pointerType !== 'touch' || held || e.target.closest('button,.list') || e.target === document.activeElement) return;
    const y = e.clientY, x = e.clientX, off = () => { clearTimeout(tm); for (const t of ['pointerup', 'pointercancel']) removeEventListener(t, off); removeEventListener('pointermove', far); }, far = m => { if (Math.hypot(m.clientX - x, m.clientY - y) > 9) off(); };
    const tm = setTimeout(() => { off(); begin(y, e.pointerId); }, 330); addEventListener('pointermove', far); for (const t of ['pointerup', 'pointercancel']) addEventListener(t, off);
  });
}
const shift = (a, i, j) => a.splice(j, 0, a.splice(i, 1)[0]);

/* ---------- route editor: one card per trip, each with its own origin and destination ---------- */
const stops = l => [l.from, ...(l.via || []), l.to], arrive = l => l.round ? l.from : l.to;
const done = l => stops(l).every((p, i, a) => p && !same(p, a[i - 1])) && !same(l.from, l.to);
const nameOf = p => p?.name || p?.th || p?.en || '';
function editor(focus) {
  const btn = (icon, label, fn, off) => { const b = el('button', { className: 'ic', innerHTML: icon, title: label, disabled: !!off }); b.setAttribute('aria-label', label); b.onclick = fn; return b; };
  const L = trip.legs, redo = i => { editor(); changed(i); };
  const end = (l, i, key, word, o = l) => { // o holds the place: the trip itself, or its list of connections
    const place = o[key], pick = picker(place, `${word} เที่ยวที่ ${i + 1}`, v => {
      const old = arrive(l); o[key] = v; const n = L[i + 1], now = arrive(l); if (n && now && (!n.from || same(n.from, old))) n.from = { ...now }; redo(i);
    });
    const nm = el('input', { className: 'name', type: 'text', maxLength: 40, value: place?.name || '', placeholder: 'ชื่อบนป้ายในวิดีโอ', hidden: !place?.name }); nm.setAttribute('aria-label', 'ชื่อบนป้ายในวิดีโอ');
    nm.oninput = () => { for (const q of L) for (const p of stops(q)) if (same(p, place)) p.name = nm.value.trim(); changed(i, true); };
    const grip = btn(I.grip, `ลากเพื่อสลับลำดับ ${word}`, null); grip.classList.add('grip');
    const box = el('div', { className: 'end' }, el('span', { textContent: word }), el('div', { className: 'row' }, grip, pick, btn(I.pen, 'เปลี่ยนชื่อบนป้าย', () => { nm.hidden = false; nm.focus(); }, !place), ...(o === l ? [] : [btn(I.bin, 'ลบจุดนี้', () => { o.splice(key, 1); redo(i); })])), nm);
    sortable(box, grip, box, (a, b, key) => { // the same cities in a new order: first is the origin, last the destination
      const S = stops(l), old = arrive(l), n = L[i + 1]; shift(S, a, b); l.from = S.shift(); l.to = S.pop(); if (S.length) l.via = S; const now = arrive(l);
      if (n && now && same(n.from, old)) n.from = { ...now }; redo(i); if (key) $('stops').children[i].querySelectorAll('.end .grip')[b].focus();
    });
    return box;
  };
  const boxes = () => [...$('stops').querySelectorAll('[role=combobox]')], keep = focus ? -1 : boxes().indexOf(document.activeElement), half = keep >= 0 && document.activeElement.dataset.typing ? document.activeElement.value : null;
  $('stops').replaceChildren(...L.map((l, i) => {
    const m = el('div', { className: 'modes', role: 'group' }); m.setAttribute('aria-label', 'เดินทางโดย');
    for (const k in MODES) { const b = el('button', { innerHTML: MODES[k][1] + MODES[k][0] }); b.setAttribute('aria-pressed', l.mode === k); b.onclick = () => { l.mode = k; redo(i); }; m.append(b); }
    const way = el('div', { className: 'seg', role: 'group' }); way.setAttribute('aria-label', 'ไปอย่างเดียวหรือไป-กลับ');
    for (const [round, word] of [[false, 'เที่ยวเดียว'], [true, 'ไป-กลับ']]) { const b = el('button', { textContent: word }); b.setAttribute('aria-pressed', !!l.round === round); b.onclick = () => { if (!!l.round === round) return; l.round = round; const n = L[i + 1]; let m = '';
      if (round && n && !n.round && n.mode === l.mode && l.from && l.to && same(n.from, l.to) && same(n.to, l.from) && !n.via?.length) { L.splice(i + 1, 1); m = `รวมเที่ยวที่ ${i + 2} เป็นขากลับของเที่ยวที่ ${i + 1} แล้ว`; }
      else if (n && !n.to && arrive(l)) n.from = { ...arrive(l) }; redo(i); if (m) say(m); }; way.append(b); }
    const extra = el('div', { className: 'extra' }, way, el('button', { className: 'via', textContent: '+ ' + TRANSFER[l.mode], disabled: (l.via?.length || 0) >= 4, onclick: () => { (l.via ||= []).push(null); editor(); save(); changed(i); const c = $('stops').children[i].querySelectorAll('.end'); c[c.length - 2].querySelector('input').focus(); } }));
    const grab = btn(I.grip, `ลากเพื่อสลับลำดับเที่ยวที่ ${i + 1}`, null, L.length < 2); grab.classList.add('grip');
    const head = el('header', {}, grab, el('h3', {}, 'เที่ยวที่ ' + (i + 1), el('div', { className: 'way', textContent: stops(l).map(p => nameOf(p) || '…').join(' → ') })),
      btn(I.swap, 'สลับต้นทางกับปลายทาง', () => { [l.from, l.to] = [l.to, l.from]; l.via?.reverse(); redo(i); }, !l.from && !l.to),
      btn(I.up, 'เลื่อนเที่ยวนี้ขึ้น', () => { [L[i - 1], L[i]] = [L[i], L[i - 1]]; redo(i - 1); }, !i),
      btn(I.bin, 'ลบเที่ยวนี้', () => { const p = L[i - 1], n = L[i + 1]; if (p && n && same(n.from, arrive(l)) && arrive(p) && !same(arrive(p), n.to)) n.from = { ...arrive(p) }; L.splice(i, 1); redo(Math.min(i, L.length - 1)); }, L.length < 2));
    const li = el('li', { className: 'leg' }, head, el('div', { className: 'ends' }, end(l, i, 'from', 'ต้นทาง'), ...(l.via || []).map((_, k) => end(l, i, k, TRANSFER[l.mode] + (l.via.length > 1 ? 'ที่ ' + (k + 1) : ''), l.via)), end(l, i, 'to', 'ปลายทาง')), extra, m), c = $('color').value; li.style.setProperty('--c', c === 'multi' ? PALETTE[i % PALETTE.length] : c === '#ffffff' ? '#9aa7b2' : c);
    sortable(li, grab, head, (a, b, key) => { shift(L, a, b); redo(b); if (key) $('stops').children[b].querySelector('.grip').focus(); }, true);
    const p = L[i - 1], S = stops(l), add = t => li.append(el('p', { className: 'note', textContent: t }));
    if (S.some((q, k) => q && same(q, S[k - 1])) || same(l.from, l.to)) add('มีเมืองซ้ำกันในเที่ยวนี้ เลือกใหม่หนึ่งช่อง');
    else { if (l.round && done(l)) add('ขากลับ (ใส่ให้อัตโนมัติ): ' + S.slice().reverse().map(nameOf).join(' → ')); if (p && arrive(p) && l.from && !same(arrive(p), l.from)) add(`ไม่ได้เริ่มจาก${nameOf(arrive(p))} กล้องจะเลื่อนไปที่ต้นทางนี้ให้เอง`); }
    return li;
  }));
  if (focus) $('stops').lastElementChild.querySelector(trip.legs.at(-1).from ? '.end:nth-child(2) [role=combobox]' : '[role=combobox]').focus();
  if (keep >= 0) { const b = boxes()[keep]; b?.focus({ preventScroll: true }); if (b && half != null) { b.value = half; b.dispatchEvent(new Event('input')); } }
  homeState();
}
const homeState = () => { undoState(); const a = L0(), z = trip.legs.at(-1); $('home').disabled = !trip.legs.every(done) || same(a, arrive(z)); }, L0 = () => trip.legs[0].from;
$('home').onclick = () => { const z = trip.legs.at(-1); trip.legs.push({ mode: z.mode === 'plane' || trip.legs[0].mode !== 'plane' ? z.mode : 'plane', from: { ...arrive(z) }, to: { ...L0() } }); editor(); changed(trip.legs.length - 1); };
$('add').onclick = () => { if (trip.legs.some(l => !done(l))) { say('เลือกต้นทางและปลายทางของเที่ยวก่อนหน้าให้ครบก่อน'); return $('stops').querySelector('.bad')?.focus(); } const p = trip.legs.at(-1); trip.legs.push({ mode: p.mode, from: { ...arrive(p) }, to: null }); editor(true); save(); };
const PREV = KEY + '-prev', undoState = () => { let p = null; try { p = localStorage.getItem(PREV); } catch { } $('undo').hidden = !p || trip.legs.some(done); };
const apply = S => { trip = upgrade(S.trip); for (const i of OPT) if (S.opt && i in S.opt) $(i).type === 'checkbox' ? $(i).checked = S.opt[i] : $(i).value = S.opt[i]; };
$('clear').onclick = () => { stop(); if (trip.legs.some(done)) try { localStorage.setItem(PREV, JSON.stringify(state())); } catch { } trip = { legs: [{ mode: 'plane', from: null, to: null }] }; $('title').value = ''; editor(); $('stops').querySelector('input').focus(); save(); say('เลือกต้นทางและปลายทางของเที่ยวแรก'); $('make').disabled = $('play').disabled = true; };
$('undo').onclick = () => { try { apply(JSON.parse(localStorage.getItem(PREV))); film.size(...dims(720)); editor(); changed(null); } catch { } };

/* ---------- preview ---------- */
const OPT = ['title', 'ratio', 'speed', 'color', 'res', 'hl', 'stats'], val = i => $(i).type === 'checkbox' ? $(i).checked : $(i).value;
const state = () => ({ trip, opt: Object.fromEntries(OPT.map(i => [i, val(i)])) });
const savedNote = ok => $('saved').textContent = ok ? 'บันทึกอัตโนมัติไว้ในเครื่องนี้' : 'เบราว์เซอร์นี้ไม่ยอมให้บันทึก ปิดหน้านี้แล้วข้อมูลจะหาย';
const save = () => { if (!trip) return; try { localStorage.setItem(KEY, JSON.stringify(state())); savedNote(true); } catch { savedNote(false); } window.claude?.hot?.snapshot?.(state); };
for (const e of ['pagehide', 'visibilitychange']) addEventListener(e, save);
const say = s => $('msg').textContent = $('hint').textContent = s;
const visible = () => $('out').offsetParent !== null; // the preview only draws when someone can see it
const dims = s => ({ '9:16': [s, s * 16 / 9], '1:1': [s, s], '16:9': [s * 16 / 9, s] })[$('ratio').value].map(Math.round);
const small = matchMedia('(max-width:820px)').matches || matchMedia('(pointer:coarse)').matches;
function options() { const [w, h] = dims(720); return { w, h, title: $('title').value.trim(), speed: +$('speed').value, color: $('color').value, hl: $('hl').checked, stats: $('stats').checked }; }
function rebuild() { const L = []; for (const l of trip.legs) { if (!done(l)) break; L.push(l); } if (!L.length) return false; film.build({ legs: L }, options()); return true; }
let pend; function changed(i, quiet) {
  save(); if (!ready || busy) return; const ok = rebuild(); $('make').disabled = $('play').disabled = !ok; if (!ok) return; say('');
  const l = i == null ? null : film.legs.find(l => l.no === i && l.mode !== 'gap' && !l.back && !l.b.via) || film.legs.at(-1);
  if (!playing || !quiet) { stop(); t = l ? l.t0 + .45 * (l.t1 - l.t0) : Math.min(t, film.total); }
  clearTimeout(pend); if (!visible()) return; paint(); pend = setTimeout(sharpen, 350);
}
async function sharpen() {
  const ids = film.tiles(small ? 8 : 14), key = [...ids].sort().join(); if (key === loaded) return; loaded = key; const j = ++job;
  $('load').textContent = 'กำลังโหลดแผนที่ละเอียด…'; await globe.loadTiles(ids, (n, m) => { if (j === job) { $('load').textContent = `กำลังโหลดแผนที่ละเอียด ${n}/${m}`; if (!playing) paint(); } }); if (j === job) $('load').textContent = '';
}
const mmss = s => `${s / 60 | 0}:${String(s % 60 | 0).padStart(2, '0')}`;
function paint() { film.draw(t); $('seek').value = t / film.total * 1000; $('time').textContent = `${mmss(t)} / ${mmss(film.total)}`; }
function frame(now) { if (!playing) return; t += Math.min(.1, (now - last) / 1000); last = now; if (t >= film.total) { t = film.total; stop(); } paint(); if (playing) requestAnimationFrame(frame); }
function start() { if (busy) return; if (t >= film.total - .05) t = 0; playing = true; last = performance.now(); face(); requestAnimationFrame(frame); }
function stop() { playing = false; face(); }
function face() { $('play').innerHTML = playing ? PAUSE : PLAY; $('play').setAttribute('aria-label', playing ? 'หยุด' : 'เล่น'); }
$('play').onclick = () => playing ? stop() : start(); $('seek').oninput = e => { stop(); t = e.target.value / 1000 * film.total; paint(); };
for (const i of OPT) $(i).addEventListener(i === 'title' ? 'input' : 'change', () => { if (i === 'res') return save(); if (i === 'ratio') film.size(...dims(720)); if (i === 'color') editor(); changed(null); if (i === 'title' && ready && !busy && film.legs.length && visible()) { t = Math.min(1, film.intro * .5); paint(); } });

// tap the opening text in the preview to edit it
const onTitle = e => { const b = $('out').getBoundingClientRect(), y = (e.clientY - b.top) / b.height; return ready && !busy && film && t < film.intro + .3 && $('title').value.trim() && y > .1 && y < .26; };
$('out').addEventListener('click', e => { if (onTitle(e)) { stop(); go('edit'); $('title').focus(); $('title').select(); } });
$('out').addEventListener('pointermove', e => $('out').style.cursor = onTitle(e) ? 'text' : '');

/* ---------- two steps on a phone, and hiding the video ---------- */
const phone = matchMedia('(max-width:820px)'), calm = matchMedia('(prefers-reduced-motion:reduce)');
async function show(play) { if (!visible() || !film?.legs.length || busy) return; paint(); await sharpen(); if (!visible() || busy) return; paint(); if (play && !calm.matches && !playing && !$('hello').open) { t = 0; start(); } }
function step(s) {
  if (s === 'preview' && phone.matches) {
    const bad = trip?.legs.findIndex(l => !done(l)) ?? -1;
    if (bad >= 0) { say(`เที่ยวที่ ${bad + 1} ยังเลือกเมืองไม่ครบ เลือกให้ครบหรือลบเที่ยวนั้นก่อน`); s = 'edit'; if (location.hash === '#preview') history.replaceState(null, '', '#edit'); $('stops').children[bad]?.scrollIntoView({ block: 'center' }); }
  }
  const was = document.body.dataset.step; document.body.dataset.step = s; document.querySelectorAll('#tabs button').forEach(b => b.dataset.go === s ? b.setAttribute('aria-current', 'step') : b.removeAttribute('aria-current'));
  if (was === s || !phone.matches) return; if (s === 'preview') { scrollTo(0, 0); say(''); show(true); } else { if (!busy) stop(); scrollTo(0, back0); }
}
let back0 = 0; // where the editor was scrolled to
const go = s => { if (document.body.dataset.step === 'edit') back0 = scrollY; if (location.hash.slice(1) !== s) location.hash = s; step(s); };
addEventListener('hashchange', () => { if (document.body.dataset.step === 'edit') back0 = scrollY; step(location.hash === '#preview' ? 'preview' : 'edit'); });
document.querySelectorAll('[data-go]').forEach(b => b.onclick = () => go(b.dataset.go));
phone.addEventListener('change', () => show(false));
function video(on) { document.body.classList.toggle('novid', !on); $('hide').textContent = on ? 'ซ่อนวิดีโอ' : 'แสดงวิดีโอ'; $('hide').setAttribute('aria-expanded', on); try { localStorage.setItem(KEY + '-hide', on ? '' : '1'); } catch { } if (on) show(false); else stop(); }
$('hide').onclick = () => video(document.body.classList.contains('novid'));
const lock = on => { $('edit').inert = on; document.querySelector('.opt').inert = on; }; // no edits while the file is being made

/* ---------- MP4 ---------- */
let cancel = false, file = null; $('stop').onclick = () => cancel = true;
async function pickCodec(w, h, fps) {
  if (!('VideoEncoder' in window)) return null;
  for (const codec of ['avc1.640028', 'avc1.4d0028', 'avc1.42e028', 'avc1.42001f']) { const c = { codec, width: w, height: h, framerate: fps, bitrate: w * h > 1.5e6 ? 14e6 : 8e6, avc: { format: 'avc' } }; try { if ((await VideoEncoder.isConfigSupported(c)).supported) return c; } catch { } } return null;
}
async function make() {
  if (!trip.legs.every(done)) { $('stops').querySelector('.bad')?.focus(); return say('ยังมีเที่ยวที่เลือกเมืองไม่ครบ เลือกให้ครบหรือลบเที่ยวนั้นก่อน'); }
  stop(); say(''); file = null; busy = true; lock(true); cancel = false; $('make').disabled = $('play').disabled = $('seek').disabled = true; $('prog').hidden = false; $('fill').style.width = 0; $('pct').textContent = 'กำลังเตรียม…'; const back = t, FPS = 30; let enc;
  try {
    clearTimeout(pend); await sharpen(); let [w, h] = dims(+$('res').value), cfg = await pickCodec(w, h, FPS); if (!cfg && w * h > 1e6) { [w, h] = dims(720); cfg = await pickCodec(w, h, FPS); if (cfg) say('เครื่องนี้ทำ 1080p ไม่ได้ จึงใช้ 720p แทน'); }
    if (!cfg) throw new Error('เบราว์เซอร์นี้สร้าง MP4 ไม่ได้ ลองเปิดด้วย Chrome, Edge หรือ Safari รุ่นใหม่');
    const { Muxer, ArrayBufferTarget } = await import('mp4-muxer'), mux = new Muxer({ target: new ArrayBufferTarget(), video: { codec: 'avc', width: w, height: h, frameRate: FPS }, fastStart: 'in-memory' }); let err;
    enc = new VideoEncoder({ output: (c, m) => mux.addVideoChunk(c, m), error: e => err = e }); enc.configure(cfg); film.size(w, h); const N = Math.ceil(film.total * FPS), t0 = performance.now();
    for (let i = 0; i < N; i++) {
      if (cancel) throw 0; if (err) throw err; film.draw(i / FPS); const f = new VideoFrame(film.out, { timestamp: Math.round(i * 1e6 / FPS), duration: Math.round(1e6 / FPS) }); enc.encode(f, { keyFrame: i % 60 === 0 }); f.close();
      while (enc.encodeQueueSize > 3) await new Promise(r => setTimeout(r, 4));
      if (i % 5 === 0) { $('fill').style.width = i / N * 100 + '%'; const s = (performance.now() - t0) / (i + 1) * (N - i) / 1000; $('pct').textContent = `${Math.round(i / N * 100)}%${i > 20 ? ` เหลือราว ${mmss(s)} นาที` : ''} เปิดหน้านี้ค้างไว้`; await new Promise(r => setTimeout(r)); }
    }
    await enc.flush(); if (err) throw err; mux.finalize(); file = new Blob([mux.target.buffer], { type: 'video/mp4' }); say(`สร้างเสร็จแล้ว ${w}×${h} ยาว ${mmss(film.total)} ขนาด ${(file.size / 1e6).toFixed(1)} MB กดปุ่มบันทึกได้เลย`);
  } catch (e) { say(e === 0 ? 'ยกเลิกแล้ว' : e.message || 'สร้างไฟล์ไม่สำเร็จ ลองเลือก 720p'); }
  if (enc && enc.state !== 'closed') enc.close(); film.size(...dims(720)); busy = false; lock(false); t = back; paint(); $('prog').hidden = true; $('make').disabled = $('play').disabled = $('seek').disabled = false; label();
}
const label = () => $('make').textContent = file ? 'บันทึก MP4 ลงเครื่อง' : 'สร้างไฟล์ MP4';
async function keep() {
  const filename = 'travel-map.mp4', dl = window.claude ? await window.claude.use('downloads') : null;
  if (dl) try { await dl.save({ filename, data: file }); say('ส่งไฟล์ให้บันทึกแล้ว'); $('love').hidden = false; } catch (e) { say(e.code === 'declined' ? 'ยังไม่ได้บันทึก กดอีกครั้งได้' : e.code === 'host_unavailable' ? 'แอพนี้บันทึกไฟล์ไม่ได้ เปิดหน้านี้ในเบราว์เซอร์แล้วลองใหม่' : 'บันทึกไม่สำเร็จ ลองอีกครั้ง'); }
  else if (window.claude) say('หน้านี้บันทึกไฟล์ไม่ได้ในมุมมองนี้ ลองเปิดจากบัญชี Claude ในเบราว์เซอร์');
  else { const a = el('a', { href: URL.createObjectURL(file), download: filename }); a.click(); $('love').hidden = false; setTimeout(() => URL.revokeObjectURL(a.href), 6e4); }
}
$('make').onclick = () => file ? keep() : make();
document.querySelector('.panel').addEventListener('click', e => { if (file && e.target.closest('#stops,#add,#clear')) { file = null; label(); } }); document.querySelector('.panel').addEventListener('input', () => { if (file) { file = null; label(); } });

/* ---------- welcome page and sharing ---------- */
const HELLO = KEY + '-ok-1', hello = $('hello'), SITE = 'https://travel-map.108bigbear.workers.dev/'; // raise the number in HELLO when the terms change
let agreed = false; try { agreed = !!localStorage.getItem(HELLO); } catch { }
const welcome = () => { $('ok').textContent = agreed ? 'ปิด' : 'ตกลง เข้าใช้งาน'; $('agree').hidden = agreed; hello.showModal(); hello.querySelector('.read').scrollTop = 0; $('hi').focus(); };
hello.addEventListener('cancel', e => { if (!agreed) e.preventDefault(); }); hello.addEventListener('close', () => { if (!agreed) welcome(); });
$('ok').onclick = () => { const first = !agreed; agreed = true; try { localStorage.setItem(HELLO, new Date().toISOString()); } catch { } hello.close(); if (first && ready) show(true); };
$('terms').onclick = () => { stop(); welcome(); };
document.querySelectorAll('.share').forEach(b => b.onclick = async () => {
  const word = b.textContent, tell = s => { b.textContent = s; setTimeout(() => b.textContent = word, 2500); };
  if (navigator.share) try { return await navigator.share({ title: 'แผนที่เล่าทริป', text: 'ทำวิดีโอแผนที่เล่าทริปฟรี ไม่ต้องสมัคร', url: SITE }); } catch (e) { if (e.name === 'AbortError') return; }
  try { await navigator.clipboard.writeText(SITE); tell('คัดลอกลิงก์แล้ว'); } catch { tell(SITE); }
});
if (!agreed) welcome();

/* ---------- start ---------- */
face();
async function boot(data) {
  try {
    let S = data?.trip ? data : null; if (!S) try { S = JSON.parse(localStorage.getItem(KEY)); } catch { }
    const get = async u => { const r = await fetch(u); if (!r.ok) throw new Error('โหลดข้อมูลไม่สำเร็จ'); return r; };
    try { globe = new Globe(); } catch { throw new Error('เบราว์เซอร์นี้แสดงแผนที่ 3 มิติไม่ได้ ลองเปิดด้วย Chrome หรือ Safari'); }
    const img = new Image(); img.src = 'tex/flags.png'; const topo = get('data/countries.json').then(r => r.json()), base = globe.loadBase();
    const names = {}; P = (await (await get('data/cities.csv')).text()).split('\n').slice(1).map(l => { const m = l[0] === '"' || l.includes('"') ? l.match(/("[^"]*"|[^,]*)(,|$)/g).map(s => s.replace(/,$/, '').replace(/^"|"$/g, '')) : l.split(','), [en, th, cc, lat, lng] = m; const c = names[cc] ??= norm(country(cc)); return { en, th, cc, lat: +lat, lng: +lng, k1: norm(en), k2: norm(th), k3: c }; });
    if (S?.opt) for (const i of OPT) if (i in S.opt) $(i).type === 'checkbox' ? $(i).checked = S.opt[i] : $(i).value = S.opt[i];
    trip = upgrade(S?.trip) || sample(); if (!S) $('title').value = 'ปีนี้ไปไหนมาบ้าง?'; ready = true; editor(); try { if (localStorage.getItem(KEY + '-hide')) video(false); } catch { } step(location.hash === '#preview' ? 'preview' : 'edit');
    film = new Film(globe, $('out')); film.flags = { img, cc: FLAGS }; film.size(...dims(720)); globe.setTopo(await topo); await Promise.all([base, img.decode().catch(() => { }), ...['500', '600', '700'].map(w => document.fonts.load(w + ' 40px "IBM Plex Sans Thai"', 'กขAB12').catch(() => { }))]);
    const ok = rebuild(); $('make').disabled = $('play').disabled = !ok; if (!ok) { globe.look(film.center || globe.cam.position.clone().set(-.2, .95, .25), 2.6, .2); globe.draw(); film.x.drawImage(globe.canvas, 0, 0, film.w, film.h); $('load').textContent = ''; return; }
    t = film.legs[0].t0; $('load').textContent = ''; paint(); await show(true);
  } catch (e) { $('load').textContent = e.message; console.error(e); }
}
window.app = { get film() { return film; }, get globe() { return globe; }, seek(s) { stop(); t = s; paint(); }, make, get file() { return file; } };
const hot = window.claude?.hot; hot?.ready ? hot.ready(boot) : boot(hot?.data);
