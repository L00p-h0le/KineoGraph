"use client";

import { type KeyboardEvent, type ReactNode, useEffect, useRef, useState } from "react";
import { sampleCards } from "./sample-cards";
import { swipe } from "./swipe";

export interface PhotoCard {
  /** Its name, said under the pile. */
  label: string;
  /** One element that fills the card: an <img>, or a drawing. */
  content: ReactNode;
}

const BUTTON = "size-11 cursor-pointer rounded-full border border-[#55555e] hover:border-[#d6d6dc] focus-visible:outline-2 focus-visible:outline-offset-3 focus-visible:outline-white";
const LINE = "m-auto fill-none stroke-current stroke-[1.8] [stroke-linecap:round] [stroke-linejoin:round]";

/** A pile of pictures. Drag or flick the front one away and the next comes up; the buttons and arrow keys do the same. The first card is on top. */
export function PhotoStack({ cards = sampleCards, className = "" }: { /** The pictures, top one first. Stand-in drawings until you give your own. */ cards?: PhotoCard[]; className?: string }) {
  const list = useRef<HTMLUListElement>(null), pile = useRef<ReturnType<typeof swipe>>(null);
  const [front, setFront] = useState(0), count = cards.length;

  useEffect(() => {
    const p = swipe(list.current!, setFront);
    pile.current = p;
    return p.destroy;
  }, [count]);

  function key(e: KeyboardEvent) {
    if (e.key === "ArrowRight") pile.current?.next();
    else if (e.key === "ArrowLeft") pile.current?.previous();
    else return;
    e.preventDefault();
  }

  return (
    <section role="group" aria-roledescription="carousel" aria-label="Photos" onKeyDown={key}
      className={`w-full overflow-hidden pt-14 pb-8 font-sans text-[15px]/[1.4] text-[#d6d6dc] ${className}`}>
      <ul ref={list} className="relative isolate mx-auto size-[min(300px,74vw)]">
        {cards.map((card, i) => (
          <li key={i} aria-hidden={i !== front} data-front={i === front || undefined}
            className="pointer-events-none absolute inset-0 origin-[90%_90%] touch-pan-y overflow-hidden rounded-3xl bg-white [box-shadow:0_0_0_1px_#0003,0_10px_30px_#0006] select-none *:pointer-events-none *:block *:size-full *:object-cover data-front:pointer-events-auto data-front:cursor-grab data-held:cursor-grabbing">
            {card.content}
          </li>
        ))}
      </ul>
      <nav aria-label="Photos" className="mt-11 flex items-center justify-center gap-3">
        <button type="button" aria-label="Previous photo" className={BUTTON} onClick={() => pile.current?.previous()}>
          <svg width="18" height="18" viewBox="0 0 18 18" aria-hidden="true" className={LINE}><path d="M11 4 6 9l5 5" /></svg>
        </button>
        <p aria-live="polite" className="min-w-[11em] text-center">{`${front + 1} of ${count} · ${cards[front]?.label ?? ""}`}</p>
        <button type="button" aria-label="Next photo" className={BUTTON} onClick={() => pile.current?.next()}>
          <svg width="18" height="18" viewBox="0 0 18 18" aria-hidden="true" className={LINE}><path d="m7 4 5 5-5 5" /></svg>
        </button>
      </nav>
    </section>
  );
}
