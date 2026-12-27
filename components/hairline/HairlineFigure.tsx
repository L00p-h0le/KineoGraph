"use client";

import { useEffect, useLayoutEffect, useRef } from "react";
import { type Figure, type Mounted, tour } from "./engine";
import "./hairline.css";

const useIsoLayoutEffect = typeof window === "undefined" ? useEffect : useLayoutEffect;

/** The line colours, brightest first. A page can set its own through --hairline-hi, -edge, -mid, -lo and -plate. */
const TONES = {
  grey: "[--hl-hi:var(--hairline-hi,#232327)] [--hl-edge:var(--hairline-edge,#a4a4ac)] [--hl-mid:var(--hairline-mid,#c3c3c9)] [--hl-lo:var(--hairline-lo,#e0e0e4)] dark:[--hl-hi:var(--hairline-hi,#d0d6e0)] dark:[--hl-edge:var(--hairline-edge,#5b5d64)] dark:[--hl-mid:var(--hairline-mid,#3e3e44)] dark:[--hl-lo:var(--hairline-lo,#29292d)]",
  blue: "[--hl-hi:var(--hairline-hi,#1d4ed8)] [--hl-edge:var(--hairline-edge,#4f8df7)] [--hl-mid:var(--hairline-mid,#8db6fb)] [--hl-lo:var(--hairline-lo,#c4daff)] dark:[--hl-hi:var(--hairline-hi,#8fc0ff)] dark:[--hl-edge:var(--hairline-edge,#3b82f6)] dark:[--hl-mid:var(--hairline-mid,#2a5fb8)] dark:[--hl-lo:var(--hairline-lo,#1d4180)]",
};
/** What the shapes are filled with, to hide what is behind them: the colour of the page. */
const PLATE = "[--hl-plate:var(--hairline-plate,#ffffff)] dark:[--hl-plate:var(--hairline-plate,#08090a)]";

export interface HairlineProps {
  /** The drawing's one setting, from 0 to 1. @default 0.5 */
  intensity?: number;
  /** An unseen pointer shows what the drawing does, until a real one arrives. @default false */
  play?: boolean;
  /** Called with what the pointer is on, or "rest". */
  onRead?: (text: string) => void;
  /** What a screen reader hears. Each drawing has its own sentence. */
  label?: string;
  /** The colour of the lines. */
  tone?: keyof typeof TONES;
  className?: string;
}

/** Intensity to the drawing's own number: two straight lines that meet at 0.5. */
export function valueAt([lo, mid, hi]: Figure["range"], i: number) {
  i = Math.min(1, Math.max(0, i));
  return Math.round((i <= 0.5 ? lo + (i / 0.5) * (mid - lo) : mid + ((i - 0.5) / 0.5) * (hi - mid)) * 1000) / 1000;
}

/** Puts a drawing on the page. It draws itself inside the svg; React only starts it, sets it and takes it down. */
export function HairlineFigure({ figure, intensity = 0.5, play = false, onRead, label, tone = "grey", className = "" }: HairlineProps & { figure: Figure }) {
  const stage = useRef<HTMLDivElement>(null), svg = useRef<SVGSVGElement>(null);
  const mounted = useRef<Mounted>(null), said = useRef(onRead), value = valueAt(figure.range, intensity), now = useRef(value);

  useIsoLayoutEffect(() => { said.current = onRead; });
  useIsoLayoutEffect(() => {
    let text = "";
    const m = figure.mount({ stage: stage.current!, svg: svg.current!, read: (t) => { text = t; said.current?.(t); } }, now.current);
    if (!text) said.current?.("rest");
    mounted.current = m;
    return () => {
      m.destroy();
      mounted.current = null;
    };
  }, [figure]);
  useIsoLayoutEffect(() => {
    if (value === now.current) return;
    now.current = value;
    mounted.current?.set(value);
  }, [value]);
  useIsoLayoutEffect(() => (play ? tour(stage.current!, figure.tour) : undefined), [play, figure]);

  return (
    <div ref={stage} data-hairline={figure.name} role="img" aria-label={label ?? figure.means}
      className={`relative block aspect-5/4 touch-pan-y select-none ${PLATE} ${TONES[tone]} ${className}`}>
      <svg ref={svg} viewBox="0 0 400 320" aria-hidden="true" className="absolute inset-0 block size-full" />
    </div>
  );
}
