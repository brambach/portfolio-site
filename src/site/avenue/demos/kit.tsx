import { useCallback, useEffect, useRef, useState } from 'react';
import { reduced, testing } from '../feel';

/* What the four demos on the home share: a way to play a short script of steps, a way to know when a demo has come
   into view, and the rule that under reduced motion (and in tests) every script lands at once. */

/** Tells the page something happened in a demo (the butterfly answers it: lakeside/butterfly.ts). */
export function beat(id: string, kind: 'flick' | 'step' | 'glint' | 'double') {
  if (typeof window !== 'undefined') window.dispatchEvent(new CustomEvent('wd:demo-beat', { detail: { id, kind } }));
}

/** No waiting: every step happens at once. */
export const instant = () => reduced() || testing();

/** A script of steps, each after its own pause. Under reduced motion they all run at once, in order. Starting another
 *  script, or leaving the page, drops whatever was still waiting. */
export function useScript() {
  const ids = useRef<number[]>([]);
  const stop = useCallback(() => { ids.current.forEach(clearTimeout); ids.current = []; }, []);
  useEffect(() => stop, [stop]);
  const play = useCallback((steps: [ms: number, fn: () => void][]) => {
    stop();
    if (instant()) { steps.forEach(([, fn]) => fn()); return; }
    let at = 0;
    for (const [ms, fn] of steps) { at += ms; ids.current.push(window.setTimeout(fn, at)); }
  }, [stop]);
  return { play, stop };
}

/** True from the first time `share` of the element is on screen. */
export function useSeen<T extends HTMLElement>(share = 0.45) {
  const ref = useRef<T>(null);
  const [seen, setSeen] = useState(false);
  useEffect(() => {
    const el = ref.current;
    if (!el || typeof IntersectionObserver !== 'function') { setSeen(true); return; }
    const io = new IntersectionObserver(([e]) => { if (e.isIntersecting) { setSeen(true); io.disconnect(); } }, { threshold: share });
    io.observe(el);
    return () => io.disconnect();
  }, [share]);
  return [ref, seen] as const;
}

/** Splits `a, b` style text on backticks, so commands can be set as code. */
export const code = (s: string) => s.split('`').map((part, i) => (i % 2 ? { code: part } : { text: part }));

/** Round arrow: start over. */
export const Again = () => <svg className="dm-again" viewBox="0 0 20 20" aria-hidden="true"><path d="M15.5 10a5.5 5.5 0 1 1-1.8-4.1M15.5 3.8v3.4h-3.4" /></svg>;
