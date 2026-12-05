import { AIR_MAX } from './fieldShaders';
import type { Sim } from './sim';

/* What drifts through the night air between the hero and the footer (air() in fieldShaders.ts): the season's own
   things, petals in spring, fireflies in summer, leaves in autumn and snow in winter, mixed as the year turns. They
   live on the screen at a depth behind the page, so a scroll carries them a little slower than the words; the ones
   that leave one edge come back in at the other, so the air is never empty and never crowded. The pointer brushes
   the falling ones aside and draws the fireflies a little nearer, and a fast scroll stirs them all. Under reduced
   motion they hold still, fixed to the page like everything else on it. */

const KIND = { petal: 1, firefly: 3, leaf: 5, snow: 8 } as const;
type Kind = keyof typeof KIND;

type P = {
  kind: Kind; id: number; x: number; y: number; ix: number; iy: number; r: number; depth: number;
  fall: number; age: number; life: number; phase: number; a: number;
};

const rnd = (a: number, b: number) => a + Math.random() * (b - a);

/** How many of each, on a computer, at the height of its season. A phone gets fewer. */
const COUNT: Record<Kind, number> = { petal: 12, firefly: 14, leaf: 14, snow: 30 };

export class Air {
  ps: P[] = [];
  w = 1440; h = 900;
  private still = false;
  private stir = 0;

  constructor(private phone: boolean) {}

  resize(w: number, h: number) {
    const sx = w / this.w, sy = h / this.h;
    for (const p of this.ps) { p.x *= sx; p.y *= sy; }
    this.w = w; this.h = h;
  }

  /** The air as if it had been going a while: for a still page, or the first frame. */
  fill(sim: Sim, still: boolean) {
    this.still = still;
    this.ps = [];
    this.top(sim, true);
    // Held still, each one shows as it was mid flight.
    if (still) for (const p of this.ps) p.a = p.kind === 'firefly' ? 0.55 : 1;
  }

  private want(sim: Sim): Record<Kind, number> {
    const k = this.phone ? 0.6 : 1;
    return {
      petal: Math.round(COUNT.petal * k * sim.weight('spring')),
      firefly: Math.round(COUNT.firefly * k * sim.weight('summer')),
      leaf: Math.round(COUNT.leaf * k * sim.weight('autumn')),
      snow: Math.round(COUNT.snow * k * sim.weight('winter')),
    };
  }

  /** Brings each kind up to what the season wants, anywhere in the air (at the start) or just off an edge. */
  private top(sim: Sim, anywhere: boolean) {
    const want = this.want(sim);
    for (const kind of Object.keys(want) as Kind[]) {
      let have = this.ps.filter(p => p.kind === kind && p.age < p.life).length;
      while (have < want[kind] && this.ps.length < AIR_MAX) {
        this.ps.push(this.make(kind, anywhere || kind === 'firefly'));
        have++;
      }
    }
  }

  private make(kind: Kind, anywhere: boolean): P {
    const depth = rnd(0.3, 0.85), near = 1.3 - depth;
    const r = (kind === 'snow' ? rnd(1.3, 2.3) : kind === 'firefly' ? rnd(1.9, 2.5) : kind === 'leaf' ? rnd(2.6, 3.6) : rnd(2.2, 3)) * near;
    const fall = kind === 'snow' ? rnd(16, 30) : kind === 'leaf' ? rnd(24, 40) : kind === 'petal' ? rnd(13, 22) : 0;
    const y = anywhere ? rnd(-0.2, 1.2) * this.h : rnd(-0.24, -0.2) * this.h;
    return {
      kind, id: kind === 'leaf' ? KIND.leaf + Math.floor(Math.random() * 3) : KIND[kind], x: rnd(0, this.w), y, ix: 0, iy: 0, r, depth,
      fall: fall * (0.6 + 0.6 * near), age: anywhere ? rnd(0, 8) : 0, life: kind === 'firefly' ? rnd(14, 26) : 1e9, phase: rnd(0, 6.28), a: 0,
    };
  }

  /** The page scrolled by dy (css px, down is positive). The air sits behind it, so it moves less. */
  scroll(dy: number) {
    for (const p of this.ps) {
      p.y -= dy * (this.still ? 1 : 1 - p.depth);
      // Gone off one edge, back in at the other, somewhere else along it.
      const H = this.h;
      if (p.y < -0.25 * H) { p.y += 1.5 * H; p.x = rnd(0, this.w); }
      else if (p.y > 1.25 * H) { p.y -= 1.5 * H; p.x = rnd(0, this.w); }
    }
    if (!this.still) this.stir = Math.min(1, this.stir + Math.abs(dy) / 900);
  }

  /** A tap in the air: everything near it is pushed out a little, and the fireflies light up. */
  tap(x: number, y: number) {
    for (const p of this.ps) {
      const dx = p.x - x, dy = p.y - y, d = Math.hypot(dx, dy);
      if (d > 220 || d < 1) continue;
      const k = (1 - d / 220) ** 2 * 140;
      p.ix += (dx / d) * k; p.iy += (dy / d) * k;
      if (p.kind === 'firefly') p.age = Math.max(p.age, 1);
    }
  }

  step(dt: number, sim: Sim, ptr: { x: number; y: number; vx: number; vy: number; on: boolean }, wind: number, wing?: { x: number; y: number; k: number }) {
    if (this.still) return;
    this.stir *= Math.exp(-dt * 2.2);
    for (const p of this.ps) {
      p.age += dt;
      const t = p.age + p.phase * 3, near = 1.3 - p.depth;
      let vx = 0, vy = 0;
      if (p.kind === 'firefly') {
        vx = 13 * Math.sin(t * 0.55 + p.phase) + 6 * Math.sin(t * 1.7);
        vy = 9 * Math.sin(t * 0.8 + p.phase * 2) + 3 * Math.cos(t * 1.3);
        const fade = Math.min(1, p.age / 1.5, (p.life - p.age) / 1.5);
        p.a = Math.max(0, fade) * (0.12 + 0.88 * Math.max(0, Math.sin(t * 1.25)) ** 4) * (1 + this.stir * 0.6);
      } else {
        const sway = p.kind === 'leaf' ? 30 : p.kind === 'petal' ? 15 : 7;
        vx = sway * Math.sin(t * (p.kind === 'leaf' ? 2.1 : p.kind === 'petal' ? 1.5 : 0.8)) + 10 * wind * near;
        vy = p.fall * (0.85 + 0.25 * Math.sin(t * 2.6));
        p.a = Math.min(1, p.age / 1.2);
      }
      // The pointer: the falling things are brushed aside and carried a little with it; the fireflies come nearer
      // and keep a polite distance.
      if (ptr.on) {
        const dx = p.x - ptr.x, dy = p.y - ptr.y, d = Math.hypot(dx, dy) || 1;
        if (p.kind === 'firefly') {
          if (d < 240) { const pull = d > 60 ? -(1 - d / 240) * 26 : (1 - d / 60) * 60; vx += (dx / d) * pull; vy += (dy / d) * pull; }
        } else if (d < 120) {
          const k = (1 - d / 120) ** 2;
          p.ix += ((dx / d) * 220 + ptr.vx * 0.5) * k * dt;
          p.iy += ((dy / d) * 220 + ptr.vy * 0.5) * k * dt;
        }
      }
      // The butterfly's wings push the falling things aside as it passes, and the fireflies drift toward its light.
      if (wing && wing.k > 0.05) {
        const dx = p.x - wing.x, dy = p.y - wing.y, d = Math.hypot(dx, dy) || 1;
        if (p.kind === 'firefly') { if (d < 220 && d > 50) { vx -= (dx / d) * 14 * wing.k; vy -= (dy / d) * 14 * wing.k; } }
        else if (d < 90) { const k = (1 - d / 90) ** 2 * wing.k; p.ix += (dx / d) * 160 * k * dt; p.iy += (dy / d) * 160 * k * dt; }
      }
      // A fast scroll stirs the air.
      if (this.stir > 0.02) { p.ix += (Math.random() - 0.5) * this.stir * 260 * dt; p.iy += (Math.random() - 0.5) * this.stir * 120 * dt; }
      const decay = Math.exp(-dt * 2.4);
      p.ix *= decay; p.iy *= decay;
      p.x += (vx + p.ix) * dt;
      p.y += (vy + p.iy) * dt;
      if (p.x < -20) p.x += this.w + 40; else if (p.x > this.w + 20) p.x -= this.w + 40;
      if (p.y > 1.25 * this.h) { p.y -= 1.5 * this.h; p.x = rnd(0, this.w); }
      else if (p.y < -0.25 * this.h) { p.y += 1.5 * this.h; p.x = rnd(0, this.w); }
    }
    // The season moves on: the ones it no longer wants go when they're out of sight, or fade; new ones come in.
    const want = this.want(sim);
    for (const kind of Object.keys(want) as Kind[]) {
      const mine = this.ps.filter(p => p.kind === kind && p.age < p.life);
      for (let i = want[kind]; i < mine.length; i++) {
        const p = mine[i];
        if (p.y < -0.1 * this.h || p.y > 1.1 * this.h) p.age = p.life;
        else if (p.kind !== 'firefly') p.life = Math.min(p.life, p.age + 2);
      }
    }
    this.ps = this.ps.filter(p => p.age < p.life);
    for (const p of this.ps) if (p.life - p.age < 2 && p.kind !== 'firefly') p.a = Math.min(p.a, (p.life - p.age) / 2);
    this.top(sim, false);
  }

  /** Packed for the shader: on the page (css px), so add the scroll. */
  pack(out: Float32Array, scrollY: number) {
    out.fill(0);
    this.ps.slice(0, AIR_MAX).forEach((p, i) => {
      const a = Math.min(0.999, Math.max(0, p.a * (1.1 - p.depth * 0.6)));
      out.set([p.x, p.y + scrollY, p.r, p.id + a * 0.999], i * 4);
    });
  }
}
