/**
 * Folder: a tabbed folder standing ajar, three sheets inside,
 * seen from the front and a little above, so its opening shows as depth.
 * How high the pointer is sets how far the front tips open; where it is along
 * the folder picks a sheet, which straightens and rises highest, the others
 * less, staggered outwards from it. The slider is how far the front opens at
 * most, in degrees.
 *
 * The pattern: scrub and pick. A spring for the opening, tweens for the
 * choice, and a hit test on the resting plane of the sheets, which never moves.
 */
import {
  Cam, clamp, fillet, fit, hull, lerp, open, poly, proj, rad, rrect, run, seg,
  spring, stepS, tdone, tset, tval, tween, disposer, mk, pointer, put, register, solid,
  type Figure, type Point, type Point3, type Ring, type Tween,
} from "./engine";

// The folder: W wide, its back H tall and its tab TAB more, its front F tall, D deep at the foot, boards TK thick.
const W = 112, H = 84, F = 60, D = 9, TAB = 12, TK = 2;
// RISE and the range's far end are set so the front always covers the sheets' feet.
const BACK = -10, AJAR = 10, RISE = 24, STEP = 45;
// The sheets, left to right: middle, width, height, tilt in degrees, and depth in the folder, 0 at the back.
interface Sheet { u: number; w: number; h: number; tilt: number; deep: number }
const SHEETS: Sheet[] = [
  { u: 34, w: 52, h: 73, tilt: 5, deep: 0.45 },
  { u: 56, w: 54, h: 80, tilt: -1, deep: 0.2 },
  { u: 78, w: 52, h: 70, tilt: -5, deep: 0.65 },
];

/** A board or sheet hinged at depth y and leaning th degrees: takes (along, up, out of its face) to the world. */
function plane(y: number, th: number) {
  const s = Math.sin(rad(th)), c = Math.cos(rad(th));
  return (u: number, v: number, n = 0): Point3 => [u, y + v * s + n * c, v * c - n * s];
}

/** Where sheet q stands with the front at th degrees: raised by `lift`, its tilt eased out by `pick`, 0 to 1. */
function sheet(q: Sheet, th: number, lift: number, pick: number) {
  const at = plane(lerp(1, D - TK - 1, q.deep), lerp(BACK, th, q.deep)), a = rad(q.tilt * (1 - pick * 0.7));
  return (u: number, v: number) => at(q.u + u * Math.cos(a) - v * Math.sin(a), v * Math.cos(a) + u * Math.sin(a) + 1 + lift);
}

interface Drawn extends Sheet { w1: Tween; ring: Ring; face: SVGPathElement; head: SVGPathElement; text: SVGPathElement }

const mount: Figure["mount"] = ({ stage, svg, read }, value) => {
  const bag = disposer();
  let most = value, act = -1;

  // Fitted to the folder at its widest, every sheet up, so no pose leaves the frame.
  const C = Cam(0, 0.3, 2.3), wide = plane(D, 42);
  fit(C, [[0, 0, 0], [W, D, 0], wide(0, F), wide(W, F), plane(0, BACK)(W, H + TAB),
    ...SHEETS.flatMap((q) => [-1, 1].map((k) => sheet(q, 42, RISE, 1)((k * q.w) / 2, q.h)))], 200, 164);
  const P = proj(C);

  const g = mk("g", {}, svg);
  const line = (cls: string, d = "", to: Element = g) => mk("path", { d, class: cls }, to);

  // the back board, which never moves: its tab with sloping shoulders, and the label on the tab, bright at rest
  const back = plane(0, BACK), B0 = (n: number) => (p: Point) => P(...back(p[0], p[1], n));
  const tabbed = fillet([[0, 0], [W, 0], [W, H], [105, H], [94, H + TAB], [64, H + TAB], [53, H], [0, H]], [7, 7, 7, 6, 6, 6, 6, 6], 10);
  line("sil", poly(tabbed.map(B0(0))));
  const label = line("nf hi", poly(rrect(69, H + 2.5, 89, H + 7.5, 2.5, 8).map((q) => B0(0)([q.u, q.v]))));

  // the sheets, the deepest first, then the front board over them
  const sheets: Drawn[] = [];
  for (const q of [...SHEETS].sort((a, b) => a.deep - b.deep)) {
    const to = mk("g", {}, g);
    sheets[SHEETS.indexOf(q)] = {
      ...q, w1: tween(0), ring: rrect(-q.w / 2, 0, q.w / 2, q.h, 4, 8),
      face: line("sil", "", to), head: line("nf", "", to), text: line("nf lo", "", to),
    };
  }
  const lid = solid(g), board = rrect(0, 0, W, F, 7, 10), rim = rrect(1.4, 1.4, W - 1.4, F - 1.4, 5.6, 10);
  const shown = run(rim, (q) => q.nv > 0.01);

  function draw(o: number, now: number) {
    const th = lerp(AJAR, most, o), at = plane(D, th), lay = (n: number) => (q: { u: number; v: number }) => P(...at(q.u, q.v, n));
    put(lid, { sil: poly(hull(board.map(lay(0)).concat(board.map(lay(-TK))))), crease: open(shown.map(lay(0))) });
    for (const q of sheets) {
      const pick = tval(q.w1, now), on = sheet(q, th, RISE * o * (0.25 + 0.75 * pick), pick), p = (u: number, v: number) => P(...on(u, v));
      const l = 7 - q.w / 2, rule = (v: number, r: number) => seg(p(l, q.h - v), p(r, q.h - v));
      q.face.setAttribute("d", poly(q.ring.map((k) => p(k.u, k.v))));
      q.head.setAttribute("d", rule(10, 6));
      q.text.setAttribute("d", rule(18, -l) + rule(24.5, -l - 5) + rule(31, -l) + rule(37.5, -l - 9));
    }
  }

  // Two clocks: a spring for how far open, a tween per sheet for which.
  const ajar = spring(0);
  const B = register(stage, (dt, now) => {
    const moving = stepS(ajar, dt);
    draw(ajar.x, now);
    return moving || sheets.some((q) => !tdone(q.w1, now));
  });
  bag.add(B.unregister);

  // The pointer on the sheets' resting plane: (along, up), the inverse of P there.
  const o = P(0, D / 2, 0), a = P(1, D / 2, 0), b = P(0, D / 2, 1);
  const ax = a[0] - o[0], ay = a[1] - o[1], by = b[1] - o[1];
  function hit([x, y]: Point): Point | null {
    const u = (x - o[0]) / ax, v = (y - o[1] - u * ay) / by;
    return u < -6 || u > W + 6 || v < -8 || v > H + 24 ? null : [u, v];
  }

  function aim(p: Point | null) {
    const at = p && hit(p), was = act;
    act = at ? SHEETS.reduce((n, q, i) => (Math.abs(q.u - at[0]) < Math.abs(SHEETS[n].u - at[0]) ? i : n), 0) : -1;
    ajar.t = at ? lerp(0.3, 1, clamp(at[1] / H, 0, 1)) : 0;
    if (act !== was) {
      const now = performance.now(), from = act < 0 ? was : act;
      sheets.forEach((q, i) => {
        // Neighbours follow the one chosen, by half and then by nothing.
        tset(q.w1, act < 0 ? 0 : Math.max(0, 1 - Math.abs(i - act) * 0.6), now, Math.abs(i - from) * STEP);
        q.face.classList.toggle("hi", i === act);
        q.head.classList.toggle("hi", i === act);
      });
      label.classList.toggle("hi", act < 0);
      read(act < 0 ? "rest" : `sheet ${act + 1}`);
    }
    B.wake();
  }

  bag.add(pointer(stage, { move: aim, leave: () => aim(null) }));
  bag.add(() => svg.replaceChildren());

  return {
    set: (v) => { most = v; B.wake(); },
    destroy: bag.dispose,
  };
};

export const folder: Figure = {
  name: "folder",
  means: "A folder left ajar: reach higher and it opens further, and the sheet under the pointer comes up to meet you.",
  range: [20, 31, 42],
  tour: [[149, 210], [200, 150], [251, 90], null],
  mount,
};
