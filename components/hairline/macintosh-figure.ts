/**
 * Macintosh: the 1984 machine, whole, with a screen of 130 dots. The pointer
 * is a brush on the glass: it lights the dots it passes, and they fade behind
 * it. At rest the screen smiles; the smile gives way to the brush, and comes
 * back once the paint has dimmed. The slider is the afterglow, in seconds.
 *
 * The pattern: paint and decay. The glass never moves, so the hit test is the
 * pointer put back on its plane.
 */
import {
  Cam, clamp, facing, fit, lerp, open, poly, prism, proj, reducedMotion, rings, rrect, seg,
  tdone, tset, tval, tween, disposer, mk, pointer, put, reflect, register, solid,
  type Figure, type Point, type Tween,
} from "./engine";

// The case: front W wide and H tall, on a foot set in by IN. The front is the plane y = D.
const W = 72, D = 60, H = 100, FOOT = 11, IN = 2.5;
type Box = [number, number, number, number];
// The screen: an opening in the front, and the glass set back behind it.
const OPEN: Box = [7, 46, 65, 94], GLASS: Box = [9, 50, 60, 90], BACK = 2.6;
// The dots, and the brush's radius in dots.
const NX = 13, NY = 10, GAP = 3.6, U0 = 34.5 - 6 * GAP, V0 = 70 + 4.5 * GAP, BRUSH = 3;
const SMILE = new Set(["4,2", "4,3", "8,2", "8,3", "3,6", "4,7", "5,7", "6,7", "7,7", "8,7", "9,6"]);

interface Dot { i: number; j: number; face: boolean; e: number; s: Tween; el: SVGCircleElement; drawn: number }

const mount: Figure["mount"] = ({ stage, svg, read }, value) => {
  const bag = disposer();
  let glow = value, at: Point | null = null;

  const C = Cam(45, 0.5, 1.84);
  fit(C, [[0, D, 0], [W, 0, 0], [W, D, 0], [0, 0, H]], 200, 164);
  const P = proj(C), front = facing(C);
  const F = (u: number, v: number) => P(u, D, v), G = (u: number, v: number) => P(u, D - BACK, v);
  const g = mk("g", {}, svg);
  const line = (d: string, cls: string) => mk("path", { d, class: cls }, g);

  // the foot, then the case standing over it
  const [fr, fi] = rings(IN, IN, W - IN, D - IN, 3, 1.4), [cr, ci] = rings(0, 0, W, D, 4, 1.8);
  reflect(svg, g, P, front, fr, 0, 12);
  put(solid(g), prism(P, front, fr, fi, 0, FOOT));
  put(solid(g), prism(P, front, cr, ci, FOOT, H));

  // the seam where the front meets the rear case, up the side and over the top
  const ys = D - 11;
  line(open([P(W, ys, FOOT), P(W, ys, H - 2), P(W - 0.6, ys, H - 0.6), P(W - 2, ys, H), P(0, ys, H)]), "nf lo");
  // vents: slats on the side, high at the back, and across the top
  line([0, 1, 2, 3].map((k) => seg(P(W, 7, H - 8 - k * 3.4), P(W, 27, H - 8 - k * 3.4))).join(""), "nf lo");
  line([0, 1, 2, 3].map((k) => seg(P(12, 8 + k * 4, H), P(W - 12, 8 + k * 4, H))).join(""), "nf lo");

  // the screen
  line(poly(rrect(...OPEN, 5, 6).map((q) => F(q.u, q.v))), "nf");
  line(poly(rrect(...GLASS, 5, 6).map((q) => G(q.u, q.v))), "sil");
  // the thumb notch, and the disk slot across it
  line(poly(rrect(47, 24, 57.5, 33, 1.8, 5).map((q) => F(q.u, q.v))), "nf lo");
  line(poly(rrect(30, 27.2, 61, 29.8, 1.3, 5).map((q) => F(q.u, q.v))), "");

  const dots: Dot[] = [];
  for (let j = 0; j < NY; j++) for (let i = 0; i < NX; i++) {
    const [cx, cy] = G(U0 + i * GAP, V0 - j * GAP), face = SMILE.has(i + "," + j);
    dots.push({ i, j, face, e: 0, s: tween(face ? 1 : 0), el: mk("circle", { cx, cy, r: 1, class: "dot off" }, g), drawn: NaN });
  }

  // The pointer on the glass, in dots: the inverse of G, whose two axes are u and v.
  const o = G(U0, V0), a = G(U0 + GAP, V0), b = G(U0, V0 - GAP);
  const ax = a[0] - o[0], ay = a[1] - o[1], bx = b[0] - o[0], by = b[1] - o[1], det = ax * by - ay * bx;
  function hit([x, y]: Point): Point | null {
    const i = ((x - o[0]) * by - (y - o[1]) * bx) / det, j = ((y - o[1]) * ax - (x - o[0]) * ay) / det;
    return i < -1 || j < -1 || i > NX || j > NY ? null : [clamp(i, 0, NX - 1), clamp(j, 0, NY - 1)];
  }

  /** Lights what the brush covers between two points, full at its middle and nothing at its rim. */
  function paint(p: Point, q: Point) {
    const dx = q[0] - p[0], dy = q[1] - p[1], len = dx * dx + dy * dy;
    for (const d of dots) {
      const t = len ? clamp(((d.i - p[0]) * dx + (d.j - p[1]) * dy) / len, 0, 1) : 0;
      d.e = Math.max(d.e, 1 - Math.hypot(d.i - p[0] - t * dx, d.j - p[1] - t * dy) / BRUSH);
    }
  }

  function draw(d: Dot, l: number) {
    if (l === d.drawn) return;
    d.drawn = l;
    d.el.setAttribute("r", lerp(0.8, 1.5, l).toFixed(2));
    d.el.setAttribute("class", l > 0.45 ? "dot" : l > 0.15 ? "dot m" : "dot off");
  }

  const B = register(stage, (dt, now) => {
    let moving = false;
    const keep = reducedMotion() ? 0 : Math.exp(-dt / glow);
    const was = dots.map((d) => d.e);
    for (const d of dots) d.e = d.e * keep < 0.02 ? 0 : d.e * keep;
    if (at) paint(at, at);
    dots.forEach((d, k) => {
      if (d.e !== was[k] || !tdone(d.s, now)) moving = true;
      draw(d, Math.max(d.e, tval(d.s, now)));
    });
    return moving;
  });
  bag.add(B.unregister);

  /** Moves the brush to p, or lifts it (null). The smile goes and comes outwards from the brush. */
  function brush(p: Point | null) {
    const from = p ?? at;
    if (!from) return;
    const now = performance.now();
    if (p) paint(at ?? p, p);
    // On leaving, the smile waits until the paint has dimmed, so only one thing is bright.
    const wait = p ? 0 : glow * 800;
    if (!p !== !at) for (const d of dots) if (d.face) tset(d.s, p ? 0 : 1, now, wait + Math.hypot(d.i - from[0], d.j - from[1]) * 35);
    at = p;
    read(p ? `dot ${Math.round(p[0]) + 1}·${Math.round(p[1]) + 1}` : "rest");
    B.wake();
  }

  bag.add(pointer(stage, { move: (p) => brush(hit(p)), leave: () => brush(null) }));
  bag.add(() => svg.replaceChildren());

  return {
    set: (v) => { glow = v; },
    destroy: bag.dispose,
  };
};

export const macintosh: Figure = {
  name: "macintosh",
  means: "The first Macintosh smiles until you draw on its screen; the marks fade, and the smile returns.",
  range: [0.4, 1.1, 2.6],
  tour: [[139, 123], [162, 167], [185, 146], null],
  mount,
};
