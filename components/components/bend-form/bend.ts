/** Draws the bending bar of the email form and moves the real, unseen field and button along with it. It writes to the
    elements directly, once a frame while something moves. The form's data-bend says which way it bends. */

type Point = [number, number];
type Box = [number, number, number, number];
interface Spring { x: number; v: number; t: number }

export function bendForm(form: HTMLFormElement) {
  const part = <T extends SVGElement = SVGPathElement>(name: string) => form.querySelector<T>(`[data-part="${name}"]`)!;
  const stage = form.querySelector<HTMLElement>("[data-stage]")!, input = form.querySelector("input")!, button = form.querySelector("button")!;
  const line = part("line"), keyLine = part("key-line"), value = part<SVGTextElement>("value"), caret = part("caret"), go = part("go");
  const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v)), lerp = (a: number, b: number, t: number) => a + (b - a) * t;
  const calm = matchMedia("(prefers-reduced-motion: reduce)"), ears = new AbortController(), on = { signal: ears.signal };
  const pen = document.createElement("canvas").getContext("2d")!;
  let gone = false;

  // How high the arch stands, as shares of the bar's length: at rest, and under the pointer.
  const REST = { a: 0.45, h: 0.068 }, HIGH = 0.13, PAD = 12, M = 64;
  let L = 0, H = 0, small = false, ENV: Box, KEY: Box, TEXT: Point, tall = 0, base = 0;

  /** The bar pushed up by h (down when negative) at a (0 to 1 along it): a beam held at both ends. Takes (along, up from its middle) to the stage. */
  function bar(a: number, h: number) {
    const b = 1 - a, k = (2 * h) / (a * b);
    const rise = (u: number) => L * (u <= a ? k * b * u * (1 - b * b - u * u) : k * a * (1 - u) * (1 - a * a - (1 - u) ** 2));
    const sin = (u: number) => (u <= a ? k * b * (1 - b * b - 3 * u * u) : -k * a * (1 - a * a - 3 * (1 - u) ** 2));
    // The bar keeps its length, so its ends draw in as it rises.
    const xs = [0];
    for (let i = 0; i < M; i++) xs.push(xs[i] + (L / M) * Math.sqrt(1 - sin((i + 0.5) / M) ** 2));
    const x0 = PAD + (L - xs[M]) / 2;
    const at = (s: number, v: number): Point => {
      const u = clamp(s / L, 0, 1), i = Math.min(M - 1, Math.floor(u * M)), sn = sin(u);
      return [x0 + lerp(xs[i], xs[i + 1], u * M - i) - sn * v, base - rise(u) - Math.sqrt(1 - sn * sn) * v];
    };
    return { at, tilt: (s: number) => -Math.asin(sin(s / L)) };
  }

  const path = (pts: Point[]) => "M" + pts.map((p) => p[0].toFixed(2) + " " + p[1].toFixed(2)).join("L");
  /** Points from one flat spot to another, close enough together to follow the curve. */
  const run = (s0: number, v0: number, s1: number, v1: number) => {
    const n = Math.max(1, Math.ceil(Math.abs(s1 - s0) / 5));
    return Array.from({ length: n + 1 }, (_, i): Point => [lerp(s0, s1, i / n), lerp(v0, v1, i / n)]);
  };
  function box([s0, v0, s1, v1]: Box, r: number): Point[] {
    const corner = (s: number, v: number, from: number) => Array.from({ length: 9 }, (_, i): Point => {
      const t = ((from + i * 11.25) * Math.PI) / 180;
      return [s + r * Math.cos(t), v + r * Math.sin(t)];
    });
    return [...corner(s1 - r, v1 - r, 0), ...run(s1 - r, v1, s0 + r, v1), ...corner(s0 + r, v1 - r, 90),
      ...corner(s0 + r, v0 + r, 180), ...run(s0 + r, v0, s1 - r, v0), ...corner(s1 - r, v0 + r, 270)];
  }

  function layout() {
    const width = stage.clientWidth;
    if (!width) return;
    small = width < 480;
    L = width - 2 * PAD; H = small ? 60 : 74;
    const t = small ? 30 : 36, e = small ? 12 : 22, k = small ? 112 : 158;
    ENV = [e, -t / 2, e + t, t / 2];
    KEY = [L - k - 7, -H / 2 + 7, L - 7, H / 2 - 7];
    TEXT = [ENV[2] + (small ? 10 : 16), KEY[0] - 10];
    tall = H + L * (HIGH + 0.02) + 16;
    stage.style.height = tall + "px";
    // The field also covers the envelope, so a click there starts typing.
    Object.assign(input.style, { width: TEXT[1] - ENV[0] + "px", height: H + "px", padding: `0 0 0 ${TEXT[0] - ENV[0]}px` });
    Object.assign(button.style, { width: KEY[2] - KEY[0] + "px", height: KEY[3] - KEY[1] + "px" });
    go.style.fontSize = small ? "15px" : "18px";
    pen.font = getComputedStyle(input).font;
    wake();
  }

  function draw(a: number, h: number) {
    // The ends sit low to leave room for an upward bend, high for a downward one, and slide between as it flips.
    base = lerp(H / 2 + 8, tall - H / 2 - 8, clamp(h / REST.h / 2 + 0.5, 0, 1));
    const { at, tilt } = bar(a, h);
    const shape = (el: Element, pts: Point[]) => el.setAttribute("d", path(pts.map((p) => at(...p))) + "Z");
    shape(part("bar"), box([0, -H / 2, L, H / 2], small ? 16 : 20));
    shape(part("tile"), box(ENV, 9));
    const m = (ENV[0] + ENV[2]) / 2, w = small ? 8 : 10, y = w * 0.75;
    part("mail").setAttribute("d", path(box([m - w, -y, m + w, y], 2).map((p) => at(...p))) + "Z"
      + path(([[m - w + 1, y - 1], [m, -1], [m + w - 1, y - 1]] as Point[]).map((p) => at(...p))));
    shape(part("key"), box(KEY, small ? 11 : 14));
    line.setAttribute("d", path(run(TEXT[0], -6, TEXT[1] + 5, -6).map((p) => at(...p))));
    keyLine.setAttribute("d", path(run(KEY[0], -6, KEY[2], -6).map((p) => at(...p))));

    for (const [el, s0, s1] of [[input, ENV[0], TEXT[1]], [button, KEY[0], KEY[2]]] as const) {
      const s = (s0 + s1) / 2, [x, cy] = at(s, 0);
      el.style.transform = `translate(${x}px, ${cy}px) translate(-50%, -50%) rotate(${tilt(s)}rad)`;
    }
    write();
  }

  let caretAt = NaN;
  /** Puts the field's text, selection and caret on the curve, scrolled as the field itself is. */
  function write() {
    const text = input.value, tp = value.firstElementChild!, room = line.getTotalLength(), shift = input.scrollLeft;
    value.toggleAttribute("data-hint", !text);
    if (tp.textContent !== (text || input.placeholder)) tp.textContent = text || input.placeholder;
    tp.setAttribute("startOffset", String(-shift));

    const x = (i: number) => clamp(pen.measureText(text.slice(0, i)).width - shift, 0, room);
    const spot = (d: number, up: number): Point => {
      const p = line.getPointAtLength(d), q0 = line.getPointAtLength(Math.max(0, d - 1)), q1 = line.getPointAtLength(d + 1);
      const n = Math.hypot(q1.x - q0.x, q1.y - q0.y) || 1;
      return [p.x + ((q1.y - q0.y) / n) * up, p.y - ((q1.x - q0.x) / n) * up];
    };
    const on = document.activeElement === input, from = x(input.selectionStart ?? 0), to = x(input.selectionEnd ?? 0), any = on && to > from;
    const span = any ? run(from, 0, to, 0).map((p) => p[0]) : [];
    part("picked").setAttribute("d", any ? path([...span.map((d) => spot(d, 18)), ...span.reverse().map((d) => spot(d, -6))]) + "Z" : "");
    caret.style.visibility = on && !any ? "visible" : "hidden";
    caret.setAttribute("d", path([spot(from, -5), spot(from, 17)]));
    if (from !== caretAt) { caretAt = from; caret.getAnimations().forEach((k) => { k.currentTime = 0; }); }
  }

  // Two springs, as in the figure: where the push is, and how high.
  const way = () => (form.dataset.bend === "down" ? -1 : 1);
  const spring = (x: number): Spring => ({ x, v: 0, t: x }), a = spring(REST.a), h = spring(REST.h * way());
  function step(p: Spring, dt: number) {
    for (let i = 0; i < 4; i++) { p.v += ((p.t - p.x) * 100 - p.v * 18) * (dt / 4); p.x += p.v * (dt / 4); }
    if (calm.matches || (Math.abs(p.t - p.x) < 1e-4 && Math.abs(p.v) < 1e-3)) { p.x = p.t; p.v = 0; }
    return p.x !== p.t;
  }
  let frame = 0, last = 0;
  function tick(now: number) {
    const dt = clamp((now - last) / 1000, 0, 0.05);
    last = now;
    const moving = [step(a, dt), step(h, dt)].some(Boolean);
    draw(a.x, h.x);
    frame = moving ? requestAnimationFrame(tick) : 0;
  }
  function wake() { if (!gone && !frame && L) { last = performance.now(); frame = requestAnimationFrame(tick); } }

  let over: number | null = null;
  /** Bends towards the pointer; without one, towards the control the keyboard is on; else back to rest. */
  function aim() {
    const on = document.activeElement;
    const u = over ?? (on === button ? (KEY[0] + KEY[2]) / 2 / L : on === input ? (TEXT[0] + TEXT[1]) / 2 / L : null);
    a.t = u === null ? REST.a : clamp(u, 0.18, 0.82);
    h.t = (u === null ? REST.h : HIGH) * way();
    wake();
  }
  // The stage never moves, so the bar rising under the pointer cannot change where it is aimed.
  const point = (e: PointerEvent) => { over = (e.clientX - stage.getBoundingClientRect().left - PAD) / L; aim(); };
  const lift = () => { over = null; aim(); };
  stage.addEventListener("pointermove", point, on);
  stage.addEventListener("pointerdown", point, on);
  stage.addEventListener("pointerleave", lift, on);
  stage.addEventListener("pointercancel", lift, on);
  form.addEventListener("focusin", aim, on);
  form.addEventListener("focusout", () => setTimeout(aim), on);
  for (const type of ["input", "keydown", "keyup", "select", "scroll"]) input.addEventListener(type, wake, on);
  document.addEventListener("selectionchange", wake, on);

  const size = new ResizeObserver(layout);
  size.observe(form);
  layout();

  return {
    /** Draws again: call it after changing the field from outside. */
    wake,
    /** Heads for where it should now be: call it after data-bend changes. */
    aim,
    destroy: () => {
      gone = true;
      ears.abort();
      size.disconnect();
      cancelAnimationFrame(frame);
    },
  };
}
