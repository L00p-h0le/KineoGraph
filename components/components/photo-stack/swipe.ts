/** Moves the cards of a pile: drag or flick the front one away and it goes round to the back. It writes to the elements
    directly, once a frame while something moves, and tells `onFront` when another card comes to the front. */

interface Spring { x: number; v: number; t: number }
// Each card has a place on the table (x, y) and a depth in the pile (0 is the front).
interface Card { el: HTMLElement; i: number; x: Spring; y: Spring; deep: Spring; away: { x: number; y: number; z: number } | null }
interface Held { card: Card; id: number; x0: number; y0: number; dx: number; dy: number; trail: [number, number, number][] }

export function swipe(list: HTMLElement, onFront: (i: number) => void) {
  const calm = matchMedia("(prefers-reduced-motion: reduce)"), ears = new AbortController();
  const spring = (x: number): Spring => ({ x, v: 0, t: x });
  const cards = ([...list.children] as HTMLElement[]).map((el, i): Card => ({ el, i, x: spring(0), y: spring(0), deep: spring(Math.min(i, 3)), away: null }));
  const order = cards.slice();
  let held: Held | null = null, flights = 0, frame = 0, last = 0;

  function step(p: Spring, dt: number) {
    for (let i = 0; i < 4; i++) { p.v += ((p.t - p.x) * 190 - p.v * 24) * (dt / 4); p.x += p.v * (dt / 4); }
    if (calm.matches || (Math.abs(p.t - p.x) < 0.002 && Math.abs(p.v) < 0.02)) { p.x = p.t; p.v = 0; }
    return p.x !== p.t;
  }

  function tick(now: number) {
    const dt = Math.min(0.05, Math.max(0, (now - last) / 1000)), size = list.clientWidth;
    last = now;
    // While the front card is dragged, the ones behind it come up by as much.
    const lead = held ? Math.min(1, Math.hypot(held.dx, held.dy) / (size * 0.6)) : 0;
    let moving = false;
    order.forEach((c, i) => {
      if (held?.card === c) {
        c.x.x = c.x.t = held.dx; c.y.x = c.y.t = held.dy; c.deep.t = 0;
      } else if (c.away) {
        c.x.t = c.away.x * size * 1.3; c.y.t = c.away.y * size * 1.3;
        // Clear of the pile: only now may it change from over the others to under them, or back.
        if (Math.hypot(c.x.x, c.y.x) > size * 1.08) { c.away = null; moving = true; }
      }
      if (!c.away && held?.card !== c) { c.x.t = c.y.t = 0; c.deep.t = Math.min(Math.max(0, i - lead), 3); }
      for (const p of [c.x, c.y, c.deep]) if (step(p, dt)) moving = true;
      const turn = c.deep.x * 4 + (c.x.x / size) * 12;
      c.el.style.transform = `translate(${c.x.x}px, ${c.y.x}px) rotate(${turn}deg) scale(${1 - c.deep.x * 0.05})`;
      c.el.style.zIndex = String(c.away ? c.away.z : cards.length - i);
    });
    frame = moving ? requestAnimationFrame(tick) : 0;
  }
  function wake() { if (!frame) { last = performance.now(); frame = requestAnimationFrame(tick); } }

  /** Sends the front card out along (x, y) and round to the back; or, with `prev`, brings the last one round to the front. */
  function go(x: number, y: number, prev = false) {
    if (cards.length < 2) return;
    const c = prev ? order.pop()! : order.shift()!;
    if (prev) order.unshift(c); else order.push(c);
    c.away = calm.matches ? null : { x, y, z: prev ? 0 : 1000 - (flights++ % 900) };
    onFront(order[0].i);
    wake();
  }

  const on = { signal: ears.signal };
  list.addEventListener("pointerdown", (e) => {
    const c = order[0];
    if (held || e.button || !c?.el.contains(e.target as Node)) return;
    c.away = null;
    c.el.setPointerCapture(e.pointerId);
    c.el.toggleAttribute("data-held", true);
    // Picked up where it is, even on its way home.
    held = { card: c, id: e.pointerId, x0: e.clientX - c.x.x, y0: e.clientY - c.y.x, dx: c.x.x, dy: c.y.x, trail: [[e.timeStamp, e.clientX, e.clientY]] };
    wake();
  }, on);
  /** Trims the trail to the last 100ms and the one point before it, so slow devices with few events still give a true speed. */
  function recent(trail: Held["trail"], now: number) {
    while (trail.length > 1 && now - trail[1][0] > 100) trail.shift();
    return trail[0];
  }
  list.addEventListener("pointermove", (e) => {
    if (!held || e.pointerId !== held.id) return;
    held.dx = e.clientX - held.x0; held.dy = e.clientY - held.y0;
    held.trail.push([e.timeStamp, e.clientX, e.clientY]);
    recent(held.trail, e.timeStamp);
    wake();
  }, on);
  function drop(e: PointerEvent) {
    if (!held || e.pointerId !== held.id) return;
    const { card, dx, dy } = held, [t0, x0, y0] = recent(held.trail, e.timeStamp);
    const ms = Math.max(8, e.timeStamp - t0), vx = (e.clientX - x0) / ms, vy = (e.clientY - y0) / ms, far = Math.hypot(dx, dy);
    held = null;
    card.el.toggleAttribute("data-held", false);
    // Far enough, or flicked outwards. A cancelled touch is the page scrolling, so the card goes home.
    const flick = far > 24 && (vx * dx + vy * dy) / far > 0.2;
    if (e.type === "pointerup" && (far > list.clientWidth * 0.32 || flick)) {
      card.x.v = vx * 1000; card.y.v = vy * 1000;
      go(dx / far, dy / far);
    }
    wake();
  }
  // lostpointercapture follows pointerup, and is all there is if the browser takes the pointer away.
  for (const type of ["pointerup", "pointercancel", "lostpointercapture"] as const) list.addEventListener(type, drop, on);

  onFront(0);
  wake();
  return {
    next: () => go(-1, 0),
    previous: () => go(-1, 0, true),
    destroy: () => {
      ears.abort();
      cancelAnimationFrame(frame);
    },
  };
}
