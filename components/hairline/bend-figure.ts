/**
 * Bend: an email sign-up bar standing on its two ends, springy, bowed off the
 * ground, with an envelope at one end, a dotted address, and a raised button at
 * the other. The pointer pushes the bar up from below: the arch peaks where it
 * points, and everything on its face rides the curve. The dashes are where the
 * bar would stand if it lay flat. The slider is how high the arch may rise.
 *
 * The pattern: a continuous answer. Two springs, where the push is and how
 * high; the shape between is a beam's, held at both ends and pushed at a point.
 */
import {
  Cam, clamp, fit, lerp, open, poly, proj, rings, ringAt, rrect, run, spring, stepS,
  disposer, mk, place, pointer, put, register, solid,
  type Figure, type Point, type Point3, type Ring, type Sample, type Solid,
} from "./engine";

// The bar: L long, W tall, T thick, and M steps to follow its curve.
const L = 190, W = 34, T = 9, M = 64;
const REST = { a: 0.45, h: 13 };
// On the face, along and up: the envelope, the address (five, nine and three dots), the button.
type Box = [number, number, number, number];
const ENV: Box = [11, 10, 31, 24], KEY: Box = [L - 57, 8, L - 6, W - 4];
const D0 = 41, STEP = 4.4, DOTS = [...Array(19).keys()].filter((k) => k !== 5 && k !== 15).map((k) => D0 + k * STEP);

/** The strip pushed up to h at a (0 to 1 along it): a function from (along, up its face, out towards the viewer) to the world. */
function strip(a: number, h: number) {
  const b = 1 - a, k = (2 * h) / (a * b);
  const rise = (u: number) => (u <= a ? k * b * u * (1 - b * b - u * u) : k * a * (1 - u) * (1 - a * a - (1 - u) ** 2));
  const sin = (u: number) => (u <= a ? k * b * (1 - b * b - 3 * u * u) : -k * a * (1 - a * a - 3 * (1 - u) ** 2)) / L;
  // The strip keeps its length, so its ends draw in as it rises.
  const xs = [0];
  for (let i = 0; i < M; i++) xs.push(xs[i] + (L / M) * Math.sqrt(1 - sin((i + 0.5) / M) ** 2));
  const x0 = (L - xs[M]) / 2;
  const at = (s: number, v: number, d: number): Point3 => {
    const u = clamp(s / L, 0, 1), i = Math.min(M - 1, Math.floor(u * M)), sn = sin(u);
    return [x0 + lerp(xs[i], xs[i + 1], u * M - i) - sn * v, d, rise(u) + Math.sqrt(1 - sn * sn) * v];
  };
  return { at, sin: (s: number) => sin(clamp(s / L, 0, 1)) };
}

/** A ring with its long edges cut into short steps, so it can follow the curve. */
function fine(ring: Ring): Ring {
  return ring.flatMap((q, i) => {
    const r = ring[(i + 1) % ring.length], n = Math.max(1, Math.ceil(Math.abs(r.u - q.u) / 4));
    return Array.from({ length: n }, (_, k) => ({ ...q, u: lerp(q.u, r.u, k / n), v: lerp(q.v, r.v, k / n) }));
  });
}
const block = (x0: number, y0: number, x1: number, y1: number, r: number, b: number) => rings(x0, y0, x1, y1, r, b).map(fine);

const mount: Figure["mount"] = ({ stage, svg, read }, value) => {
  const bag = disposer();
  let high = value, over: number | null = null, drawn = "";

  const C = Cam(45, 0.5, 1.9);
  fit(C, [[0, T, 0], [L, T, 0], [0, 0, W], [L, 0, 0], [L * 0.25, 0, W + 22]], 200, 166);
  const P = proj(C);
  const g = mk("g", {}, svg);

  mk("path", { d: poly(ringAt(P, rrect(0, 0, L, T, 3), 0)), class: "nf dash" }, g);
  const parts: { ring: Ring[]; d0: number; d1: number; el: Solid }[] = [
    { ring: block(0, 0, L, W, 7, 1.6), d0: 0, d1: T, el: solid(g) },
    { ring: block(...ENV, 2, 1), d0: T, d1: T + 2.5, el: solid(g) },
    { ring: block(...KEY, 5, 1.4), d0: T, d1: T + 3.5, el: solid(g) },
  ];
  const [, env, key] = parts;
  const flap = mk("path", { class: "nf" }, env.el.g);
  const dots = DOTS.map((s) => ({ s, el: mk("circle", { r: 1.6, class: "dot m" }, g) }));

  function draw(a: number, h: number) {
    if (a + "," + h === drawn) return;
    drawn = a + "," + h;
    const { at, sin } = strip(a, h), Q = (s: number, v: number, d: number) => P(...at(s, v, d));
    // An edge faces the camera or not by the slope of the bar under it.
    const near = (q: Sample) => {
      const sn = sin(q.u), cs = Math.sqrt(1 - sn * sn), up = Math.sqrt(2 / 3);
      return q.nu * (cs + sn * up) + q.nv * (cs * up - sn) >= -1e-6;
    };
    for (const { ring: [ring, inner], d0, d1, el } of parts) {
      put(el, {
        sil: poly([...run(ring, near).map((q) => Q(q.u, q.v, d0)), ...run(ring, (q) => !near(q)).map((q) => Q(q.u, q.v, d1))]),
        crease: open(run(inner, near).map((q) => Q(q.u, q.v, d1))),
      });
    }
    const [x0, y0, x1, y1] = ENV, d = T + 2.5;
    flap.setAttribute("d", open([Q(x0 + 1, y1 - 1, d), Q((x0 + x1) / 2, lerp(y0, y1, 0.38), d), Q(x1 - 1, y1 - 1, d)]));
    for (const dot of dots) place(dot.el, Q(dot.s, W / 2, T));
  }

  const a = spring(REST.a, { eps: 0.0005 }), h = spring(REST.h, { eps: 0.02 });
  const B = register(stage, (dt) => {
    const ma = stepS(a, dt), mh = stepS(h, dt);
    draw(a.x, h.x);
    return ma || mh;
  });
  bag.add(B.unregister);

  // The hit test reads only across the screen, against the bar at rest: rising hardly moves a part sideways.
  const still = strip(REST.a, REST.h);
  const line = Array.from({ length: 101 }, (_, i) => P(...still.at((i / 100) * L, W / 2, T)));
  function hit([x, y]: Point) {
    const i = line.reduce((m, p, k) => (Math.abs(p[0] - x) < Math.abs(line[m][0] - x) ? k : m), 0);
    return Math.abs(line[i][0] - x) > 26 || y < line[i][1] - 80 || y > line[i][1] + 58 ? null : i / 100;
  }

  function aim(u: number | null) {
    over = u;
    a.t = u === null ? REST.a : clamp(u, 0.18, 0.82);
    h.t = u === null ? REST.h : high;
    const s = u === null ? L : u * L, onKey = s > KEY[0] - 7, onEnv = s < ENV[2] + 5;
    key.el.sil.classList.toggle("hi", onKey);
    env.el.sil.classList.toggle("hi", onEnv);
    flap.classList.toggle("hi", onEnv);
    for (const d of dots) d.el.classList.toggle("m", onKey || onEnv || Math.abs(d.s - s) > STEP * 1.6);
    read(u === null ? "rest" : `bend ${Math.round(u * 100)}`);
    B.wake();
  }
  aim(null);

  bag.add(pointer(stage, { move: (p) => aim(hit(p)), leave: () => aim(null) }));
  bag.add(() => svg.replaceChildren());

  return {
    set: (v) => { high = v; if (over !== null) aim(over); },
    destroy: bag.dispose,
  };
};

export const bend: Figure = {
  name: "bend",
  means: "A springy email sign-up bar: it arches up wherever you point, and its envelope and button ride the curve.",
  range: [18, 25, 32],
  tour: [[95, 118], [185, 145], [285, 208], null],
  mount,
};
