import type Lenis from 'lenis';

/* How the avenue look feels under the hand. Weighted wheel scrolling on a computer (the phone keeps its own), set up
   once the first time an avenue page mounts and kept while the visitor moves between pages, so nothing jumps on a page
   change. Off on touch screens, under reduced motion and in tests. Also the one scroll loop every scroll-driven part
   of the page hangs off, so they all read the same scroll position in the same frame. */

export const reduced = () => typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
export const finePointer = () => typeof matchMedia === 'function' && matchMedia('(hover: hover) and (pointer: fine)').matches;
export const testing = () => typeof navigator !== 'undefined' && /jsdom/i.test(navigator.userAgent);
export const clamp = (v: number, a = 0, b = 1) => Math.min(b, Math.max(a, v));
export const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
/** Fast out, long settle: the curve almost everything moves on. */
export const out = (t: number) => 1 - Math.pow(1 - t, 3);
export const inout = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
/** Zero speed at both ends and no kink anywhere: for anything that follows the scroll from one state to another. */
export const soft = (t: number) => { const x = clamp(t); return x * x * x * (x * (x * 6 - 15) + 10); };

let lenis: Lenis | null = null;
let loading = false;

/** Smooth, weighted wheel scrolling on a computer. Touch keeps the phone's own scrolling. */
export function smooth() {
  if (lenis || loading || testing() || reduced() || !finePointer()) return;
  loading = true;
  void import('lenis').then(({ default: L }) => {
    lenis = new L({ lerp: 0.085, smoothWheel: true, syncTouch: false, autoRaf: true, anchors: { offset: 0 } });
    // Lenis moves the page inside its own frame, so everything that follows the scroll moves in that same frame. Left to
    // the next frame, each part would trail the page by one frame and shiver against it.
    lenis.on('scroll', () => { if (raf) { cancelAnimationFrame(raf); raf = 0; } run(); });
  }).catch(() => { loading = false; });
}

/** Scroll to a spot on the page, weighted when it can be. */
export function scrollToY(y: number, immediate = false) {
  if (lenis) lenis.scrollTo(y, { immediate, force: true, duration: 1.4 });
  else window.scrollTo({ top: y, behavior: immediate || reduced() ? 'auto' : 'smooth' });
}

/** After a page swap: take the scroll where the page put it, without gliding there. */
export function resync() {
  lenis?.scrollTo(window.scrollY, { immediate: true, force: true });
}

/* One loop for everything that follows the scroll. Each part registers a function that's handed the scroll position
   and the viewport height, and they all run in the same animation frame, in two passes: every part measures first and
   hands back what it wants to change, then every change is made. Measuring after something on the page has changed
   makes the browser lay the page out again on the spot, once for every part that does it; this way it never has to. */
type Part = (y: number, vh: number) => void | (() => void);
const parts = new Set<Part>();
let raf = 0;
function run() {
  raf = 0;
  const y = window.scrollY, vh = window.innerHeight;
  const writes: (() => void)[] = [];
  parts.forEach(p => { const w = p(y, vh); if (w) writes.push(w); });
  writes.forEach(w => w());
}
function tick() { if (!raf && parts.size) raf = requestAnimationFrame(run); }
let listening = false;

/** Calls `part` on every scroll and resize, in one frame with every other part. A part measures, and returns a function
 *  that makes its changes. Returns the way to stop. */
export function onScroll(part: Part) {
  parts.add(part);
  if (!listening && typeof window !== 'undefined') {
    listening = true;
    addEventListener('scroll', tick, { passive: true });
    addEventListener('resize', tick);
    // A page swap (navigate.ts) has put the new page in and scrolled it: draw every part now, in this frame.
    addEventListener('site:settle', () => { if (raf) { cancelAnimationFrame(raf); raf = 0; } run(); });
  }
  tick();
  return () => { parts.delete(part); };
}
/** Asks every part to run again on the next frame (after a layout change, say). */
export const nudge = tick;
