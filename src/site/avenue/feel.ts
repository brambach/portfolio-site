import { offset, SPRINGS } from './spring';

/* How the avenue look feels under the hand. Scrolling is the browser's own, on every device: nothing sits between the
   wheel or the finger and the page. A link to a spot on the page, or a part that sends the page somewhere, glides
   there on a spring, and any wheel, touch or key from the visitor stops the glide on the spot. Also the one scroll
   loop every scroll-driven part of the page hangs off, so they all read the same scroll position in the same frame. */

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

/* The glide: the page's scroll on the glide spring (spring.ts). It moves the page and draws every scroll part in the
   same frame, so nothing trails the page. */
let glide = 0;
const stopGlide = () => { if (glide) { cancelAnimationFrame(glide); glide = 0; } };
const STOPS = ['wheel', 'touchstart', 'keydown', 'pointerdown'] as const;

function glideTo(y: number) {
  stopGlide();
  const max = Math.max(0, document.documentElement.scrollHeight - window.innerHeight);
  const to = clamp(y, 0, max), x0 = window.scrollY - to, t0 = performance.now();
  const step = (now: number) => {
    const x = offset(SPRINGS.glide, x0, 0, Math.max(0, now - t0) / 1000);
    if (Math.abs(x) < 0.5) { window.scrollTo(0, to); glide = 0; draw(); return; }
    window.scrollTo(0, to + x);
    draw();
    glide = requestAnimationFrame(step);
  };
  glide = requestAnimationFrame(step);
}

/** Scroll to a spot on the page: a glide, or a jump when asked or under reduced motion. */
export function scrollToY(y: number, immediate = false) {
  if (immediate || reduced() || testing()) { stopGlide(); window.scrollTo(0, y); return; }
  glideTo(y);
}

let gliding = false;
/** Links to a spot on the same page glide there instead of jumping. The skip link keeps the browser's own jump, so
 *  focus goes with it. */
export function glideLinks() {
  if (gliding || typeof window === 'undefined') return;
  gliding = true;
  STOPS.forEach(e => addEventListener(e, stopGlide, { passive: true }));
  document.addEventListener('click', e => {
    if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    const a = (e.target as Element).closest?.('a');
    if (!a || !a.closest('.av')) return;
    // Tahoe uses native fragment history, focus and scroll margins.
    if (a.closest('.th')) return;
    const href = a.getAttribute('href') ?? '';
    if (!href.startsWith('#') || href === '#main') return;
    const target = href === '#top' ? document.body : document.getElementById(href.slice(1));
    if (!target) return;
    e.preventDefault();
    // A spot that asks for room above it (scroll-margin-top, for the bar) gets it, as the browser's own jump would.
    const room = href === '#top' ? 0 : parseFloat(getComputedStyle(target).scrollMarginTop) || 0;
    scrollToY(href === '#top' ? 0 : target.getBoundingClientRect().top + window.scrollY - room);
  });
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
/** Draws every part now, in this frame, instead of on the next. */
function draw() { if (raf) { cancelAnimationFrame(raf); raf = 0; } run(); }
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
    addEventListener('site:settle', draw);
  }
  tick();
  return () => { parts.delete(part); };
}
/** Asks every part to run again on the next frame (after a layout change, say). */
export const nudge = tick;
