// The 3D world: satellite globe, borders, route ribbons and vehicles.
import * as T from 'three';
import { build, size } from './models.js';
const D = Math.PI / 180;
export const vec = (lat, lng, r = 1) => new T.Vector3(Math.cos(lat * D) * Math.cos(lng * D) * r, Math.cos(lat * D) * Math.sin(lng * D) * r, Math.sin(lat * D) * r);
export const latlng = v => { const n = v.length(); return [Math.asin(v.z / n) / D, Math.atan2(v.y, v.x) / D]; };

export class Globe {
  constructor() {
    this.canvas = document.createElement('canvas');
    const r = this.r = new T.WebGLRenderer({ canvas: this.canvas, antialias: true, powerPreference: 'high-performance' });
    r.outputColorSpace = T.LinearSRGBColorSpace; T.ColorManagement.enabled = false;
    r.setPixelRatio(1); r.setClearColor('#04060b');
    this.scene = new T.Scene();
    this.cam = new T.PerspectiveCamera(36, 9 / 16, .01, 200); this.cam.up.set(0, 0, 1);
    this.sun = new T.DirectionalLight('#fff', 2.5); this.scene.add(this.sun, this.sun.target, new T.AmbientLight('#dfe9ff', 1.5));
    this.blank = new T.DataTexture(new Uint8Array(4), 1, 1); this.blank.needsUpdate = true;
    const H = () => ({ tex: { value: this.blank }, box: { value: new T.Vector4(0, 0, 1, 1) }, a: { value: 0 } });
    this.hl = [H(), H()]; this.base = { value: this.blank }; this.eye = { value: new T.Vector3() };
    this.routes = new T.Group(); this.outline = [new T.Group(), new T.Group()];
    this.scene.add(this.routes, ...this.outline);
    this.vehicles = {}; for (const k in build) { const m = build[k](); m.visible = false; this.scene.add(m); this.vehicles[k] = m; }
    this.patches(); this.sky(); this.res = { value: new T.Vector2(1, 1) }; this.px = { value: 3 };
    this.countries = {}; this.hlCache = {};
  }
  patches() {
    this.tiles = [];
    const vs = `varying vec2 l,g;varying vec3 n,p;attribute vec2 geo;void main(){l=uv;g=geo;n=position;p=position;gl_Position=projectionMatrix*viewMatrix*vec4(position,1.);}`;
    const fs = `uniform sampler2D base,tile,h0,h1;uniform float has,a0,a1;uniform vec4 b0,b1;uniform vec3 eye;varying vec2 l,g;varying vec3 n,p;
      float H(sampler2D t,vec4 b){vec2 q=(g-b.xy)/(b.zw-b.xy);return (q.x<0.||q.y<0.||q.x>1.||q.y>1.)?0.:texture2D(t,q).a;}
      void main(){vec3 c=has>.5?texture2D(tile,l).rgb:texture2D(base,vec2((g.x+180.)/360.,(g.y+90.)/180.)).rgb;
      float m=max(H(h0,b0)*a0,H(h1,b1)*a1);c=mix(c,vec3(.50,.76,.88)*(.62+.55*dot(c,vec3(.33))),.46*m);
      float f=1.-max(dot(normalize(n),normalize(eye-p)),0.);c+=vec3(.16,.38,.75)*pow(f,3.5)*.75;gl_FragColor=vec4(c*1.08,1.);}`;
    const S = 32;
    for (let j = 0; j < 4; j++) for (let i = 0; i < 8; i++) {
      const pos = [], uv = [], geo = [], ix = [];
      for (let y = 0; y <= S; y++) for (let x = 0; x <= S; x++) {
        const lng = -180 + 45 * (i + x / S), lat = 90 - 45 * (j + y / S), v = vec(lat, lng);
        pos.push(v.x, v.y, v.z); uv.push(x / S, 1 - y / S); geo.push(lng, lat);
        if (x < S && y < S) { const a = y * (S + 1) + x, b = a + S + 1; ix.push(a, b, a + 1, b, b + 1, a + 1); }
      }
      const g = new T.BufferGeometry(); g.setIndex(ix);
      g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2)); g.setAttribute('geo', new T.Float32BufferAttribute(geo, 2));
      const [h0, h1] = this.hl, u = { base: this.base, tile: { value: this.blank }, has: { value: 0 }, h0: h0.tex, h1: h1.tex, a0: h0.a, a1: h1.a, b0: h0.box, b1: h1.box, eye: this.eye };
      this.scene.add(new T.Mesh(g, new T.ShaderMaterial({ uniforms: u, vertexShader: vs, fragmentShader: fs })));
      this.tiles.push({ id: j + '_' + i, lat: 67.5 - 45 * j, lng: -157.5 + 45 * i, u });
    }
  }
  sky() {
    const n = 1500, p = new Float32Array(n * 3), c = new Float32Array(n * 3); let s = 7; const R = () => (s = s * 16807 % 2147483647) / 2147483647;
    for (let i = 0; i < n; i++) { const z = R() * 2 - 1, a = R() * 6.283, q = Math.sqrt(1 - z * z), b = .25 + R() ** 4 * .75; p.set([90 * q * Math.cos(a), 90 * q * Math.sin(a), 90 * z], i * 3); c.set([b, b, b * 1.05], i * 3); }
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(p, 3)); g.setAttribute('color', new T.BufferAttribute(c, 3));
    this.stars = new T.Points(g, new T.PointsMaterial({ size: 3, sizeAttenuation: false, vertexColors: true })); this.scene.add(this.stars);
    const a = new T.Mesh(new T.SphereGeometry(1.06, 96, 64), new T.ShaderMaterial({
      side: T.BackSide, transparent: true, depthWrite: false, blending: T.AdditiveBlending, uniforms: { eye: this.eye },
      vertexShader: `varying vec3 p;void main(){p=position;gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);}`,
      fragmentShader: `uniform vec3 eye;varying vec3 p;void main(){vec3 d=normalize(p-eye);float h=length(cross(eye,d));float k=clamp((1.06-h)/.06,0.,1.);gl_FragColor=vec4(vec3(.22,.5,1.)*k*k*k*.7,1.);}`
    })); this.scene.add(a);
  }
  image(url) {
    return new Promise((ok, no) => {
      const im = new Image(); im.onerror = () => no(new Error('โหลดภาพไม่สำเร็จ: ' + url));
      im.onload = () => { const t = new T.Texture(im); t.anisotropy = Math.min(8, this.r.capabilities.getMaxAnisotropy()); t.needsUpdate = true; this.r.initTexture(t); ok(t); }; im.src = url;
    });
  }
  async loadBase() { this.base.value = await this.image('tex/base.jpg'); }
  setTopo(w) {
    const line = (geo, color, op, r) => {
      const p = []; for (const l of geo.coordinates) for (let i = 1; i < l.length; i++) { const a = vec(l[i - 1][1], l[i - 1][0], r), b = vec(l[i][1], l[i][0], r); p.push(a.x, a.y, a.z, b.x, b.y, b.z); }
      const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(p, 3));
      return new T.LineSegments(g, new T.LineBasicMaterial({ color, transparent: true, opacity: op, depthWrite: false }));
    };
    const o = w.objects.countries, tj = window.topojson; this.mkLine = line;
    this.scene.add(line(tj.mesh(w, o, (a, b) => a !== b), '#ffffff', .34, 1.0004), line(tj.mesh(w, o, (a, b) => a === b), '#8fd0ff', .3, 1.0004));
    for (const g of o.geometries) if (g.id) (this.countries[g.id] ||= []).push(...(f => f.type === 'Polygon' ? [f.coordinates] : f.coordinates)(tj.feature(w, g).geometry));
  }
  onLand(lat, lng) {
    this.polys ||= Object.values(this.countries).flat().map(p => { let a = 999, b = 999, c = -999, d = -999; for (const [x, y] of p[0]) { a = Math.min(a, x); b = Math.min(b, y); c = Math.max(c, x); d = Math.max(d, y); } return { r: p[0], a, b, c, d }; });
    for (const { r, a, b, c, d } of this.polys) if (lng >= a && lng <= c && lat >= b && lat <= d) { let ins = false; for (let i = 0, j = r.length - 1; i < r.length; j = i++) if (r[i][1] > lat !== r[j][1] > lat && lng < (r[j][0] - r[i][0]) * (lat - r[i][1]) / (r[j][1] - r[i][1]) + r[i][0]) ins = !ins; if (ins) return true; }
    return false;
  }
  // Country fill: draw the part of the country around the city into a small image.
  country(cc, lat, lng) {
    const key = cc + Math.round(lng / 40); if (this.hlCache[key]) return this.hlCache[key];
    const P = (this.countries[cc] || []).map(p => { const x = p[0].map(c => c[0]), y = p[0].map(c => c[1]); return { p, b: [Math.min(...x), Math.min(...y), Math.max(...x), Math.max(...y)] }; });
    if (!P.length) return null;
    const dist = b => Math.hypot(Math.max(b[0] - lng, 0, lng - b[2]), Math.max(b[1] - lat, 0, lat - b[3])), area = b => (b[2] - b[0]) * (b[3] - b[1]);
    P.sort((a, b) => dist(a.b) - dist(b.b) || area(b.b) - area(a.b));
    const near = P.filter(q => dist(q.b) < 14 || q === P[0]), B = near.reduce((a, { b }) => [Math.min(a[0], b[0]), Math.min(a[1], b[1]), Math.max(a[2], b[2]), Math.max(a[3], b[3])], [999, 999, -999, -999]);
    const pad = .5; B[0] -= pad; B[1] -= pad; B[2] += pad; B[3] += pad;
    const w = B[2] - B[0], h = B[3] - B[1], k = Math.min(1536 / Math.max(w, h), 90), c = document.createElement('canvas'); c.width = Math.max(2, w * k | 0); c.height = Math.max(2, h * k | 0);
    const x = c.getContext('2d'); x.fillStyle = '#fff'; x.beginPath();
    for (const { p } of near) for (const r of p) { r.forEach((q, i) => x[i ? 'lineTo' : 'moveTo']((q[0] - B[0]) / w * c.width, (B[3] - q[1]) / h * c.height)); x.closePath(); }
    x.fill('evenodd');
    const tex = new T.CanvasTexture(c); tex.generateMipmaps = false; tex.minFilter = T.LinearFilter;
    return this.hlCache[key] = { tex, box: new T.Vector4(...B), line: this.mkLine({ coordinates: near.flatMap(q => q.p) }, '#7cc8ff', 1, 1.0006) };
  }
  setHl(i, c, a) {
    const h = this.hl[i], o = this.outline[i]; h.a.value = c ? a : 0; o.visible = !!c && a > .01;
    if (!c) return; h.tex.value = c.tex; h.box.value.copy(c.box);
    if (o.children[0] !== c.line) { o.clear(); o.add(c.line); } c.line.material.opacity = a * .9;
  }
  // Load sharp tiles for the places the camera goes near.
  async loadTiles(ids, onStep) {
    const want = new Set(ids);
    for (const t of this.tiles) if (t.tex && !want.has(t.id)) { t.tex.dispose(); t.tex = null; t.u.has.value = 0; t.u.tile.value = this.blank; }
    const todo = this.tiles.filter(t => want.has(t.id) && !t.tex); let n = 0;
    await Promise.all(todo.map(async t => { try { const x = await this.image(`tex/${t.id}.jpg`); if (t.tex) x.dispose(); else { t.tex = x; t.u.tile.value = x; t.u.has.value = 1; } } catch { } onStep?.(++n, todo.length); }));
  }
  setRoutes(list) { // [{pts:[Vector3], color}]
    for (const m of this.routes.children) { m.geometry.dispose(); m.material.dispose(); } this.routes.clear();
    list.forEach(({ pts, color }) => {
      const a = [], b = [], s = [], ix = [], N = pts.length;
      pts.forEach((p, i) => {
        const q = i < N - 1 ? pts[i + 1] : p.clone().multiplyScalar(2).sub(pts[i - 1]);
        for (const e of [-1, 1]) { a.push(p.x, p.y, p.z); b.push(q.x, q.y, q.z); s.push(e, i / (N - 1)); }
        if (i) { const k = i * 2; ix.push(k - 2, k - 1, k, k - 1, k + 1, k); }
      });
      const g = new T.BufferGeometry(); g.setIndex(ix);
      g.setAttribute('position', new T.Float32BufferAttribute(a, 3)); g.setAttribute('nx', new T.Float32BufferAttribute(b, 3)); g.setAttribute('st', new T.Float32BufferAttribute(s, 2));
      const m = new T.Mesh(g, new T.ShaderMaterial({
        transparent: true, depthWrite: false, side: T.DoubleSide, uniforms: { res: this.res, px: this.px, prog: { value: 0 }, dim: { value: 1 }, col: { value: new T.Color(color) } },
        vertexShader: `attribute vec3 nx;attribute vec2 st;uniform vec2 res;uniform float px;varying vec2 v;void main(){v=st;mat4 M=projectionMatrix*viewMatrix;vec4 a=M*vec4(position,1.),b=M*vec4(nx,1.);vec2 d=(b.xy/b.w-a.xy/a.w)*res;d=length(d)>1e-5?normalize(d):vec2(1.,0.);a.xy+=vec2(-d.y,d.x)*st.x*px/res*a.w;gl_Position=a;}`,
        fragmentShader: `uniform float prog,dim;uniform vec3 col;varying vec2 v;void main(){if(v.y>prog)discard;float e=abs(v.x);float k=smoothstep(1.,.62,e);gl_FragColor=vec4(mix(col*.3,mix(col,vec3(1.),.25),smoothstep(.8,.6,e)),k*dim);}`
      })); m.frustumCulled = false; m.renderOrder = 5; this.routes.add(m);
    });
  }
  resize(w, h) { this.r.setSize(w, h, false); this.cam.aspect = w / h; this.cam.updateProjectionMatrix(); this.res.value.set(w, h); const k = Math.min(w, h) / 1080; this.px.value = Math.max(3, 9.5 * k); this.stars.material.size = Math.max(1.2, 3.2 * k); }
  // target: unit vector; alt: distance in globe radii; tilt in radians
  look(target, alt, tilt) {
    const n = target.clone().normalize(), e = new T.Vector3(-n.y, n.x, 0).normalize(), nor = n.clone().cross(e);
    this.cam.up.copy(nor); this.cam.position.copy(n).addScaledVector(n, alt * Math.cos(tilt)).addScaledVector(nor, -alt * Math.sin(tilt)); this.cam.lookAt(n); this.cam.updateMatrixWorld();
    this.eye.value.copy(this.cam.position); this.sun.target.position.copy(n);
    this.sun.position.copy(n).addScaledVector(n, 2).addScaledVector(e, -1.4).addScaledVector(nor, 1.2); this.sun.target.updateMatrixWorld();
  }
  vehicle(mode, pos, dir, k, leg = 1) {
    for (const m in this.vehicles) this.vehicles[m].visible = m === mode && k > .01; if (!mode) return;
    const o = this.vehicles[mode], up = pos.clone().normalize(), f = dir.clone().addScaledVector(up, -dir.dot(up)).normalize(), l = up.clone().cross(f);
    const seen = this.cam.position.distanceTo(pos) * .105, s = Math.max(seen * .6, Math.min(seen, leg * .5)) * Math.min(1.35, Math.max(1, .8 * this.cam.aspect)) * size[mode] * k * (this.cam.aspect < 1 ? 1 : 1.1);
    o.matrixAutoUpdate = false; o.matrix.makeBasis(f, l, up).scale(new T.Vector3(s, s, s)).setPosition(pos.clone().addScaledVector(up, mode === 'plane' ? s * .05 : .0008)); o.matrixWorldNeedsUpdate = true;
  }
  project(v, w, h) { // null when behind the globe
    if (v.clone().normalize().dot(this.cam.position) < 1.002) return null;
    const p = v.clone().project(this.cam); return [(p.x + 1) / 2 * w, (1 - p.y) / 2 * h];
  }
  draw() { this.r.render(this.scene, this.cam); }
}
