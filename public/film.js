// Turns a trip into a timeline, and draws any moment of it. Same time in, same picture out,
// so the preview and the exported file match.
import * as T from 'three';
import { vec, latlng } from './globe.js';
export const PALETTE = ['#ff7a6b', '#6bdcff', '#ffd95a', '#8df07f', '#e29bff', '#ffa94d', '#7ea8ff', '#ff8fc4', '#58e6c0', '#f4f7a1'];
const ease = x => x < 0 ? 0 : x > 1 ? 1 : x * x * x * (x * (6 * x - 15) + 10), cl = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), mix = (a, b, t) => a + (b - a) * t;
const KM = 6371.0088, FONT = '"IBM Plex Sans Thai",sans-serif';
export const TRANSFER = { plane: 'ต่อเครื่อง', car: 'แวะพัก', bus: 'ต่อรถ', train: 'ต่อรถไฟ', ship: 'ต่อเรือ' };
export const same = (a, b) => !!a && !!b && a.lat === b.lat && a.lng === b.lng;
export const km = (a, b) => vec(a.lat, a.lng).angleTo(vec(b.lat, b.lng)) * KM;
const slerp = (a, b, t) => { const w = a.angleTo(b); if (w < 1e-6) return a.clone(); const s = Math.sin(w); return a.clone().multiplyScalar(Math.sin((1 - t) * w) / s).addScaledVector(b, Math.sin(t * w) / s).normalize(); };
const regions = new Intl.DisplayNames(['th'], { type: 'region' });
export const country = cc => { try { return cc ? regions.of(cc) : ''; } catch { return cc; } };

export class Film {
  constructor(globe, out) { this.g = globe; this.out = out; this.x = out.getContext('2d'); this.legs = []; this.total = 1; }
  size(w, h) { if (this.out.width !== w || this.out.height !== h) { this.out.width = w; this.out.height = h; } this.g.resize(w, h); this.w = w; this.h = h; }

  build(trip, o) {
    this.o = o; const asp = o.w / o.h, tan = .325, seen = {}; this.asp = asp;
    // chain the trips; where one does not start at the last arrival, the camera glides across a "gap"
    const chain = []; let at0 = null; trip.legs.forEach((l, no) => {
      if (at0 && !same(at0, l.from)) chain.push({ mode: 'gap', to: l.from, no });
      const via = (l.via || []).map(p => ({ ...p, via: TRANSFER[l.mode] })), add = (list, back) => list.forEach(to => chain.push({ mode: l.mode, to, no, back }));
      add([...via, l.to], false); if (l.round) add([...via.slice().reverse(), l.from], true); at0 = l.round ? l.from : l.to;
    });
    const S = this.stops = [trip.legs[0].from, ...chain.map(l => l.to)].map(p => ({ ...p, v: vec(p.lat, p.lng), label: p.name || p.th || p.en }));
    this.legs = chain.map((l, i) => {
      const a = S[i], b = S[i + 1], d = a.v.angleTo(b.v), air = l.mode === 'plane';
      const key = [a, b].map(p => p.lat + ',' + p.lng).sort().join('|'), nth = seen[key] = (seen[key] ?? -1) + 1;
      // lines bow sideways a little, and repeat trips fan out
      const fwd = a.lat + a.lng < b.lat + b.lng ? 1 : -1, bow0 = (air ? .03 + .045 * Math.ceil(nth / 2) * (nth % 2 ? -1 : 1) : (i % 2 ? .07 : -.07) * (1 + nth * .5)) * fwd * Math.min(d, 1);
      const rise = air ? .2 * d / (1 + .35 * d) : 0, side = a.v.clone().cross(b.v).normalize(), pts = [];
      // near the poles the path is pulled south, so the camera can follow without spinning
      let top = 0; for (let j = 1; j < 20; j++) top = Math.max(top, Math.abs(latlng(slerp(a.v, b.v, j / 20))[0]));
      const polar = top > 66 && Math.max(Math.abs(a.lat), Math.abs(b.lat)) < 62, dl = ((b.lng - a.lng + 540) % 360) - 180, my = (a.lat + b.lat) / 2, peak = (my < 0 ? -57 : 57) - my;
      const path = t => polar ? vec(mix(a.lat, b.lat, t) + peak * Math.sin(Math.PI * t), a.lng + dl * t) : slerp(a.v, b.v, t);
      // roads wander: a few layered waves, calmer for trains, none for planes and ships
      const amp = { car: 1, bus: 1, train: .45 }[l.mode] || 0, road = Math.min(d, .3) * amp, n = cl(2 + d * 22, 2, 8), sd = i * 2.4 + a.lng + b.lat;
      // roads and rails bend whichever way keeps them on land
      let bow = bow0; if (amp && d < .6) {
        const sd1 = a.v.clone().cross(b.v).normalize(), sea = q => { let n = 0; for (let j = 1; j < 40; j++) { const t = j / 40, [la, ln] = latlng(slerp(a.v, b.v, t).addScaledVector(sd1, q * Math.sin(Math.PI * t))); if (!this.g.onLand(la, ln)) n++; } return n; };
        let best = 1e9; for (const f of [0, .04, .08, .12, .16, .2, .25, .3]) for (const e of [1, -1]) { const q = f * e * d, c = sea(q) + f * 6 + (Math.sign(q) === Math.sign(bow0) ? 0 : .1); if (c < best) { best = c; bow = q; } }
        bow += bow0 * .12 * nth;
      }
      const wig = t => road && road * cl(Math.min(t, 1 - t) * 9) * (.024 * Math.sin(6.283 * n * t + sd) + .013 * Math.sin(6.283 * n * 2.3 * t + sd * 1.7) + (amp < 1 ? 0 : .007 * Math.sin(6.283 * n * 4.9 * t + sd * 2.9)));
      const at = t => { const k = Math.sin(Math.PI * t); return path(t).addScaledVector(side, bow * k + wig(t)).normalize().multiplyScalar(1.001 + rise * k); };
      const N = road ? 360 : 120; for (let j = 0; j <= N; j++) pts.push(at(j / N));
      // how high the camera must be to follow this leg
      let dx = Math.abs(a.lng - b.lng); dx = Math.min(dx, 360 - dx) * Math.PI / 180 * Math.cos((a.lat + b.lat) / 2 * Math.PI / 180); const dy = Math.abs(a.lat - b.lat) * Math.PI / 180;
      const mid = cl(.95 * Math.max(dx / (2 * tan * asp), dy / (2 * tan * .8), d * .8), .15, 2.5);
      return { ...l, i, a, b, d, km: d * KM, pts, at, mid, path, color: o.color === 'multi' ? PALETTE[l.no % PALETTE.length] : o.color };
    });
    const L = this.legs; S.forEach((s, i) => { const m = [L[i - 1]?.mid, L[i]?.mid].filter(Boolean); s.alt = cl(.62 * Math.min(...m, 1.6), .15, 1); });
    const k = 1 / o.speed; let t = this.intro = (o.title ? 2.2 : 1.5) * Math.sqrt(k);
    for (const l of L) { l.t0 = t; l.t1 = t += (1.25 + .75 * Math.log2(1 + l.d * 6)) * k; t += (l.b.via ? .4 : .6) * k; l.t2 = t; }
    this.outro = t; this.total = t + 1.6 + (o.stats ? 2.9 : 1.6);
    // totals
    const uniq = new Map(); S.forEach((s, i) => { const q = s.lat + ',' + s.lng, u = uniq.get(q); if (u) { u.n++; u.real ||= !s.via; } else uniq.set(q, { ...s, via: '', real: !s.via, n: 1, first: i }); });
    this.places = [...uniq.values()]; const cs = new Set(S.filter(s => !s.via).map(s => s.cc).filter(c => c && c !== 'AQ'));
    this.sum = [[this.places.filter(p => p.real).length, 'สถานที่'], [L.filter(l => l.mode === 'plane').length, 'เที่ยวบิน'], [cs.size, 'ประเทศ'], [Math.round(L.reduce((s, l) => s + (l.mode === 'gap' ? 0 : l.km), 0)), 'กม.']];
    const c = this.places.reduce((v, p) => v.add(p.v), new T.Vector3()); if (c.length() < .15) c.copy(S[0].v); const [la, ln] = latlng(c); this.center = vec(cl(la, -45, 45), ln);
    this.wide = 1 / Math.sin(Math.atan(tan * Math.min(asp, 1) * .86)) - 1;
    this.g.setRoutes(L.map(l => ({ pts: l.pts, color: l.color })));
    if (this.g.mkLine) S.forEach(s => s.land = this.g.country(s.cc, s.lat, s.lng));
  }

  // tiles worth sharpening, most useful first
  tiles(max) {
    const sc = {}; const add = (la, ln, alt) => {
      if (alt > 1.1) return; for (const t of this.g.tiles) {
        const dy = Math.max(0, Math.abs(la + alt * 10 - t.lat) - 22.5), dl = Math.abs(((ln - t.lng + 540) % 360) - 180), dx = Math.max(0, dl - 22.5) * Math.cos(la * Math.PI / 180);
        if (dy < alt * 30 && dx < alt * 30 * Math.max(.6, this.asp)) sc[t.id] = (sc[t.id] || 0) + 1 / (alt + Math.hypot(dx, dy) / 30);
      }
    };
    for (const s of this.stops) add(s.lat, s.lng, s.alt); for (const l of this.legs) for (const q of [.25, .5, .75]) add(...latlng(l.at(q)), l.mid);
    return Object.entries(sc).sort((a, b) => b[1] - a[1]).slice(0, max).map(e => e[0]);
  }

  camera(t) {
    const S = this.stops, L = this.legs, tilt = a => mix(.72, .3, cl((a - .27) / 1.8));
    if (t < this.intro) { const p = ease(t / this.intro), alt = Math.exp(mix(Math.log(2.3), Math.log(S[0].alt), p)); return [S[0].v, alt, tilt(alt)]; }
    if (t >= this.outro || !L.length) {
      const p = ease((t - this.outro) / 1.6), s = S.at(-1), v = slerp(s.v, this.center, p), alt = Math.exp(mix(Math.log(s.alt), Math.log(this.wide), p));
      const spin = (t - this.outro) * .035 * p; return [v.applyAxisAngle(new T.Vector3(0, 0, 1), spin), alt, tilt(s.alt) * (1 - p)];
    }
    const l = L.find(l => t < l.t2), p = ease((t - l.t0) / (l.t1 - l.t0)), base = mix(Math.log(l.a.alt), Math.log(l.b.alt), p);
    const up = Math.max(0, Math.log(l.mid) - (Math.log(l.a.alt) + Math.log(l.b.alt)) / 2), alt = Math.exp(base + up * Math.sin(Math.PI * p) ** .8);
    const v = l.path(p);
    return [v, alt, tilt(alt)];
  }

  draw(t) {
    const g = this.g, L = this.legs, S = this.stops, { x, w, h, o } = this, u = Math.min(w, h) / 1080; t = cl(t, 0, this.total);
    g.look(...this.camera(t));
    let cur = null, landed = 0; const fin = ease((t - this.outro) / 1.6);
    L.forEach((l, i) => {
      const m = g.routes.children[i], p = t < l.t0 ? 0 : ease((t - l.t0) / (l.t1 - l.t0)); l.p = p; m.visible = p > 0 && l.mode !== 'gap'; m.material.uniforms.prog.value = p; if (p >= 1) landed = i + 1; if (t >= l.t0 && t < l.t1) cur = l;
    });
    if (cur && cur.mode !== 'gap') { const p = cl(cur.p, .0005, .9995), a = cur.at(p), e = cur.mode === 'plane' || cur.mode === 'ship' ? .004 : .014, b = cur.at(Math.min(1, p + e)), c = cur.at(Math.max(0, p - e)); g.vehicle(cur.mode, a, b.sub(c), cl((t - cur.t0) / .3) * cl((cur.t1 - t) / .22), cur.d); } else g.vehicle(null);
    // country fill: glows on arrival, fades as the next leg gets going
    const here = S[landed], since = landed ? t - L[landed - 1].t1 : t - this.intro * .45, next = S[landed + 1];
    let a0 = o.hl && !here.via ? cl(since / .5) * (1 - fin) : 0, a1 = 0; if (landed && L[landed - 1].a.cc === here.cc && !L[landed - 1].a.via && !here.via && o.hl) a0 = 1 - fin;
    if (cur && cur.b.cc !== cur.a.cc) a0 *= 1 - cl((cur.p - .15) / .3); g.setHl(0, here.land, a0); g.setHl(1, null, a1);
    g.draw(); x.globalAlpha = 1; x.drawImage(g.canvas, 0, 0, w, h);

    // dots and arrival rings
    const dot = (s, k) => { const p = g.project(s.v, w, h); if (!p || k <= 0) return; x.globalAlpha = k; x.beginPath(); x.arc(...p, 7 * u, 0, 7); x.fillStyle = '#fff'; x.fill(); x.lineWidth = 3 * u; x.strokeStyle = '#0a62c4'; x.stroke(); };
    this.places.forEach(s => dot(s, s.first <= landed ? 1 : cur?.b.first === s.first ? 1 : 0)); if (cur) dot(cur.b, cl((t - cur.t0) / .4));
    const ring = (s, q) => { const p = q > 0 && q < 1 && g.project(s.v, w, h); if (!p) return; x.globalAlpha = (1 - q) ** 1.2; x.lineWidth = 6 * u * (1 - q * .6); x.strokeStyle = '#fff'; x.beginPath(); x.arc(...p, (12 + 62 * (1 - (1 - q) ** 2)) * u, 0, 7); x.stroke(); };
    if (landed) ring(here, (t - L[landed - 1].t1) / .8); else ring(here, (t - this.intro * .55) / .8);

    // city labels
    if (fin < 1) {
      const vis = 1 - fin * 2; if (cur) { this.tag(cur.a, 34, vis * (1 - cl((cur.p - .45) / .25)), null, cur.b); this.tag(cur.b, 34, cl((t - cur.t0 - .15) / .35)); }
      else this.tag(here, 38, vis * (landed ? 1 : cl((t - this.intro * .35) / .4)));
    }
    if (fin > .5) { const used = []; [...this.places].sort((a, b) => b.real - a.real || b.n - a.n).forEach(p => this.tag(p, 25, (fin - .5) * 2, used)); }

    // country name near the bottom when a new country starts
    const isNew = !landed || S[landed - 1].cc !== here.cc, nm = country(here.cc);
    if (isNew && !here.via && nm && nm !== here.label && fin < .2) { const k = cl(since / .35) * (1 - fin * 5) * (cur ? 1 - cl((t - cur.t0) / .5) : 1); this.caption(here.cc, nm, k); }
    if (o.title && t < this.intro + .3) this.big(o.title, cl(t / .3) * cl((this.intro + .3 - t) / .5));
    if (o.stats && fin > .6) this.totals(ease((t - this.outro - 1.2) / 1.1));
    x.globalAlpha = 1;
  }
  flag(cc, X, Y, W) { const i = this.flags.cc.indexOf(cc); if (i < 0) return false; this.x.drawImage(this.flags.img, i % 16 * 96, (i / 16 | 0) * 72, 96, 72, X, Y, W, W * .75); return true; }
  tag(s, px, a, used, other) {
    if (a <= 0) return; const { x, w, h } = this, u = Math.min(w, h) / 1080, p = this.g.project(s.v, w, h); if (!p) return; const f = px * u * (w > h ? .95 : 1.12);
    x.font = `600 ${f}px ${FONT}`; const text = s.via && !used ? `${s.label} · ${s.via}` : s.label, has = this.flags.cc.includes(s.cc), fw = has ? f * 1.18 : 0, gap = has ? f * .34 : 0, tw = x.measureText(text).width, W = tw + fw + gap + f * .8, H = f * 1.62;
    let X = p[0] - W / 2, Y = p[1] - H - 20 * u;
    if (!used) { a *= cl((Math.min(p[0], w - p[0]) + 10 * u) / (50 * u)); if (a <= 0) return; X = cl(X, 14 * u, w - W - 14 * u); }
    const q = other && this.g.project(other.v, w, h); if (q && Math.abs(q[0] - p[0]) < W * 1.1 && q[1] <= p[1] + H && p[1] - q[1] < H * 1.6) Y = p[1] + 20 * u; // sit below when the next city is just above
    if (used) { if (p[0] < 0 || p[0] > w || p[1] < 0 || p[1] > h * .76) return; X = cl(X, 8 * u, w - W - 8 * u); if (used.some(r => X < r[0] + r[2] && X + W > r[0] && Y < r[1] + r[3] && Y + H > r[1])) return; used.push([X, Y, W, H]); }
    x.globalAlpha = a; x.fillStyle = 'rgba(8,16,28,.62)'; x.beginPath(); x.roundRect(X, Y, W, H, 9 * u); x.fill();
    if (has) this.flag(s.cc, X + f * .4, Y + (H - fw * .75) / 2, fw);
    x.fillStyle = '#fff'; x.textAlign = 'left'; x.textBaseline = 'alphabetic'; x.fillText(text, X + f * .4 + fw + gap, Y + H * .67);
  }
  caption(cc, name, a) {
    if (a <= 0) return; const { x, w, h } = this, u = Math.min(w, h) / 1080, f = 62 * u; x.font = `700 ${f}px ${FONT}`; const fw = f * 1.15, W = x.measureText(name).width + fw + f * .35, X = (w - W) / 2, Y = h * .845;
    x.globalAlpha = a; x.shadowColor = 'rgba(0,0,0,.75)'; x.shadowBlur = 16 * u; this.flag(cc, X, Y - f * .72, fw); x.fillStyle = '#fff'; x.textAlign = 'left'; x.fillText(name, X + fw + f * .35, Y); x.shadowBlur = 0;
  }
  big(s, a) {
    if (a <= 0) return; const { x, w, h } = this, u = Math.min(w, h) / 1080; let f = 84 * u; x.font = `700 ${f}px ${FONT}`; const m = x.measureText(s).width; if (m > w * .88) { f *= w * .88 / m; x.font = `700 ${f}px ${FONT}`; }
    x.globalAlpha = a; x.textAlign = 'center'; x.shadowColor = 'rgba(0,0,0,.8)'; x.shadowBlur = 22 * u; x.fillStyle = '#fff'; x.fillText(s, w / 2, h * .2); x.shadowBlur = 0;
  }
  totals(k) {
    if (k <= 0) return; const { x, w, h } = this, u = Math.min(w, h) / 1080, W = Math.min(w * .92, 1000 * u), X = (w - W) / 2, port = h > w * 1.2, Y = h * (port ? .855 : .9), col = [.2, .24, .22, .34];
    if (!port) { const g = x.createLinearGradient(0, h * .72, 0, h); g.addColorStop(0, 'rgba(4,6,11,0)'); g.addColorStop(.5, 'rgba(4,6,11,.85)'); x.globalAlpha = k; x.fillStyle = g; x.fillRect(0, h * .72, w, h * .28); }
    x.globalAlpha = cl(k * 2); x.textAlign = 'center'; x.fillStyle = '#fff'; let c = X;
    this.sum.forEach(([n, l], i) => { const m = c + col[i] * W / 2; c += col[i] * W; x.font = `700 ${72 * u}px ${FONT}`; x.fillText(Math.round(n * k).toLocaleString('en-US'), m, Y); x.font = `500 ${32 * u}px ${FONT}`; x.fillText(l, m, Y + 50 * u); });
  }
}
