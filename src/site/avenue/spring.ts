
/* The one way things move in the avenue look when a hand sets them going: a damped spring, worked out exactly rather
   than stepped, so it lands in the same place at any frame rate. Four springs cover everything:

   - snappy: interface that answers a click (pills, panels, the command bar). Barely overshoots.
   - detent: something clicking into place (a toggle, a copied pill, a chip). A small, quick overshoot you can feel.
   - settle: words and pictures arriving. No overshoot, a long soft landing.
   - glide: the page itself moving to a spot. No overshoot, unhurried.

   A spring can be given a new target while it's moving and it carries its speed into the new move, so a gesture can
   change its mind halfway and nothing jerks. The same springs are written out as CSS linear() easings (springCss), so a
   CSS transition and a script move alike. Under reduced motion every spring lands at once. */

const reduced = () => typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;

export type Spring = { stiffness: number; damping: number; mass: number };

export const SPRINGS = {
  snappy: { stiffness: 520, damping: 40, mass: 1 },
  detent: { stiffness: 900, damping: 38, mass: 1 },
  settle: { stiffness: 140, damping: 24, mass: 1 },
  glide: { stiffness: 70, damping: 17, mass: 1 },
} satisfies Record<string, Spring>;

export type SpringName = keyof typeof SPRINGS;

/** Where a spring released at `x0` from its rest point, moving at `v0`, is after `t` seconds (0 is the rest point). */
export function offset(s: Spring, x0: number, v0: number, t: number) {
  const w = Math.sqrt(s.stiffness / s.mass), z = s.damping / (2 * Math.sqrt(s.stiffness * s.mass));
  if (z < 1) {
    const wd = w * Math.sqrt(1 - z * z);
    return Math.exp(-z * w * t) * (x0 * Math.cos(wd * t) + ((v0 + z * w * x0) / wd) * Math.sin(wd * t));
  }
  if (z === 1) return Math.exp(-w * t) * (x0 + (v0 + w * x0) * t);
  const r = Math.sqrt(z * z - 1), r1 = -w * (z - r), r2 = -w * (z + r);
  const c1 = (v0 - r2 * x0) / (r1 - r2);
  return c1 * Math.exp(r1 * t) + (x0 - c1) * Math.exp(r2 * t);
}

/** How long a spring takes to come within 1/1000 of the way and stay there, in seconds. */
export function settleTime(s: Spring) {
  let last = 0;
  for (let t = 0; t < 6; t += 1 / 240) if (Math.abs(offset(s, 1, 0, t)) > 0.001) last = t;
  return last + 1 / 240;
}

/** The spring as a CSS easing and a duration: `transition: transform var(--sp-detent-t) var(--sp-detent)`. */
export function springCss(s: Spring, points = 48) {
  const T = settleTime(s), out: string[] = [];
  for (let i = 0; i <= points; i++) {
    const v = 1 - offset(s, 1, 0, (T * i) / points);
    out.push(i === points ? '1' : String(Math.round(v * 10000) / 10000));
  }
  return { easing: `linear(${out.join(', ')})`, ms: Math.round(T * 1000) };
}

/** Puts every spring on the page as CSS variables (--sp-<name> and --sp-<name>-t), once. Browsers without linear()
 *  get a close cubic-bezier, so a transition still eases instead of snapping. */
let written = false;
export function writeSprings(root: HTMLElement = document.documentElement) {
  if (written || typeof CSS === 'undefined') return;
  written = true;
  const linear = typeof CSS.supports === 'function' && CSS.supports('transition-timing-function', 'linear(0, 1)');
  const near: Record<SpringName, string> = {
    snappy: 'cubic-bezier(.2, .9, .25, 1)', detent: 'cubic-bezier(.3, 1.35, .45, 1)', settle: 'cubic-bezier(.2, .8, .2, 1)', glide: 'cubic-bezier(.25, .8, .25, 1)',
  };
  for (const name of Object.keys(SPRINGS) as SpringName[]) {
    const { easing, ms } = springCss(SPRINGS[name]);
    root.style.setProperty(`--sp-${name}`, linear ? easing : near[name]);
    root.style.setProperty(`--sp-${name}-t`, `${ms}ms`);
  }
}

/** A value on a spring. `to()` sends it somewhere (and can be called mid-move); `onChange` hears every frame. */
export class Motion {
  value: number;
  target: number;
  private s: Spring;
  private x0 = 0;
  private v0 = 0;
  private t0 = 0;
  private raf = 0;
  private done: (() => void) | null = null;

  constructor(value: number, spring: Spring | SpringName, private onChange: (v: number) => void) {
    this.value = this.target = value;
    this.s = typeof spring === 'string' ? SPRINGS[spring] : spring;
  }

  /** The speed it's moving at right now, in units a second. */
  velocity(now = performance.now()) {
    if (!this.raf) return 0;
    const t = Math.max(0, (now - this.t0) / 1000), e = 1 / 1000;
    return (offset(this.s, this.x0, this.v0, t + e) - offset(this.s, this.x0, this.v0, Math.max(0, t - e))) / (t > e ? 2 * e : t + e);
  }

  to(target: number, opts: { spring?: Spring | SpringName; velocity?: number; onDone?: () => void } = {}) {
    if (opts.spring) this.s = typeof opts.spring === 'string' ? SPRINGS[opts.spring] : opts.spring;
    const now = performance.now();
    const v = opts.velocity ?? this.velocity(now);
    this.done = opts.onDone ?? null;
    this.target = target;
    if (reduced()) { this.jump(target); this.finish(); return this; }
    // The spring works in distance from where it's going; the speed it already has carries into the new move.
    this.x0 = this.value - target;
    this.v0 = v;
    this.t0 = now;
    if (!this.raf) this.raf = requestAnimationFrame(this.step);
    return this;
  }

  /** Puts it there at once, without moving. */
  jump(value: number) {
    cancelAnimationFrame(this.raf);
    this.raf = 0;
    this.value = this.target = value;
    this.onChange(value);
    return this;
  }

  stop() { cancelAnimationFrame(this.raf); this.raf = 0; this.done = null; }

  private finish() { const d = this.done; this.done = null; d?.(); }

  private step = (now: number) => {
    // A frame can be stamped a moment before the move began (a move started from another frame's callback), and a
    // test DOM stamps frames on a clock of its own. The move starts on that frame then, since a spring run backwards
    // in time grows without end.
    if (now < this.t0) this.t0 = now;
    const t = (now - this.t0) / 1000;
    const x = offset(this.s, this.x0, this.v0, t);
    const range = Math.abs(this.x0) + Math.abs(this.v0) * 0.05;
    if (Math.abs(x) < Math.max(1e-4, range * 1e-4) && Math.abs(this.velocity(now)) < Math.max(1e-3, range * 1e-3)) {
      this.raf = 0;
      this.value = this.target;
      this.onChange(this.value);
      this.finish();
      return;
    }
    this.value = this.target + x;
    this.onChange(this.value);
    this.raf = requestAnimationFrame(this.step);
  };
}
