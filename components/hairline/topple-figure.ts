/**
 * Topple: four picture cards standing one behind another, the front one
 * already leaning. Point at a card and those before it tip forward and lie
 * down, the front one first, each on the last, until it stands in full view.
 * A card fades by how far it has tipped, in twentieths.
 * In the pictures a sun goes down, a card at a time, so each card can be told
 * from the others. The slider is the gap between them.
 *
 * The pattern: discrete items. A tween per card, staggered from the card the
 * pointer was on; the hit test is the four resting cards, which never move.
 */
import {
  Cam, circ, clamp, fit, hull, open, poly, proj, rad, rrect, run, seg,
  tdone, tset, tval, tween, disposer, mk, pointer, put, register, solid,
  type Figure, type Point, type Point3, type Ring,
} from "./engine";

// A card is W wide, H tall and TK thick, its title bar BAR tall. Each place further back is also SIDE of a gap to the right.
const N = 4, W = 100, H = 76, TK = 2, BAR = 13, SIDE = 0.2, STEP = 60;
// How far each card leans at rest, in degrees, forward: the front one is about to go.
const LEAN = [9, 3, -1, -4];
// How far down a card is, in degrees, when it starts to go and when it is gone:
// less than the least any card falls, at the narrowest gap.
const GOING = 15, GONE = 80;
// The pictures: how high the sun stands over a ridge, which also shifts from card to card.
const SUN = [45, 36, 28, 20], RIDGE = [0.4, 2.1, 3.6, 5.2];

/** Card i's plane, tipped th degrees forward about its foot: takes (along, up, out of its face) to the world. */
function stand(i: number, gap: number, th: number) {
  const s = Math.sin(rad(th)), c = Math.cos(rad(th)), x = (i - 1.5) * gap * SIDE, y = (1.5 - i) * gap;
  return (u: number, v: number, n = 0): Point3 => [x + u, y + v * s + n * c, v * c - n * s];
}

/** How far card i goes when it falls: the first lies flat, each of the others on the foot of the one before. */
const fallen = (i: number, gap: number) => 90 - (i ? (Math.atan(TK / gap) * 180) / Math.PI : 0);

/** What is on card i's face: everything as (along, up) points, along from the card's middle. */
function face(i: number) {
  const L = -W / 2, x0 = L + 4, x1 = -L - 4, flat = (ring: Ring) => ring.map((q): Point => [q.u, q.v]);
  const picture = flat(rrect(x0, 4, x1, H - BAR, 4, 6));
  const ridge = Array.from({ length: 25 }, (_, k): Point => {
    const t = 1 - k / 24;
    return [x0 + t * (x1 - x0), 17 + 4.5 * Math.sin(t * 5 + RIDGE[i]) + 2 * Math.sin(t * 11 + RIDGE[i] * 2)];
  });
  return {
    picture,
    sun: circ(7.5, 40).map((q): Point => [14 - i * 9 + q.u, SUN[i] + q.v]),
    // The land is the picture's own rounded foot, closed along the ridge, so the sun sets behind it.
    land: [...picture.filter((p) => p[1] < 9), ...ridge],
    knob: circ(3.3, 28).map((q): Point => [L + 10 + q.u, H - BAR / 2 + q.v]),
  };
}

const MARKS = ["picture", "sun", "land", "knob"] as const;

const mount: Figure["mount"] = ({ stage, svg, read }, value) => {
  const bag = disposer();
  let gap = value, act = -1, order = "";

  // Seen a little from the side, as a stack that recedes.
  const C = Cam(20, 0.5, 1.74);
  fit(C, [-W / 2, W / 2].flatMap((u) => [stand(0, 20, LEAN[0])(u, 0), stand(0, 20, LEAN[0])(u, H), stand(N - 1, 20, LEAN[N - 1])(u, H)]), 206, 150);
  const P = proj(C);

  const g = mk("g", {}, svg), edge = rrect(-W / 2, 0, W / 2, H, 6, 8), rim = rrect(1.3 - W / 2, 1.3, W / 2 - 1.3, H - 1.3, 4.7, 8);
  const shown = run(rim, (q) => q.nu + q.nv > 0.5);
  const cards = LEAN.map((lean, i) => {
    const to = mk("g", {}, g), body = solid(to), on = mk("g", {}, to), marks = face(i);
    const line = { picture: mk("path", {}, on), sun: mk("path", {}, on), land: mk("path", {}, on), knob: mk("path", {}, on) };
    return { i, to, body, marks, line, wait: 0, title: mk("path", { class: "nf" }, on), tip: tween(lean) };
  });

  function draw(now: number) {
    const down: typeof cards = [], up: typeof cards = [];
    for (const c of cards) {
      const tip = tval(c.tip, now), at = stand(c.i, gap, tip), p = ([u, v]: Point) => P(...at(u, v));
      // Once a card has tipped past the eye it shows its back, and the cards behind it are over it, no longer under.
      const [o, a, b] = [p([0, 0]), p([1, 0]), p([0, 1])], back = (a[0] - o[0]) * (b[1] - o[1]) > (a[1] - o[1]) * (b[0] - o[0]);
      const slab = [0, -TK].flatMap((n) => edge.map((q) => P(...at(q.u, q.v, n))));
      put(c.body, { sil: poly(hull(slab)), crease: open(shown.map((q) => P(...at(q.u, q.v, back ? -TK : 0)))) });
      for (const k of MARKS) c.line[k].setAttribute("d", back ? "" : poly(c.marks[k].map(p)));
      c.title.setAttribute("d", back ? "" : seg(p([18 - W / 2, H - BAR / 2]), p([44 - W / 2, H - BAR / 2])));
      c.to.setAttribute("opacity", String(1 - Math.round(20 * clamp((tip - GOING) / (GONE - GOING), 0, 1) ** 1.5) / 20));
      if (back) down.push(c); else up.unshift(c);
    }
    const all = [...down, ...up], next = all.map((c) => c.i).join("");
    if (next !== order) { order = next; g.append(...all.map((c) => c.to)); }
  }

  const B = register(stage, (_dt, now) => {
    draw(now);
    return cards.some((c) => !tdone(c.tip, now));
  });
  bag.add(B.unregister);

  /** The resting card under the point, the nearest first; -1 outside. */
  function hit([x, y]: Point) {
    return LEAN.findIndex((lean, i) => {
      const at = stand(i, gap, lean), o = P(...at(0, 0)), a = P(...at(1, 0)), b = P(...at(0, 1));
      const ax = a[0] - o[0], ay = a[1] - o[1], bx = b[0] - o[0], by = b[1] - o[1], det = ax * by - ay * bx;
      const u = ((x - o[0]) * by - (y - o[1]) * bx) / det, v = ((y - o[1]) * ax - (x - o[0]) * ay) / det;
      return Math.abs(u) <= W / 2 + 1 && v >= -1 && v <= H + 1;
    });
  }

  function aim() {
    const now = performance.now();
    for (const c of cards) tset(c.tip, c.i < act ? fallen(c.i, gap) : c.i === act ? 0 : LEAN[c.i], now, c.wait);
    B.wake();
  }

  /** Brings card a into view (-1 puts them all back). They fall from the front, and get up from the last one down. */
  function show(a: number) {
    if (a === act) return;
    const was = Math.max(0, act), to = Math.max(0, a);
    act = a;
    for (const c of cards) {
      c.wait = STEP * Math.max(0, to > was ? c.i - was : was - 1 - c.i);
      c.body.sil.classList.toggle("hi", c.i === a);
      c.line.knob.classList.toggle("hi", a < 0 && c.i === 0);
    }
    read(a < 0 ? "rest" : `card ${a + 1}`);
    aim();
  }

  cards[0].line.knob.classList.add("hi");
  read("rest");
  bag.add(pointer(stage, { move: (p) => show(hit(p)), leave: () => show(-1) }));
  bag.add(() => svg.replaceChildren());

  return {
    set: (v) => { gap = v; aim(); },
    destroy: bag.dispose,
  };
};

export const topple: Figure = {
  name: "topple",
  means: "Point at a card, and those in front of it topple forward and fade away, until it stands in full view.",
  range: [14, 20, 26],
  tour: [[140, 104], [161, 84], [181, 67], null],
  mount,
};
