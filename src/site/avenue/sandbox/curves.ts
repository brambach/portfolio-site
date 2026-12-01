import { offset, settleTime, springCss, SPRINGS, type Spring, type SpringName } from '../spring';

/* The sums behind the motion sandbox (Sandbox.tsx): where a spring or a curve has a thing at any moment, how long it
   takes and how far past the mark it goes, and the same motion written out to paste into CSS or Framer Motion. The
   springs are the site's own (spring.ts), so what the sandbox copies is exactly what the page moves on. */

export type Bezier = [number, number, number, number];

/** The site's four springs, by name. */
export const SPRING_PRESETS = Object.keys(SPRINGS) as SpringName[];

/** Four curves to start from. The last is the one this site moves almost everything on (--ease in avenue.css). */
export const CURVES: Record<string, Bezier> = {
  ease: [0.25, 0.1, 0.25, 1],
  'ease-out': [0, 0, 0.58, 1],
  'ease-in-out': [0.42, 0, 0.58, 1],
  'expo-out': [0.16, 1, 0.3, 1],
};

export const RANGE = {
  stiffness: { min: 50, max: 1200, step: 10 },
  damping: { min: 5, max: 80, step: 1 },
  mass: { min: 0.3, max: 4, step: 0.1 },
  ms: { min: 100, max: 2000, step: 10 },
} as const;

/** How far along a spring has a thing after `t` seconds, from 0 at the start to 1 on the mark. */
export const springAt = (s: Spring, t: number) => 1 - offset(s, 1, 0, t);

/** A cubic-bezier as a function of time (0 to 1) to how far along (0 at the start, 1 on the mark). */
export function bezier([x1, y1, x2, y2]: Bezier) {
  const cx = 3 * x1, bx = 3 * (x2 - x1) - cx, ax = 1 - cx - bx;
  const cy = 3 * y1, by = 3 * (y2 - y1) - cy, ay = 1 - cy - by;
  const sx = (u: number) => ((ax * u + bx) * u + cx) * u;
  const sy = (u: number) => ((ay * u + by) * u + cy) * u;
  const dx = (u: number) => (3 * ax * u + 2 * bx) * u + cx;
  return (x: number) => {
    if (x <= 0) return 0;
    if (x >= 1) return 1;
    // Newton's method finds the curve's own parameter for this time, and halving the range catches the few it can't.
    let u = x;
    for (let i = 0; i < 8; i++) {
      const e = sx(u) - x;
      if (Math.abs(e) < 1e-7) return sy(u);
      const d = dx(u);
      if (Math.abs(d) < 1e-6) break;
      u -= e / d;
    }
    let lo = 0, hi = 1;
    u = x;
    for (let i = 0; i < 50; i++) {
      const v = sx(u);
      if (Math.abs(v - x) < 1e-7) break;
      if (v < x) lo = u; else hi = u;
      u = (lo + hi) / 2;
    }
    return sy(u);
  };
}

/** The highest and lowest a motion goes, from samples of it. */
export function reach(f: (t: number) => number, T: number, n = 240) {
  let hi = 1, lo = 0;
  for (let i = 0; i <= n; i++) { const p = f((T * i) / n); if (p > hi) hi = p; if (p < lo) lo = p; }
  return { hi, lo };
}

/** What a spring does, in the numbers the sandbox shows: how long it takes to settle and how far past it goes. */
export function springStats(s: Spring) {
  const T = settleTime(s);
  return { T, ms: Math.round(T * 1000), over: reach(t => springAt(s, t), T).hi - 1 };
}

export function curveStats(p: Bezier) {
  return { over: reach(bezier(p), 1).hi - 1 };
}

/** The spring that matches one of the site's by name, if any. */
export const springName = (s: Spring) => SPRING_PRESETS.find(n => SPRINGS[n].stiffness === s.stiffness && SPRINGS[n].damping === s.damping && SPRINGS[n].mass === s.mass);
export const curveName = (p: Bezier) => Object.keys(CURVES).find(n => CURVES[n].every((v, i) => Math.abs(v - p[i]) < 1e-9));

const num = (v: number, d = 2) => String(Math.round(v * 10 ** d) / 10 ** d);

export type Out = 'css' | 'framer';

/** The spring to paste. In CSS it's a linear() easing that traces the spring point by point, with the time it takes. */
export function springCode(s: Spring, out: Out) {
  if (out === 'framer') return `transition={{ type: "spring", stiffness: ${num(s.stiffness, 0)}, damping: ${num(s.damping, 0)}, mass: ${num(s.mass, 1)} }}`;
  const { easing, ms } = springCss(s);
  return `transition: transform ${ms}ms ${easing};`;
}

export function curveCode(p: Bezier, ms: number, out: Out) {
  const pts = p.map(v => num(v)).join(', ');
  if (out === 'framer') return `transition={{ duration: ${num(ms / 1000, 2)}, ease: [${pts}] }}`;
  return `transition: transform ${Math.round(ms)}ms cubic-bezier(${pts});`;
}

/** The code as it's shown: a spring's linear() easing has dozens of points, so the middle ones are left out of sight.
 *  What's copied is the whole of it. */
export const brief = (code: string) => code.replace(/linear\(([^)]*)\)/, (all, list: string) => {
  const v = list.split(', ');
  return v.length > 8 ? `linear(${v.slice(0, 4).join(', ')}, … ${v.slice(-2).join(', ')})` : all;
});
