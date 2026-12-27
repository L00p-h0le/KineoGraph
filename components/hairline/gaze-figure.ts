/**
 * Gaze: a wall of 48 cubes seen straight on, so a cube that looks at you is a
 * plain square. Each turns its face towards the pointer, most when it is close
 * and not at all past the reach, so its outer sides come into view. At rest
 * the cubes round one corner are still looking at the last place anyone was.
 * The nearer a cube is, the brighter its lines: gaze.css draws that from --near,
 * which is set here in twentieths. The slider is the reach, in cells.
 *
 * The pattern: a continuous field. Three springs a cube, a falloff by distance,
 * and a hit test on the wall itself, which never moves.
 */
import {
  Cam, clamp, fit, hull, open, poly, proj, rad, rrect, run, unproj,
  spring, stepS, mk, pointer, put, register, disposer, solid,
  type Figure, type Point, type Point3, type Sample,
} from "./engine";

const COLS = 8, ROWS = 6, CELL = 20, H = 6.9, TURN = rad(36), EYE = 80;
// Where the wall looks at rest, in cells, and how far that reaches.
const LAST = [2.12, 1.9], LAST_REACH = 3.4;

/** How near d cells is to what is looked at: 1 on it, 0 past the reach. */
const near = (d: number, reach: number) => (1 - clamp(d / reach, 0, 1) ** 2) ** 1.5;
/** The share of a full turn there: none on it, since that cube looks straight out, and most next to it. */
const turn = (d: number, reach: number) => (1 - Math.exp(-3.2 * d)) * near(d, reach);

/** Turns [x, y, z] about its cube's middle, so that the face looks along (tx, ty), by that vector's length. */
function turned([x, y, z]: Point3, tx: number, ty: number): Point3 {
  const t = Math.hypot(tx, ty);
  if (t < 1e-6) return [x, y, z];
  const dx = tx / t, dy = ty / t, q = x * dx + y * dy, s = Math.sin(t), c = Math.cos(t);
  const k = q * c + z * s - q;
  return [x + k * dx, y + k * dy, z * c - q * s];
}

const mount: Figure["mount"] = ({ stage, svg, read }, value) => {
  const bag = disposer();
  // Straight down on the wall: x along it, y down it, z out of it towards the eye.
  const C = Cam(0, 1, 1.9);
  fit(C, [[0, 0, 0], [COLS * CELL, ROWS * CELL, 0]], 200, 162);
  const P = proj(C);
  let reach = value, over: Point | null = null;

  const g = mk("g", {}, svg), ring = rrect(-H, -H, H, H, 1.5, 5), still = () => spring(0, { eps: 0.001 });
  const cubes = Array.from({ length: COLS * ROWS }, (_, k) => (
    { i: k % COLS, j: Math.floor(k / COLS), tx: still(), ty: still(), near: still(), el: solid(g), drawn: "", step: -1 }));

  function draw(c: (typeof cubes)[number]) {
    const step = Math.round(20 * clamp(c.near.x, 0, 1));
    if (step !== c.step) { c.step = step; c.el.g.style.setProperty("--near", `${step * 5}%`); }
    const tx = c.tx.x, ty = c.ty.x, key = tx + "," + ty;
    if (key === c.drawn) return;
    c.drawn = key;
    const cx = (c.i + 0.5) * CELL, cy = (c.j + 0.5) * CELL;
    // Each cube has the eye straight in front of it, so its nearer parts come out a little larger.
    const at = (z: number) => (q: Sample) => {
      const [x, y, h] = turned([q.u, q.v, z], tx, ty), m = EYE / (EYE - h);
      return P(cx + x * m, cy + y * m, 0);
    };
    // A side shows when it faces the eye; the crease is the face's edge along the sides that show.
    const shows = (q: Sample) => {
      const p = turned([q.u, q.v, H], tx, ty), n = turned([q.nu, q.nv, 0], tx, ty);
      return n[2] * (EYE - p[2]) - n[0] * p[0] - n[1] * p[1] > 0;
    };
    put(c.el, {
      sil: poly(hull(ring.map(at(H)).concat(ring.map(at(-H))))),
      crease: ring.some(shows) ? open(run(ring, shows).map(at(H))) : "",
    });
  }

  const B = register(stage, (dt) => {
    let moving = false;
    for (const c of cubes) {
      const x = stepS(c.tx, dt), y = stepS(c.ty, dt), n = stepS(c.near, dt);
      if (x || y || n) moving = true;
      draw(c);
    }
    return moving;
  });
  bag.add(B.unregister);

  function look() {
    const [u, v] = over ?? LAST, r = over ? reach : LAST_REACH;
    for (const c of cubes) {
      const dx = u - c.i - 0.5, dy = v - c.j - 0.5, d = Math.hypot(dx, dy), t = d ? (TURN * turn(d, r)) / d : 0;
      c.tx.t = dx * t;
      c.ty.t = dy * t;
      c.near.t = near(d, r);
    }
    const i = clamp(Math.floor(u), 0, COLS - 1), j = clamp(Math.floor(v), 0, ROWS - 1);
    read(over ? `cube ${i + 1}·${j + 1}` : "rest");
    B.wake();
  }

  // The pointer on the wall, in cells; past half a cell outside it, nothing is there to look at.
  function hit(p: Point): Point | null {
    const [x, y] = unproj(C, p[0], p[1], 0), u = x / CELL, v = y / CELL;
    return u < -0.5 || v < -0.5 || u > COLS + 0.5 || v > ROWS + 0.5 ? null : [u, v];
  }

  // Rest is where the figure starts, not something it moves into.
  look();
  for (const c of cubes) { c.tx.x = c.tx.t; c.ty.x = c.ty.t; c.near.x = c.near.t; draw(c); }

  bag.add(pointer(stage, {
    move: (p) => { over = hit(p); look(); },
    leave: () => { over = null; look(); },
  }));
  bag.add(() => svg.replaceChildren());

  return {
    set: (v) => { reach = v; if (over) look(); },
    destroy: bag.dispose,
  };
};

export const gaze: Figure = {
  name: "gaze",
  means: "A wall of cubes that turn to look at the pointer: the closer they are, the further they turn.",
  range: [1.8, 3, 5],
  tour: [[124, 124], [219, 181], [314, 219], null],
  mount,
};
