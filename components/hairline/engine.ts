/*
 * The engine every line drawing runs on: a typed copy of the core of
 * @lucasmarkes/hairline 0.5.1 (MIT, see below), which the package does not
 * export. The arithmetic is unchanged; what none of these drawings calls is left out.
 *
 * A drawing lives in a 400 × 320 viewBox. World space is x/y on the ground and
 * z up. Shapes are filled with the ground colour and painted back to front.
 *
 * MIT License
 *
 * Copyright (c) 2026 Lucas Marques
 *
 * Permission is hereby granted, free of charge, to any person obtaining a copy
 * of this software and associated documentation files (the "Software"), to deal
 * in the Software without restriction, including without limitation the rights
 * to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
 * copies of the Software, and to permit persons to whom the Software is
 * furnished to do so, subject to the following conditions:
 *
 * The above copyright notice and this permission notice shall be included in all
 * copies or substantial portions of the Software.
 *
 * THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
 * IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
 * FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
 * AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
 * LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
 * OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
 * SOFTWARE.
 */

export type Point = [number, number];
export type Point3 = [number, number, number];
/** One sample of an outline: where it is, and which way it faces. */
export interface Sample { u: number; v: number; nu: number; nv: number }
export type Ring = Sample[];
export interface Camera { az: number; k: number; S: number; ox: number; oy: number }
export type Project = (x: number, y: number, z: number) => Point;

export const W = 400, H = 320;

/* Numbers and paths */

export const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));
export const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
export const rad = (d: number) => (d * Math.PI) / 180;
const r2 = (n: number) => Math.round(n * 100) / 100;
/** A closed path. */
export const poly = (pts: Point[]) => "M" + pts.map((p) => r2(p[0]) + " " + r2(p[1])).join("L") + "Z";
/** One segment, as its own subpath. */
export const seg = (a: Point, b: Point) => `M${r2(a[0])} ${r2(a[1])}L${r2(b[0])} ${r2(b[1])}`;
/** An open polyline. */
export const open = (pts: Point[]) => (pts.length < 2 ? "" : "M" + pts.map((p) => r2(p[0]) + " " + r2(p[1])).join("L"));

/* Camera */

/** Azimuth in degrees, k = sin(elevation), S = scale. */
export const Cam = (azDeg: number, k: number, S: number): Camera => ({ az: rad(azDeg), k, S, ox: 0, oy: 0 });

export function proj(C: Camera): Project {
  const c = Math.cos(C.az), s = Math.sin(C.az), zf = Math.sqrt(1 - C.k * C.k);
  return (x, y, z) => {
    const X = x * c - y * s, Y = x * s + y * c;
    return [C.ox + C.S * X, C.oy + C.S * (Y * C.k - z * zf)];
  };
}

/** The [x, y] under a point of the drawing, on the plane at height z. */
export function unproj(C: Camera, sx: number, sy: number, z: number): Point {
  const c = Math.cos(C.az), s = Math.sin(C.az), zf = Math.sqrt(1 - C.k * C.k);
  const X = (sx - C.ox) / C.S, Y = ((sy - C.oy) / C.S + z * zf) / C.k;
  return [X * c + Y * s, -X * s + Y * c];
}

/** Centres the box of these points on (cx, cy). Call it before proj. */
export function fit(C: Camera, pts: Point3[], cx: number, cy: number) {
  C.ox = 0;
  C.oy = 0;
  const P = proj(C);
  let a = 1e9, b = -1e9, c = 1e9, d = -1e9;
  for (const p of pts) {
    const q = P(...p);
    a = Math.min(a, q[0]);
    b = Math.max(b, q[0]);
    c = Math.min(c, q[1]);
    d = Math.max(d, q[1]);
  }
  C.ox = cx - (a + b) / 2;
  C.oy = cy - (c + d) / 2;
}

/** Whether a sample of an outline faces the camera. */
export const facing = (C: Camera) => {
  const s = Math.sin(C.az), c = Math.cos(C.az);
  return (q: Sample) => q.nu * s + q.nv * c >= -1e-6;
};

/* Rounded solids */

export function rrect(u0: number, v0: number, u1: number, v1: number, r: number, n = 4): Ring {
  r = Math.max(0, Math.min(r, (u1 - u0) / 2, (v1 - v0) / 2));
  const out: Ring = [];
  for (const [cu, cv, a0] of [[u1 - r, v1 - r, 0], [u0 + r, v1 - r, 90], [u0 + r, v0 + r, 180], [u1 - r, v0 + r, 270]])
    for (let k = 0; k <= n; k++) {
      const a = rad(a0 + (90 * k) / n), ca = Math.cos(a), sa = Math.sin(a);
      out.push({ u: cu + r * ca, v: cv + r * sa, nu: ca, nv: sa });
    }
  return out;
}

export function circ(R: number, n = 96): Ring {
  return Array.from({ length: n }, (_, k) => {
    const a = (k / n) * Math.PI * 2, ca = Math.cos(a), sa = Math.sin(a);
    return { u: R * ca, v: R * sa, nu: ca, nv: sa };
  });
}

/** A rounded footprint, and its crease set in by b. */
export const rings = (x0: number, y0: number, x1: number, y1: number, r: number, b: number): [Ring, Ring] => [
  rrect(x0, y0, x1, y1, r),
  rrect(x0 + b, y0 + b, x1 - b, y1 - b, Math.max(0.3, r - b)),
];

export function hull(input: Point[]): Point[] {
  const pts = input.slice().sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  const x = (o: Point, a: Point, b: Point) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]);
  const lo: Point[] = [], up: Point[] = [];
  for (const p of pts) {
    while (lo.length > 1 && x(lo[lo.length - 2], lo[lo.length - 1], p) <= 0) lo.pop();
    lo.push(p);
  }
  for (const p of pts.reverse()) {
    while (up.length > 1 && x(up[up.length - 2], up[up.length - 1], p) <= 0) up.pop();
    up.push(p);
  }
  lo.pop();
  up.pop();
  return lo.concat(up);
}

export const ringAt = (P: Project, ring: Ring, z: number) => ring.map((q) => P(q.u, q.v, z));

/** The one unbroken run of samples that pass keep. */
export function run(ring: Ring, keep: (q: Sample) => boolean): Ring {
  const n = ring.length, s = ring.findIndex((q, i) => keep(q) && !keep(ring[(i + n - 1) % n]));
  if (s < 0) return keep(ring[0]) ? ring.slice() : [];
  const out: Ring = [];
  for (let k = 0; k < n && keep(ring[(s + k) % n]); k++) out.push(ring[(s + k) % n]);
  return out;
}

export interface Outline { sil: string; crease: string }

/** A solid standing from z0 to z1: its silhouette and one crease. */
export const prism = (P: Project, front: (q: Sample) => boolean, ring: Ring, inner: Ring, z0: number, z1: number): Outline => ({
  sil: poly(hull(ringAt(P, ring, z1).concat(ringAt(P, ring, z0)))),
  crease: open(ringAt(P, run(inner, front), z1)),
});

/** Rounds every corner of a closed polygon, one radius each. */
export function fillet(pts: Point[], rs: number[], n = 4): Point[] {
  const m = pts.length, out: Point[] = [];
  for (let i = 0; i < m; i++) {
    const a = pts[(i + m - 1) % m], p = pts[i], b = pts[(i + 1) % m];
    const la = Math.hypot(a[0] - p[0], a[1] - p[1]), lb = Math.hypot(b[0] - p[0], b[1] - p[1]);
    const t = Math.min(rs[i], la / 2, lb / 2);
    const p1 = [p[0] + ((a[0] - p[0]) / la) * t, p[1] + ((a[1] - p[1]) / la) * t];
    const p2 = [p[0] + ((b[0] - p[0]) / lb) * t, p[1] + ((b[1] - p[1]) / lb) * t];
    for (let k = 0; k <= n; k++) {
      const s = k / n, w = 1 - s;
      out.push([w * w * p1[0] + 2 * w * s * p[0] + s * s * p2[0], w * w * p1[1] + 2 * w * s * p[1] + s * s * p2[1]]);
    }
  }
  return out;
}

/* Motion: a spring for what moves continuously, a 700ms tween for what is chosen */

let reduced = false;
export const reducedMotion = () => reduced;

export interface Spring { x: number; v: number; t: number; k: number; c: number; m: number; eps: number }
/** At rest on x; write .t to send it elsewhere. */
export const spring = (x: number, o: Partial<Pick<Spring, "k" | "c" | "m" | "eps">> = {}): Spring =>
  ({ x, v: 0, t: x, k: o.k ?? 100, c: o.c ?? 18, m: o.m ?? 1, eps: o.eps ?? 0.01 });

/** Advances a spring by dt seconds; returns whether it is still moving. */
export function stepS(sp: Spring, dt: number): boolean {
  if (!reduced) {
    const n = Math.max(1, Math.ceil(dt * 240)), h = dt / n;
    for (let i = 0; i < n; i++) {
      const a = (-sp.k * (sp.x - sp.t) - sp.c * sp.v) / sp.m;
      sp.v += a * h;
      sp.x += sp.v * h;
    }
    if (Math.abs(sp.x - sp.t) >= sp.eps || Math.abs(sp.v) >= sp.eps * 10) return true;
  }
  sp.x = sp.t;
  sp.v = 0;
  return false;
}

/** A CSS cubic-bezier, as a function of progress. */
function bezier(x1: number, y1: number, x2: number, y2: number) {
  const cx = 3 * x1, bx = 3 * (x2 - x1) - cx, ax = 1 - cx - bx;
  const cy = 3 * y1, by = 3 * (y2 - y1) - cy, ay = 1 - cy - by;
  const X = (u: number) => ((ax * u + bx) * u + cx) * u;
  const Y = (u: number) => ((ay * u + by) * u + cy) * u;
  const dX = (u: number) => (3 * ax * u + 2 * bx) * u + cx;
  return (t: number) => {
    if (t <= 0) return 0;
    if (t >= 1) return 1;
    let u = t;
    for (let i = 0; i < 8; i++) {
      const e = X(u) - t;
      if (Math.abs(e) < 1e-5) break;
      const d = dX(u);
      if (Math.abs(d) < 1e-6) break;
      u -= e / d;
    }
    if (!(u >= 0 && u <= 1) || Math.abs(X(u) - t) > 1e-4) {
      let lo = 0, hi = 1;
      u = t;
      for (let i = 0; i < 24; i++) {
        if (X(u) < t) lo = u;
        else hi = u;
        u = (lo + hi) / 2;
      }
    }
    return Y(u);
  };
}
const lift = bezier(0.32, 0.72, 0, 1);

export interface Tween { from: number; to: number; t0: number; dur: number }
export const tween = (v: number, dur = 700): Tween => ({ from: v, to: v, t0: -1e9, dur });
export const tval = (tw: Tween, now: number) =>
  tw.from + (tw.to - tw.from) * (reduced ? 1 : lift(clamp((now - tw.t0) / tw.dur, 0, 1)));
/** Sends a tween elsewhere from where it is, after a delay in ms. The same target again does nothing. */
export function tset(tw: Tween, to: number, now: number, delay: number) {
  if (tw.to === to) return;
  tw.from = tval(tw, now);
  tw.to = to;
  tw.t0 = now + delay;
}
export const tdone = (tw: Tween, now: number) => reduced || now >= tw.t0 + tw.dur;

/* Drawing */

export function mk<K extends keyof SVGElementTagNameMap>(tag: K, attrs: Record<string, string | number>, parent: Element): SVGElementTagNameMap[K] {
  const e = document.createElementNS("http://www.w3.org/2000/svg", tag);
  for (const k in attrs) e.setAttribute(k, String(attrs[k]));
  parent.appendChild(e);
  return e;
}

export interface Solid { g: SVGGElement; sil: SVGPathElement; cr: SVGPathElement }
export function solid(parent: Element): Solid {
  const g = mk("g", {}, parent);
  return { g, sil: mk("path", { class: "sil" }, g), cr: mk("path", { class: "nf lo" }, g) };
}
export function put(el: Solid, s: Outline) {
  el.sil.setAttribute("d", s.sil);
  el.cr.setAttribute("d", s.crease);
}
export function place(el: Element, q: Point) {
  el.setAttribute("cx", String(r2(q[0])));
  el.setAttribute("cy", String(r2(q[1])));
}

let fades = 0;
/** A fading mirror image under a solid. */
export function reflect(svg: SVGSVGElement, parent: Element, P: Project, front: (q: Sample) => boolean, ring: Ring, z0: number, depth: number) {
  const f = run(ring, front), low = ringAt(P, f, z0 - depth);
  const y0 = Math.min(...ringAt(P, f, z0).map((p) => p[1])), y1 = Math.max(...low.map((p) => p[1])) + 2;
  const id = "hl-fd" + ++fades, defs = mk("defs", {}, svg);
  const lg = mk("linearGradient", { id: id + "g", gradientUnits: "userSpaceOnUse", x1: 0, y1: r2(y0), x2: 0, y2: r2(y1) }, defs);
  mk("stop", { offset: 0, "stop-color": "#fff", "stop-opacity": 0.7 }, lg);
  mk("stop", { offset: 1, "stop-color": "#fff", "stop-opacity": 0 }, lg);
  const mask = mk("mask", { id, maskUnits: "userSpaceOnUse", x: 0, y: 0, width: W, height: H }, defs);
  mk("rect", { x: 0, y: 0, width: W, height: H, fill: `url(#${id}g)` }, mask);
  const ends = [f[0], f[f.length - 1]].map((q) => seg(P(q.u, q.v, z0), P(q.u, q.v, z0 - depth)));
  mk("path", { d: open(low) + ends.join("") }, mk("g", { class: "ghost", mask: `url(#${id})` }, parent));
}

/* Life: one frame loop for every drawing on the page, asleep when nothing moves or shows */

/** Takes (seconds since the last frame, now in ms); returns whether it needs another. */
export type Tick = (dt: number, now: number) => boolean;
interface Board { stage: Element; tick: Tick; vis: boolean; awake: boolean }

let boards: Board[] = [];
let raf = 0, last = 0;
let io: IntersectionObserver | null = null;
let rm: MediaQueryList | null = null;

function frame() {
  const now = performance.now(), dt = Math.min(0.05, Math.max(0, (now - last) / 1e3));
  last = now;
  let any = false;
  for (const b of boards.slice()) if (b.vis && b.awake) {
    try {
      b.awake = b.tick(dt, now);
    } catch (err) {
      // One broken drawing must not stop the others.
      b.awake = false;
      setTimeout(() => { throw err; });
    }
    any = any || b.awake;
  }
  raf = any ? requestAnimationFrame(frame) : 0;
}
function wake(b: Board) {
  b.awake = true;
  if (!raf) {
    last = performance.now();
    raf = requestAnimationFrame(frame);
  }
}
function onMotion() {
  reduced = !!rm?.matches;
  boards.forEach(wake);
}
function start() {
  if (io) return;
  io = new IntersectionObserver((entries) => {
    for (const e of entries) for (const b of boards) if (b.stage === e.target) {
      b.vis = e.isIntersecting;
      if (b.vis) wake(b);
    }
  }, { rootMargin: "80px" });
  rm = matchMedia("(prefers-reduced-motion: reduce)");
  reduced = rm.matches;
  rm.addEventListener("change", onMotion);
}
function stop() {
  cancelAnimationFrame(raf);
  raf = 0;
  io?.disconnect();
  io = null;
  rm?.removeEventListener("change", onMotion);
  rm = null;
}

/** Joins the frame loop. */
export function register(stage: Element, tick: Tick) {
  start();
  const peer = boards.find((b) => b.stage === stage), b: Board = { stage, tick, vis: peer?.vis ?? false, awake: true };
  boards.push(b);
  if (!peer) io!.observe(stage);
  else if (b.vis) wake(b);
  tick(0, performance.now());
  let gone = false;
  return {
    wake: () => { if (!gone) wake(b); },
    unregister: () => {
      if (gone) return;
      gone = true;
      boards = boards.filter((x) => x !== b);
      if (!boards.some((x) => x.stage === stage)) io?.unobserve(stage);
      if (!boards.length) stop();
    },
  };
}

export interface PointerHandlers { move(p: Point): void; leave(): void }
const handlers = new WeakMap<Element, PointerHandlers>();
const touring = new WeakMap<Element, { hold(): void; release(): void }>();

/** Reports the pointer in viewBox units; returns its tear-down. A finger's answer stays a moment after it lifts. */
export function pointer(stage: HTMLElement, on: PointerHandlers) {
  handlers.set(stage, on);
  let late = 0;
  const move = (e: PointerEvent) => {
    clearTimeout(late);
    touring.get(stage)?.hold();
    const r = stage.getBoundingClientRect();
    on.move([((e.clientX - r.left) / r.width) * W, ((e.clientY - r.top) / r.height) * H]);
  };
  const down = (e: PointerEvent) => {
    if (e.pointerType !== "mouse" && stage.hasPointerCapture(e.pointerId)) stage.releasePointerCapture(e.pointerId);
    move(e);
  };
  const leave = (e: PointerEvent) => {
    clearTimeout(late);
    late = window.setTimeout(() => {
      on.leave();
      touring.get(stage)?.release();
    }, e.pointerType === "mouse" ? 0 : 1400);
  };
  stage.addEventListener("pointermove", move);
  stage.addEventListener("pointerdown", down);
  stage.addEventListener("pointerleave", leave);
  return () => {
    clearTimeout(late);
    if (handlers.get(stage) === on) handlers.delete(stage);
    stage.removeEventListener("pointermove", move);
    stage.removeEventListener("pointerdown", down);
    stage.removeEventListener("pointerleave", leave);
  };
}

/** Where a tour goes: points in viewBox units, or null to leave. */
export type Stops = (Point | null)[];
const TRAVEL = 900, DWELL = 1200, REST = 1800, RESUME = 1200, STAGGER = 450;
let started = 0;

/** The point on the frame a tour enters by, on its way to p. */
function entry([x, y]: Point): Point {
  const dx = x - 200, dy = y - 160;
  if (!dx && !dy) return [200, 320];
  const k = Math.min(dx ? (dx > 0 ? 200 : -200) / dx : Infinity, dy ? (dy > 0 ? 160 : -160) / dy : Infinity);
  return [200 + dx * k, 160 + dy * k];
}

/** An unseen pointer that walks the stops and gives way to a real one, or to the keyboard. Returns its tear-down. */
export function tour(stage: HTMLElement, stops: Stops) {
  let i = 0, wait = RESUME + STAGGER * (started++ % 4), t = -1, gone = false;
  let at: Point | null = null, origin: Point = [200, 320];
  let hand = false, keys = stage.contains(document.activeElement);
  const leave = () => {
    at = null;
    t = -1;
    handlers.get(stage)?.leave();
  };
  const tick: Tick = (dt) => {
    if (hand || keys || !stops.length) return false;
    if (reduced) {
      if (at) leave();
      return false;
    }
    if (wait > 0) {
      wait -= dt * 1e3;
      return true;
    }
    const next = stops[i];
    if (next === null) {
      if (at) leave();
      i = (i + 1) % stops.length;
      wait = REST;
      return true;
    }
    const h = handlers.get(stage);
    if (!h) return true;
    if (t < 0) {
      origin = at ?? entry(next);
      t = 0;
    }
    t = Math.min(TRAVEL, t + dt * 1e3);
    const k = lift(t / TRAVEL);
    at = [lerp(origin[0], next[0], k), lerp(origin[1], next[1], k)];
    h.move(at);
    if (t < TRAVEL) return true;
    i = (i + 1) % stops.length;
    t = -1;
    wait = DWELL;
    return true;
  };
  const take = () => {
    at = null;
    t = -1;
  };
  const give = () => {
    if (hand || keys) return;
    i = 0;
    t = -1;
    wait = RESUME;
    board.wake();
  };
  const me = {
    hold: () => {
      hand = true;
      take();
    },
    release: () => {
      if (!hand) return;
      hand = false;
      give();
    },
  };
  const focusIn = () => {
    keys = true;
    take();
  };
  const focusOut = (e: FocusEvent) => {
    if (keys && !stage.contains(e.relatedTarget as Node | null)) {
      keys = false;
      give();
    }
  };
  stage.addEventListener("focusin", focusIn);
  stage.addEventListener("focusout", focusOut);
  touring.set(stage, me);
  const board = register(stage, tick);
  return () => {
    if (gone) return;
    gone = true;
    board.unregister();
    stage.removeEventListener("focusin", focusIn);
    stage.removeEventListener("focusout", focusOut);
    if (touring.get(stage) === me) touring.delete(stage);
    if (at) leave();
  };
}

/** Collects tear-down, and runs it last first. */
export function disposer() {
  let fns: (() => void)[] = [];
  return {
    add: (fn: () => void) => { fns.push(fn); },
    dispose: () => {
      const all = fns.reverse();
      fns = [];
      all.forEach((fn) => fn());
    },
  };
}

/* What a drawing is */

export interface Mounted { set(value: number): void; destroy(): void }
export interface Figure {
  name: string;
  /** One sentence on what it shows: what a screen reader hears. */
  means: string;
  /** The drawing's own number at intensity 0, 0.5 and 1. */
  range: [number, number, number];
  tour: Stops;
  mount(at: { stage: HTMLElement; svg: SVGSVGElement; read(text: string): void }, value: number): Mounted;
}
