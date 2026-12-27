"use client";

import { type FormEvent, useEffect, useId, useRef, useState } from "react";
import { bendForm } from "./bend";
import "./bend-form.css";

export type Bend = "up" | "down";

// The real controls: unseen, laid over the drawing, moved with it.
const CONTROL = "absolute top-0 left-0 touch-manipulation opacity-0 [text-rendering:geometricPrecision]";
const PLACEHOLDER = "Your email", SUBMIT = "Get Started";

/**
 * An email sign-up bar that bends towards the pointer. `action` is the address that collects the sign-ups: it receives
 * a POST with one field, "email". Without one nothing is sent, and the form says so.
 */
export function BendForm({ action, bend = "up", className = "" }: { action?: string; bend?: Bend; className?: string }) {
  const form = useRef<HTMLFormElement>(null), bar = useRef<ReturnType<typeof bendForm>>(null), id = useId();
  const [status, setStatus] = useState({ text: "", bad: false }), [invalid, setInvalid] = useState(false), [busy, setBusy] = useState(false);
  const say = (text: string, bad = false) => setStatus({ text, bad });

  useEffect(() => {
    const b = bendForm(form.current!);
    bar.current = b;
    return b.destroy;
  }, []);
  useEffect(() => bar.current?.aim(), [bend]);

  async function submit(e: FormEvent) {
    e.preventDefault();
    if (busy) return;
    const input = form.current!.querySelector("input")!;
    input.value = input.value.trim();
    bar.current?.wake();
    // The browser's own email check, and its message in the visitor's language.
    const wrong = Object.assign(document.createElement("input"), { type: "email", required: true, value: input.value }).validationMessage;
    if (wrong) {
      setInvalid(true);
      say(wrong, true);
      input.focus();
      return;
    }
    if (!action) return say("Preview only: this email was not sent. Set the form's action to start collecting sign-ups.");
    setBusy(true);
    say("Sending…");
    try {
      const reply = await fetch(action, { method: "POST", body: new FormData(form.current!), headers: { Accept: "application/json" } });
      if (!reply.ok) throw new Error(String(reply.status));
      input.value = "";
      say("Thanks, you're signed up.");
    } catch {
      say("That didn't go through. Please try again.", true);
    }
    setBusy(false);
    bar.current?.wake();
  }

  return (
    <form ref={form} action={action} method="post" noValidate data-bend={bend} aria-busy={busy || undefined} onSubmit={submit}
      className={`group/bend w-full max-w-[660px] px-2 font-sans text-[17px]/[1.4] text-[#f4f4f6] ${className}`}>
      <div data-stage className="relative">
        <svg aria-hidden="true" className="pointer-events-none absolute inset-0 size-full overflow-visible">
          <defs><path id={`${id}line`} data-part="line" /><path id={`${id}key`} data-part="key-line" /></defs>
          <path data-part="bar" className="fill-[#161618] stroke-[#3a3a41] stroke-[1.5] group-has-[input:focus]/bend:stroke-[#a044f0] group-has-[input[aria-invalid=true]]/bend:stroke-[#ff8a8a]!" />
          <path data-part="tile" className="fill-[#9333ea]" />
          <path data-part="mail" className="fill-none stroke-white stroke-[1.8] [stroke-linejoin:round]" />
          <path data-part="picked" className="fill-[#9333ea] opacity-55" />
          <text data-part="value" className="fill-[#f4f4f6] whitespace-pre [text-rendering:geometricPrecision] data-hint:fill-[#9a9aa5]"><textPath href={`#${id}line`} /></text>
          <path data-part="caret" className="invisible animate-[bend-blink_1.1s_steps(1)_infinite] stroke-[#f4f4f6] stroke-[1.6]" />
          <path data-part="key" className="fill-[#9333ea] stroke-transparent stroke-[2.5] [transition:fill_.15s] group-aria-busy/bend:opacity-60 group-has-[button:focus-visible]/bend:stroke-white group-has-[button:hover]/bend:fill-[#a044f0]" />
          <text data-part="go" textAnchor="middle" className="fill-white font-[650] whitespace-pre [text-rendering:geometricPrecision]"><textPath href={`#${id}key`} startOffset="50%">{SUBMIT}</textPath></text>
        </svg>
        <label htmlFor={`${id}email`} className="absolute size-px overflow-hidden [clip-path:inset(50%)]">Email address</label>
        {/* type="text", not "email": browsers hide the caret position of email fields, and the curve needs it. */}
        <input id={`${id}email`} name="email" type="text" inputMode="email" autoComplete="email" autoCapitalize="off" spellCheck={false} placeholder={PLACEHOLDER} required
          aria-describedby={`${id}status`} aria-invalid={invalid || undefined} onInput={() => { setInvalid(false); say(""); }} className={CONTROL} />
        <button type="submit" className={`cursor-pointer ${CONTROL}`}>{SUBMIT}</button>
      </div>
      <p id={`${id}status`} role="status" className={`mt-3.5 min-h-[3em] text-center text-[15px] ${status.bad ? "text-[#ff8a8a]" : "text-[#9a9aa5]"}`}>{status.text}</p>
    </form>
  );
}
