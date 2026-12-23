// Low-poly vehicles, drawn from simple shapes. Forward is +X, up is +Z, length about 1.
import * as T from 'three';
const mat = (c, o = {}) => new T.MeshLambertMaterial({ color: c, side: T.DoubleSide, ...o });
const white = mat('#f4f6f8'), grey = mat('#aeb8c2'), dark = mat('#26323e'), glass = mat('#3b5870');
const box = (l, w, h, x, y, z, m) => { const b = new T.Mesh(new T.BoxGeometry(l, w, h), m); b.position.set(x, y, z); return b; };
const flat = (pts, h, z, m) => { // polygon seen from above, given thickness h
  const g = new T.ExtrudeGeometry(new T.Shape(pts.map(p => new T.Vector2(...p))), { depth: h, bevelEnabled: false });
  const b = new T.Mesh(g, m); b.position.z = z; return b;
};
const both = (pts, ...r) => [flat(pts, ...r), flat(pts.map(([x, y]) => [x, -y]), ...r)];
const group = (...k) => { const g = new T.Group(); g.add(...k.flat()); return g; };

function plane() {
  const prof = [[-.52, .004], [-.42, .025], [-.25, .05], [0, .056], [.3, .056], [.4, .047], [.47, .028], [.5, .002]];
  const body = new T.Mesh(new T.LatheGeometry(prof.map(([y, r]) => new T.Vector2(r, y)), 18), white);
  body.rotation.z = -Math.PI / 2;
  const eng = s => { const e = new T.Mesh(new T.CylinderGeometry(.027, .021, .12, 12), grey); e.rotation.z = -Math.PI / 2; e.position.set(.1, s * .19, -.035); return e; };
  const fin = new T.Mesh(new T.ExtrudeGeometry(new T.Shape([[-.36, .03], [-.47, .2], [-.53, .2], [-.5, .02]].map(p => new T.Vector2(...p))), { depth: .014, bevelEnabled: false }), mat('#2f7fe0'));
  fin.rotation.x = Math.PI / 2; fin.position.y = .007;
  return group(body, both([[.15, .04], [-.16, .5], [-.23, .5], [-.09, .04]], .014, -.02, white), both([[-.39, .02], [-.49, .19], [-.54, .19], [-.49, .02]], .012, .015, white), eng(1), eng(-1), fin, box(.035, .06, .02, .43, 0, .03, dark));
}
function car() {
  const red = mat('#e8412f');
  const wheels = [[.27, .2], [.27, -.2], [-.27, .2], [-.27, -.2]].map(([x, y]) => box(.17, .07, .15, x, y, .07, dark));
  return group(box(.92, .4, .17, 0, 0, .17, red), box(.48, .36, .15, -.05, 0, .32, glass), box(.34, .33, .03, -.06, 0, .405, red), box(.03, .3, .06, .46, 0, .19, mat('#fff3c4')), wheels);
}
function bus() {
  const w = [[.32, .15], [.32, -.15], [-.3, .15], [-.3, -.15]].map(([x, y]) => box(.15, .05, .13, x, y, .06, dark));
  return group(box(1, .3, .15, 0, 0, .13, mat('#1b87e0')), box(.98, .305, .11, 0, 0, .25, glass), box(1, .3, .06, 0, 0, .33, white), box(.3, .18, .04, -.18, 0, .38, grey), box(.14, .14, .03, .25, 0, .375, grey), w);
}
function train() {
  const st = mat('#1fa36b'), car = x => group(box(.36, .2, .19, x, 0, .13, white), box(.361, .204, .045, x, 0, .09, st), box(.33, .206, .05, x, 0, .165, glass), box(.2, .09, .02, x, 0, .235, grey));
  const nose = flat([[.58, -.1], [.76, -.055], [.8, 0], [.76, .055], [.58, .1]], .17, .035, white);
  return group(car(-.38), car(0), car(.38), box(.1, .205, .045, .61, 0, .09, st), box(.07, .15, .03, .65, 0, .2, glass), nose);
}
function ship() {
  const hull = [[-.48, -.15], [-.5, 0], [-.48, .15], [.15, .17], [.38, .1], [.54, 0], [.38, -.1], [.15, -.17]];
  return group(flat(hull, .1, 0, mat('#143a63')), flat(hull.map(([x, y]) => [x * .97, y * .93]), .03, .1, mat('#c98f58')), box(.56, .2, .08, -.12, 0, .17, white), box(.5, .206, .025, -.12, 0, .175, glass), box(.36, .16, .07, -.13, 0, .24, white), box(.1, .09, .11, -.2, 0, .31, mat('#e8412f')));
}
export const build = { plane, car, bus, train, ship };
export const size = { plane: .95, car: .5, bus: .64, train: .8, ship: .74 };
