"use client";

import { type CSSProperties, type KeyboardEvent, type PointerEvent, type MouseEvent, type ReactNode, useRef, useState } from "react";
import { sampleCards } from "./sample-cards";

export interface ToppleCard {
  title: string;
  /** Paths on a 24 × 24 grid, drawn as lines. */
  icon: ReactNode;
  src: string;
  alt: string;
}

/** Milliseconds between one card setting off and the next. */
const STEP = 80;

/* A card. Its transform reads from the right: tipped about its foot; stood further back along the way it faces; and the
   whole floor turned to the left and seen from a little above. So a card falls the way it faces, down the line of the stack. */
const CARD = `absolute left-0 top-[calc(var(--w)*.39)] h-[calc(var(--w)*.73)] w-(--w) z-[calc(9-var(--i))] cursor-pointer [-webkit-tap-highlight-color:transparent]
  grid grid-cols-[auto_1fr] grid-rows-[calc(var(--w)*.085)_1fr] items-center gap-x-[calc(var(--w)*.022)] gap-y-[calc(var(--w)*.014)] p-[calc(var(--w)*.014+1px)]
  origin-[50%_100%] transform-3d [transform:rotateX(-18deg)_rotateY(-18.5deg)_translateZ(calc(var(--i)*var(--w)*-.43))_rotateX(var(--tip,0deg))]
  [transition:transform_.8s_cubic-bezier(.45,.05,.15,1)_var(--wait)] motion-reduce:transition-none!
  data-down:pointer-events-none data-down:[--tip:-84deg]`;

/* The board itself, front (before) and back (after): once a card has tipped past the eye it shows a plain back, not its picture in reverse. */
const BOARD = `before:absolute before:inset-0 before:rounded-[calc(var(--w)*.036)] before:border before:border-[#ffffff1a] before:backface-hidden
  before:[background:linear-gradient(#3b3743,#2b2832)] before:[box-shadow:0_20px_44px_#0007] before:[transform:translateZ(-1px)] data-shown:before:border-[#ffffff52]
  after:absolute after:inset-0 after:rounded-[calc(var(--w)*.036)] after:border after:border-[#ffffff1a] after:backface-hidden
  after:[background:linear-gradient(#26232c,#38343f)] after:[transform:translateZ(-2px)_rotateX(180deg)]`;

/* Fading: a falling card is well on its way before it starts, and gone soon after it lands. */
const FADE = `*:backface-hidden *:[transition:opacity_.35s_ease-out_var(--wait)] motion-reduce:*:transition-none!
  before:[transition:opacity_.35s_ease-out_var(--wait),border-color_.25s] motion-reduce:before:transition-none!
  after:[transition:opacity_.35s_ease-out_var(--wait),border-color_.25s] motion-reduce:after:transition-none!
  data-down:*:opacity-0 data-down:*:[transition:opacity_.35s_ease-in-out_calc(var(--wait)+340ms)]
  data-down:before:opacity-0 data-down:before:[transition:opacity_.35s_ease-in-out_calc(var(--wait)+340ms)]
  data-down:after:opacity-0 data-down:after:[transition:opacity_.35s_ease-in-out_calc(var(--wait)+340ms)]`;

const LINE = "fill-none stroke-[1.8] [stroke-linecap:round] [stroke-linejoin:round]";
const BUTTON = "size-11 cursor-pointer rounded-full border border-[#6c6c76] hover:border-[#d6d6dc] focus-visible:outline-2 focus-visible:outline-offset-3 focus-visible:outline-white";

/** A stack of picture cards. Point at one, tap one, or use the buttons or arrow keys, and those in front of it topple away. The first card is the front one. */
export function ToppleCards({ cards = sampleCards, label, className = "" }: { /** The cards, front one first. Stand-in pictures until you give your own. */ cards?: ToppleCard[]; /** What a screen reader calls the stack. */ label: string; className?: string }) {
  const [at, setAt] = useState({ shown: 0, was: 0 });
  const shown = Math.min(at.shown, Math.max(0, cards.length - 1)), was = at.was;
  const list = useRef<HTMLUListElement>(null), busy = useRef(0), inside = useRef(false);

  /** Brings a card into view, chosen from the one now shown. Past either end it goes round. */
  const show = (choose: (shown: number) => number) => setAt((now) => {
    const n = (choose(now.shown) + cards.length) % cards.length;
    return n === now.shown ? now : { shown: n, was: now.shown };
  });
  const over = (e: PointerEvent | MouseEvent) => [...list.current!.children].indexOf((e.target as Element).closest("li")!);

  // A mouse chooses by pointing. Cards that are down let it through, so they cannot come back up under it.
  // After a click it waits for the cards to settle, or one getting up under the mouse would be chosen by accident.
  // Whether it has left is told from the list's own box, which is still, and not from the cards, which swing out of it.
  function leave() {
    if (!inside.current) return;
    inside.current = false;
    show(() => 0);
  }
  function move(e: PointerEvent) {
    if (e.pointerType !== "mouse") return;
    const r = list.current!.getBoundingClientRect(), i = over(e);
    if (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom) return leave();
    inside.current = true;
    if (e.timeStamp > busy.current && i >= 0) show(() => i);
  }
  // A press on the card in view topples it too; on one further back, it brings that one into view.
  function press(e: MouseEvent) {
    const i = over(e);
    if (i < 0) return;
    busy.current = e.timeStamp + 800 + cards.length * STEP;
    show((now) => (i === now ? i + 1 : i));
  }
  function key(e: KeyboardEvent) {
    if (e.key !== "ArrowRight" && e.key !== "ArrowLeft") return;
    e.preventDefault();
    show((now) => now + (e.key === "ArrowRight" ? 1 : -1));
  }

  return (
    <section aria-label={label} onPointerMove={move} onPointerLeave={(e) => e.pointerType === "mouse" && leave()} onKeyDown={key}
      className={`@container w-full overflow-hidden px-4 py-8 font-sans text-[15px]/[1.4] text-[#d6d6dc] ${className}`}>
      {/* --w is a card's width; the stack, its depth and the view of it all follow from that. */}
      <ul ref={list} onClick={press}
        className="relative mx-auto h-[calc(var(--w)*1.2)] w-[calc(var(--w)*1.22)] [--w:min(80cqw,520px)] perspective-[calc(var(--w)*3.9)] perspective-origin-[41%_12%]">
        {cards.map((card, i) => {
          // Those going down set off from the front; those getting up, from the last one down.
          const wait = Math.max(0, shown > was ? i - was : was - 1 - i) * STEP;
          return (
            <li key={i} aria-hidden={i !== shown} data-down={i < shown || undefined} data-shown={i === shown || undefined}
              style={{ "--i": i, "--wait": `${wait}ms` } as CSSProperties} className={`${CARD} ${BOARD} ${FADE}`}>
              <svg viewBox="0 0 24 24" aria-hidden="true" className={`ml-[calc(var(--w)*.014)] size-[calc(var(--w)*.062)] rounded-full bg-[#ffffff14] stroke-[#e9e8ee] p-[calc(var(--w)*.014)] ${LINE}`}>{card.icon}</svg>
              <h3 className="truncate text-[length:max(13px,calc(var(--w)*.034))] font-semibold text-[#f4f4f6]">{card.title}</h3>
              <img src={card.src} alt={card.alt} draggable={false} className="col-span-full size-full min-h-0 rounded-[calc(var(--w)*.026)] object-cover select-none [-webkit-user-drag:none]" />
            </li>
          );
        })}
      </ul>
      {/* Over the cards, which swing past it as they fall and get up; the space below is where the front one lands. */}
      <nav aria-label="Cards" className="relative z-1 mt-7 mb-[min(10cqw,60px)] flex items-center justify-center gap-3">
        <button type="button" aria-label="Previous card" className={BUTTON} onClick={() => show((now) => now - 1)}>
          <svg width="20" height="20" viewBox="0 0 20 20" aria-hidden="true" className={`m-auto stroke-current ${LINE}`}><path d="M12 4l-6 6 6 6" /></svg>
        </button>
        <p aria-live="polite" className="min-w-[11em] text-center">{`${shown + 1} of ${cards.length} · ${cards[shown]?.title ?? ""}`}</p>
        <button type="button" aria-label="Next card" className={BUTTON} onClick={() => show((now) => now + 1)}>
          <svg width="20" height="20" viewBox="0 0 20 20" aria-hidden="true" className={`m-auto stroke-current ${LINE}`}><path d="M8 4l6 6-6 6" /></svg>
        </button>
      </nav>
    </section>
  );
}
