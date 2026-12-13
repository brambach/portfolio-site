/* The hour the print shows. Left alone it's the real hour at the lake, checked every few seconds. Take hold
   of the sun and it's whatever you make it: the hand moves it directly, a flick carries it on and lets it
   settle, a tap sends it to the next good light on a spring. Everything that follows the light subscribes
   here, so the sky, the page's paper and the caption always agree. */
import { hourAtLake, wrap24 } from './sky';

type Listener = (hs: number) => void;
const listeners = new Set<Listener>();
const param = typeof location === 'undefined' ? null : new URLSearchParams(location.search).get('t');
const asked = param !== null && Number.isFinite(Number(param)) ? wrap24(Number(param)) : null;

let hs = asked ?? hourAtLake();
let held = asked !== null;          // true once the visitor (or a shared link) has set the hour
let raf = 0, vel = 0, goal: number | null = null, last = 0, timer = 0;

const emit = () => listeners.forEach(f => f(hs));
const stop = () => { if (raf) cancelAnimationFrame(raf); raf = 0; vel = 0; goal = null; };

function step(now: number) {
  const dt = Math.min(.05, (now - last) / 1000 || .016); last = now;
  if (goal !== null) {
    // A critically damped spring: quick away, no overshoot, a long soft arrival.
    const k = 26, c = 2 * Math.sqrt(k);
    vel += (k * (goal - hs) - c * vel) * dt;
    hs += vel * dt;
    if (Math.abs(goal - hs) < .004 && Math.abs(vel) < .02) { hs = goal; goal = null; vel = 0; }
  } else {
    hs += vel * dt;
    vel *= Math.exp(-dt / .38);
    if (Math.abs(vel) < .03) vel = 0;
  }
  emit();
  raf = goal !== null || vel ? requestAnimationFrame(step) : 0;
  if (!raf) hs = wrap24(hs);
}
const run = () => { if (!raf) { last = performance.now(); raf = requestAnimationFrame(step); } };

export const clock = {
  /** Set the hour with no easing. The capture scripts step the day one frame at a time with this. */
  set(h: number) { stop(); held = true; hs = h; emit(); },
  get: () => hs,
  held: () => held,
  /** The hour a shared link asked for, if it did. */
  asked,
  subscribe(f: Listener) {
    listeners.add(f);
    if (!timer && typeof window !== 'undefined') timer = window.setInterval(() => { if (!held && !raf) { hs = hourAtLake(); emit(); } }, 15000);
    return () => { listeners.delete(f); };
  },
  /** The hand has it: set the hour directly. */
  hold(h: number) { stop(); held = true; hs = h; emit(); },
  /** Let go with some speed, in hours a second. */
  fling(v: number) { goal = null; vel = Math.max(-40, Math.min(40, v)); if (vel) run(); },
  /** Travel forward (or back) to an hour, the short way unless told otherwise. */
  go(h: number, forward = false) {
    held = true;
    let d = wrap24(h - hs); if (!forward && d > 12) d -= 24;
    goal = hs + d; run();
  },
  /** Back to the real hour. */
  now() { held = false; const h = hourAtLake(); let d = wrap24(h - hs); if (d > 12) d -= 24; goal = hs + d; run(); },
};

if (typeof window !== 'undefined') (window as unknown as { lakeClock?: typeof clock }).lakeClock = clock;
