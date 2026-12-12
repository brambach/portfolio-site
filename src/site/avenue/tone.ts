import { useEffect, type RefObject } from 'react';
import { LOOK } from '../look';
import { clamp, nudge, onScroll, soft } from './feel';

/* Paper and ink, following the scroll. Each section says which it is (data-tone); where two sections of different tones
   meet, the page turns from one to the other while that edge crosses the middle of the screen, over a bit more than
   half a screen of scroll, so the color moves only as fast as the hand does and stops when it stops. The two colors
   are mixed in OKLab, where a step is the same size to the eye all the way from paper to ink, so nothing hangs in a
   muddy middle and nothing lurches at the ends. The page behind the page and the browser bar follow along. */

export const PAPER = '#f4f3ef';
export const INK = '#0d0d0d';

/* Each tone is a pair: the page and the words on it. The avenue's are paper and ink, swapped. The living world
   (src/site/world) is night all the way down: a dusk violet for the light sections and the lake's own night for the
   dark ones, with moonlit words on both. */
const WORLD = LOOK === 'world';
export const TONES = WORLD
  ? { light: { bg: '#110d22', fg: '#ebe6fa' }, dark: { bg: '#0b0817', fg: '#f3effd' } }
  : { light: { bg: PAPER, fg: INK }, dark: { bg: INK, fg: PAPER } };

type Lab = [number, number, number];
const lin = (c: number) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);
const gam = (c: number) => (c <= 0.0031308 ? 12.92 * c : 1.055 * c ** (1 / 2.4) - 0.055);

function toLab(hex: string): Lab {
  const n = parseInt(hex.slice(1), 16);
  const [r, g, b] = [(n >> 16) & 255, (n >> 8) & 255, n & 255].map(v => lin(v / 255));
  const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b);
  const m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b);
  const s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);
  return [
    0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s,
    1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s,
    0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s,
  ];
}

function toHex([L, a, b]: Lab) {
  const l = (L + 0.3963377774 * a + 0.2158037573 * b) ** 3;
  const m = (L - 0.1055613458 * a - 0.0638541728 * b) ** 3;
  const s = (L - 0.0894841775 * a - 1.291485548 * b) ** 3;
  const rgb = [
    4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s,
    -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s,
    -0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s,
  ];
  return '#' + rgb.map(v => Math.round(clamp(gam(clamp(v))) * 255).toString(16).padStart(2, '0')).join('');
}

const P = toLab(TONES.light.bg), I = toLab(TONES.dark.bg), PF = toLab(TONES.light.fg), IF = toLab(TONES.dark.fg);
const mix = (a: Lab, b: Lab, t: number): Lab => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
const css = ([L, a, b]: Lab) => `oklab(${L.toFixed(4)} ${a.toFixed(4)} ${b.toFixed(4)})`;
const oklab = typeof CSS !== 'undefined' && typeof CSS.supports === 'function' && CSS.supports('color', 'oklab(0.5 0 0)');

let bar = '';
/** Paints the browser bar and the page behind the page: 0 is paper, 1 is ink. */
export function paintPage(t: number) {
  const c = toHex(mix(P, I, t));
  document.documentElement.style.background = c;
  // The browser's own bar moves in small steps: it's repainted outside the page and doesn't need every frame.
  const step = toHex(mix(P, I, Math.round(t * 24) / 24));
  if (step !== bar) {
    bar = step;
    const meta = document.querySelector<HTMLMetaElement>('meta[name="theme-color"]');
    if (meta) meta.content = step;
  }
}

/** Sets the page's two colors for a tone between paper (0) and ink (1). The words turn a little faster than the paper
 *  under them, so the moment they're the same gray is as short as it can be. */
function paint(r: HTMLElement, t: number) {
  const bg = mix(P, I, t), fg = mix(PF, IF, soft((t - 0.5) * 1.5 + 0.5));
  r.style.setProperty('--bgc', oklab ? css(bg) : toHex(bg));
  r.style.setProperty('--fgc', oklab ? css(fg) : toHex(fg));
  r.dataset.tone = t > 0.5 ? 'dark' : 'light';
  paintPage(t);
}

/** Turns the page between paper and ink as its sections pass. */
export function useScrollTone(root: RefObject<HTMLElement | null>, enabled = true) {
  useEffect(() => {
    if (!enabled) return;
    const r = root.current;
    if (!r) return;
    const secs = [...r.querySelectorAll<HTMLElement>('[data-tone]')];
    const dark = (s: HTMLElement) => (s.dataset.tone === 'dark' ? 1 : 0);
    let first = 0, edges: { at: number; d: number }[] = [];
    const measure = () => {
      const y = scrollY;
      first = secs.length ? dark(secs[0]) : 0;
      edges = [];
      let prev = first;
      for (const s of secs.slice(1)) {
        const t = dark(s);
        if (t !== prev) edges.push({ at: s.getBoundingClientRect().top + y, d: t - prev });
        prev = t;
      }
    };
    measure();
    const ro = typeof ResizeObserver === 'function' ? new ResizeObserver(() => { measure(); nudge(); }) : null;
    ro?.observe(r);
    // Turning the page restyles everything under it, every frame of the turn. A section well off the screen is held in
    // its own colors instead (it can't be seen, so it can't be wrong), which spares the browser the whole of it; it
    // rejoins the page's colors a screen before it comes into view.
    const pin = (s: HTMLElement, on: boolean) => {
      if (on === s.classList.contains('av-pin')) return;
      s.classList.toggle('av-pin', on);
      if (on) {
        s.style.setProperty('--bgc', dark(s) ? TONES.dark.bg : TONES.light.bg);
        s.style.setProperty('--fgc', dark(s) ? TONES.dark.fg : TONES.light.fg);
      } else {
        s.style.removeProperty('--bgc');
        s.style.removeProperty('--fgc');
      }
    };
    const io = typeof IntersectionObserver === 'function'
      ? new IntersectionObserver(es => es.forEach(e => pin(e.target as HTMLElement, !e.isIntersecting)), { rootMargin: '100% 0px' })
      : null;
    secs.forEach(s => io?.observe(s));
    let last = -1;
    const stop = onScroll((y, vh) => {
      // An edge is halfway through its turn when it's a little above the middle of the screen, so the new section has
      // most of the screen by then. Coming off the name, that's the moment the name is nearly in the bar.
      const line = y + vh * 0.45, zone = Math.max(340, vh * 0.62);
      let t = first;
      for (const e of edges) t += e.d * soft((line - e.at) / zone + 0.5);
      t = clamp(t);
      if (Math.abs(t - last) < 0.0004) return;
      last = t;
      return () => paint(r, t);
    });
    return () => { stop(); ro?.disconnect(); io?.disconnect(); secs.forEach(s => pin(s, false)); bar = ''; paintPage(0); };
  }, [root, enabled]);
}
