import {
  BIRD_EVERY, DRESS, FISH_EVERY, MAX_PARTICLES, PALETTES, SEASON_HOLD, SEASONS, SWING_PUSH, WIND, YEAR_SECONDS,
  type Palette, type Season,
} from './config';
import { groundAt, lakeAt, type Layout } from './layout';

/* Everything that moves, on the CPU: the year, the breeze, the swing, what's in the air, and the odd fish or bird.
   It hands the shader plain numbers each frame (sim.ts → engine.ts → uniforms), and the HUD reads the same numbers,
   so what it says is what's on screen. */

const rnd = (a: number, b: number) => a + Math.random() * (b - a);
const smooth = (t: number) => t * t * (3 - 2 * t);

export const KIND = { petal: 1, pollen: 2, firefly: 3, butterfly: 4, leafA: 5, leafB: 6, leafC: 7, flake: 8 } as const;

type P = {
  kind: number; x: number; y: number; vx: number; vy: number; r: number;
  age: number; life: number; phase: number; a: number;
  /** Where it settles (its y), what it settles on, and how long it has been there. */
  land: number; on: 'air' | 'water' | 'grass'; rest: number; hx: number; hy: number;
};

export type Rgb = [number, number, number];
const hex = (h: string): Rgb => [parseInt(h.slice(1, 3), 16) / 255, parseInt(h.slice(3, 5), 16) / 255, parseInt(h.slice(5, 7), 16) / 255];
const RGB = Object.fromEntries(SEASONS.map(s => [s, Object.fromEntries(Object.entries(PALETTES[s]).map(([k, v]) => [k, hex(v)]))])) as Record<Season, Record<keyof Palette, Rgb>>;

export class Sim {
  t = 0;
  year = 0;
  season: Season = 'spring';
  /** The two seasons being blended and how far (0 is all `from`). */
  from: Season = 'spring'; to: Season = 'summer'; blend = 0;
  colors = {} as Record<keyof Palette, Rgb>;
  dress = { leaf: 1, bloom: 0, fall: 0, snow: 0 };
  windPhase = 0; windStrength = 1;
  swing = 0.03; swingV = 0;
  ps: P[] = [];
  fish = { on: false, t: 0, x: 0, y: 0, dir: 1, next: rnd(FISH_EVERY[0] * 0.5, FISH_EVERY[1] * 0.6) };
  bird = { on: false, t: 0, y: 0, dir: 1, dur: 7, next: rnd(3, BIRD_EVERY[1] * 0.6) };
  ripples: { x: number; y: number; age: number; k: number }[] = [];
  /** The holiday: through winter the night comes down and the lights come on (lights and night, 0 to 1). */
  holiday = false; lights = 0; night = 0;
  /** Where a visitor has asked the year to go (a fraction of a year), or null to let it run. */
  target: number | null = null;
  private yv = 0;
  /** How fast the year runs: 1 is one year every YEAR_SECONDS, 0 holds it still. */
  pace = 1;
  /** A shooting star, from a tap on the night sky. */
  shoot = { on: false, x: 0, y: 0, t: 0 };
  private ambient = rnd(2, 4);
  private spawn: Record<string, number> = {};

  constructor(public L: Layout, yearAt: number) { this.year = yearAt * YEAR_SECONDS; this.seasons(); }

  /** Where the year is: which seasons, how far between them, and their colours and dress. */
  private seasons() {
    // `at`, not year % 1: a year wound back past its start (the warm up under reduced motion) is negative.
    const q = this.at * 4;
    const i = Math.floor(q), f = q - i;
    const b = smooth(Math.max(0, (f - SEASON_HOLD) / (1 - SEASON_HOLD)));
    this.from = SEASONS[i % 4]; this.to = SEASONS[(i + 1) % 4]; this.blend = b;
    this.season = b < 0.5 ? this.from : this.to;
    const A = RGB[this.from], B = RGB[this.to];
    for (const k of Object.keys(A) as (keyof Palette)[]) this.colors[k] = [0, 1, 2].map(j => A[k][j] + (B[k][j] - A[k][j]) * b) as Rgb;
    const da = DRESS[this.from], db = DRESS[this.to];
    this.dress.leaf = da.leaf + (db.leaf - da.leaf) * b;
    this.dress.bloom = da.bloom + (db.bloom - da.bloom) * b;
    this.dress.fall = da.snow + (db.snow - da.snow) * b;
  }

  /** How much of a season is in the air right now (0 to 1). */
  weight(s: Season) { return (this.from === s ? 1 - this.blend : 0) + (this.to === s ? this.blend : 0); }

  setLayout(L: Layout) {
    this.L = L;
    // Things resting on the old ground would float or sink on the new one; let them go.
    this.ps = this.ps.filter(p => p.on === 'air' && Math.abs(p.x) < L.aspect / 2 + 0.05);
  }

  /** Where the year is, as a fraction (0 the start of spring). */
  get at() { return (((this.year / YEAR_SECONDS) % 1) + 1) % 1; }

  /** Lights and night for the year as it stands. */
  private wantLights() {
    if (!this.holiday) return 0;
    const w = Math.min(1, Math.max(0, (this.weight('winter') - 0.3) / 0.55));
    return smooth(w);
  }

  /** Jumps whatever eases (snow on the ground, the lights) straight to where it's heading: for a still frame. */
  settle() {
    this.seasons();
    this.dress.snow = this.dress.fall;
    this.lights = this.wantLights();
    this.night = this.lights;
  }

  step(dt: number) {
    this.t += dt;
    if (this.target !== null) {
      // Toward where the visitor is dragging, the short way round the year, on a spring that settles without a bounce.
      const Y = YEAR_SECONDS, d = ((((this.target * Y - this.year) % Y) + Y * 1.5) % Y) - Y / 2;
      const w = 7;
      this.yv += (w * w * d - 2 * w * this.yv) * dt;
      this.year += this.yv * dt;
    } else {
      this.yv *= Math.exp(-dt * 4);
      // In the holiday the year lingers in winter, so there's time to sit with the lights.
      const linger = this.holiday ? 1 - 0.6 * this.weight('winter') : 1;
      this.year += dt * this.pace * linger + this.yv * dt;
    }
    this.seasons();
    const glow = this.wantLights();
    this.lights += (glow - this.lights) * Math.min(1, dt * (this.target !== null ? 4 : 1.2));
    this.night += (this.lights - this.night) * Math.min(1, dt * 1.6);
    const L = this.L;

    // The breeze: a slow swell with the odd gust, never still, never strong.
    const t = this.t;
    this.windStrength = WIND * (0.62 + 0.28 * Math.sin(t * 0.13) + 0.16 * Math.sin(t * 0.37 + 1.3) + 0.1 * Math.sin(t * 0.91 + 0.4));
    this.windPhase += dt * (0.85 + 0.35 * this.windStrength);

    // The swing: a pendulum the breeze pushes, a little off its own beat, so it never settles into a metronome.
    const w0 = (2 * Math.PI) / 3.3;
    const push = SWING_PUSH * WIND * (0.55 + 0.45 * this.windStrength) * Math.sin(t * w0 * 0.97 + 0.6 * Math.sin(t * 0.07));
    const sub = 4, h = dt / sub;
    for (let k = 0; k < sub; k++) {
      const acc = -w0 * w0 * Math.sin(this.swing) - 0.55 * this.swingV + push;
      this.swingV += acc * h;
      this.swing += this.swingV * h;
    }

    // Snow on the ground builds through winter and melts in spring.
    const d = this.dress;
    const quick = this.target !== null ? 5 : 1;
    d.snow = Math.min(1, Math.max(0, d.snow + dt * quick * (d.fall > 0.3 ? 0.07 * d.fall : -0.09)));
    if (this.shoot.on && (this.shoot.t += dt) > 1) this.shoot.on = false;

    this.particles(dt);
    this.events(dt);

    for (const r of this.ripples) r.age += dt;
    this.ripples = this.ripples.filter(r => r.age < 4.5);
    if ((this.ambient -= dt) <= 0) {
      this.ambient = rnd(2.5, 5.5);
      const x = rnd(-L.aspect / 2 + 0.05, L.aspect / 2 - 0.05);
      if (lakeAt(x, L)) { const g = groundAt(x, L); this.ripple(x, rnd(g + 0.02, L.hz - 0.01), 0.45); }
    }
  }

  ripple(x: number, y: number, k = 1) {
    if (this.ripples.length >= 4) this.ripples.shift();
    this.ripples.push({ x, y, age: 0, k });
  }

  private add(kind: number, x: number, y: number, o: Partial<P> = {}) {
    if (this.ps.length >= MAX_PARTICLES) return;
    this.ps.push({ kind, x, y, vx: 0, vy: 0, r: 0.004, age: 0, life: 12, phase: Math.random() * 6.28, a: 0, land: -1, on: 'air', rest: 0, hx: x, hy: y, ...o });
  }

  /** Something drifting down from the crown chooses where it will come to rest: the lake if there's water under it
   *  (it floats off and sends out a ring), or the grass. */
  private landing(x: number): Pick<P, 'land' | 'on'> {
    const L = this.L, g = groundAt(x, L);
    if (lakeAt(x, L) && Math.random() < 0.6) return { land: rnd(g + 0.012, Math.min(L.hz - 0.01, g + 0.12)), on: 'air' };
    return { land: g - rnd(0.004, 0.05), on: 'air' };
  }

  private every(key: string, rate: number, dt: number) {
    this.spawn[key] = (this.spawn[key] ?? 0) + rate * dt;
    if (this.spawn[key] < 1) return false;
    this.spawn[key] -= 1;
    return true;
  }

  private particles(dt: number) {
    const L = this.L, [cx, cy, cw, ch] = L.crown, half = L.aspect / 2;
    const spring = this.weight('spring'), summer = this.weight('summer'), autumn = this.weight('autumn');
    const fromCrown = () => ({ x: cx + rnd(-cw, cw) * 0.95, y: cy + rnd(-ch * 0.9, ch * 0.2) });

    if (this.every('petal', 1.3 * spring, dt)) { const s = fromCrown(); this.add(KIND.petal, s.x, s.y, { r: 0.0035, life: 30, ...this.landing(s.x), vy: -rnd(0.02, 0.035) }); }
    if (this.every('pollen', 0.7 * (spring * 0.6 + summer), dt)) this.add(KIND.pollen, rnd(cx - cw * 0.3, cx + cw * 1.6), rnd(L.base, cy), { r: 0.0022, life: rnd(7, 11), vy: rnd(0.004, 0.01) });
    if (this.every('leaf', 1.7 * autumn, dt)) {
      const s = fromCrown();
      this.add(KIND.leafA + Math.floor(Math.random() * 3), s.x, s.y, { r: rnd(0.0035, 0.005), life: 40, ...this.landing(s.x), vy: -rnd(0.03, 0.05) });
    }
    const flies = this.ps.filter(p => p.kind === KIND.firefly).length;
    if (flies < Math.round(14 * summer) && this.every('firefly', 3, dt)) {
      const x = rnd(-half + 0.03, Math.min(half - 0.03, cx + cw * 1.6)), y = groundAt(x, L) + rnd(0.0, 0.16);
      this.add(KIND.firefly, x, y, { r: 0.0032, life: rnd(6, 11), hx: x, hy: y });
    }
    const flutter = this.ps.some(p => p.kind === KIND.butterfly);
    if (!flutter && summer > 0.6 && this.every('butterfly', 0.08, dt)) {
      const dir = Math.random() < 0.5 ? 1 : -1;
      this.add(KIND.butterfly, -dir * (half + 0.02), rnd(L.base - 0.08, L.base + 0.12), { r: 0.0055, life: 24, vx: dir * 0.03, hy: 0 });
    }

    const wind = this.windStrength;
    for (const p of this.ps) {
      p.age += dt;
      const fadeIn = Math.min(1, p.age / 0.8), fadeOut = Math.min(1, (p.life - p.age) / 1.5);
      switch (p.kind) {
        case KIND.firefly: {
          p.x = p.hx + Math.sin(p.age * 0.7 + p.phase) * 0.03 + Math.sin(p.age * 1.9) * 0.006;
          p.y = p.hy + Math.sin(p.age * 0.9 + p.phase * 2) * 0.018;
          p.a = Math.min(fadeIn, fadeOut) * Math.pow(Math.max(0, Math.sin(p.age * 1.6 + p.phase)), 3);
          break;
        }
        case KIND.butterfly: {
          p.x += p.vx * dt * (0.7 + 0.5 * Math.sin(p.age * 1.3));
          p.y += (Math.sin(p.age * 2.1) * 0.04 + Math.sin(p.age * 0.5) * 0.015) * dt;
          p.a = Math.min(fadeIn, fadeOut);
          if (Math.abs(p.x) > half + 0.04) p.age = p.life;
          break;
        }
        case KIND.pollen: {
          p.y += p.vy * dt;
          p.x += (0.008 * wind + Math.sin(p.age * 0.8 + p.phase) * 0.006) * dt;
          p.a = Math.min(fadeIn, fadeOut) * 0.75;
          break;
        }
        default: {
          // Petals and leaves: fall with a flutter, rest, then fade where they rest.
          if (p.on === 'air') {
            p.x += (0.012 * wind + Math.sin(p.age * 2.2 + p.phase) * 0.028) * dt;
            p.y += p.vy * dt * (0.8 + 0.3 * Math.sin(p.age * 3 + p.phase));
            p.a = fadeIn;
            if (p.y <= p.land) {
              p.y = p.land;
              const g = groundAt(p.x, this.L);
              p.on = p.land > g ? 'water' : 'grass';
              if (p.on === 'water') this.ripple(p.x, p.y, 0.55);
            }
          } else {
            p.rest += dt;
            if (p.on === 'water') { p.x += 0.006 * dt * (0.5 + wind); p.y += Math.sin(p.rest * 1.7 + p.phase) * 0.0006 * dt * 10; }
            const keep = p.on === 'water' ? 6 : 4.5;
            p.a = Math.max(0, 1 - Math.max(0, p.rest - keep * 0.4) / (keep * 0.6));
            if (p.rest > keep) p.age = p.life;
          }
          if (p.x > half + 0.03) p.age = p.life;
        }
      }
    }
    this.ps = this.ps.filter(p => p.age < p.life && p.y > -0.05 && p.y < 1.05);
  }

  private events(dt: number) {
    const L = this.L, half = L.aspect / 2, f = this.fish, b = this.bird;
    // A fish: out of the water in an arc, a ring where it leaves and another where it lands. Not through ice.
    if (!f.on && (f.next -= dt) <= 0) {
      f.next = rnd(FISH_EVERY[0], FISH_EVERY[1]);
      const x = rnd(L.crown[0] + L.crown[2] * 0.9, half - 0.06);
      if (this.weight('winter') < 0.5 && lakeAt(x, L)) {
        const g = groundAt(x, L);
        Object.assign(f, { on: true, t: 0, x, y: rnd(g + 0.04, L.hz - 0.03), dir: Math.random() < 0.5 ? 1 : -1 });
        this.ripple(f.x, f.y, 0.9);
      }
    }
    if (f.on && (f.t += dt) > 0.95) { f.on = false; this.ripple(f.x + f.dir * 0.05, f.y, 1); }
    // A bird, crossing the sky with a few wingbeats and a glide.
    if (!b.on && (b.next -= dt) <= 0) {
      b.next = rnd(BIRD_EVERY[0], BIRD_EVERY[1]);
      Object.assign(b, { on: true, t: 0, y: rnd(0.7, 0.9), dir: Math.random() < 0.5 ? 1 : -1, dur: rnd(6, 9) * Math.max(0.6, L.aspect / 1.6) });
    }
    if (b.on && (b.t += dt) > b.dur) b.on = false;
  }

  /** A tap on the scene at x, y (scene units). The lake gets a ring, the willow shakes off whatever the season has
   *  in it, and the night sky sends a shooting star. Says what was touched. */
  tap(x: number, y: number): 'water' | 'tree' | 'sky' | 'grass' {
    const L = this.L, g = groundAt(x, L);
    if (y < L.hz && y > g && lakeAt(x, L)) { this.ripple(x, y, 1.1); return 'water'; }
    const [cx, cy, cw, ch] = L.crown;
    const inCrown = ((x - cx) / (cw * 1.1)) ** 2 + ((y - cy + ch * 0.6) / (ch * 2.2)) ** 2 < 1 && y > g;
    if (inCrown) {
      const s = this.season;
      for (let i = 0; i < 7; i++) {
        const px = x + rnd(-0.05, 0.05), py = y + rnd(-0.03, 0.03);
        if (s === 'summer') this.add(KIND.firefly, px, py, { r: 0.0032, life: rnd(4, 7), hx: px, hy: py });
        else if (s === 'winter') this.add(KIND.flake, px, py, { r: rnd(0.0028, 0.004), life: 20, ...this.landing(px), vy: -rnd(0.05, 0.08) });
        else if (s === 'spring') this.add(KIND.petal, px, py, { r: 0.0035, life: 30, ...this.landing(px), vy: -rnd(0.02, 0.035) });
        else this.add(KIND.leafA + Math.floor(Math.random() * 3), px, py, { r: rnd(0.0035, 0.005), life: 40, ...this.landing(px), vy: -rnd(0.03, 0.05) });
      }
      this.swingV += (Math.random() < 0.5 ? -1 : 1) * 0.25;
      return 'tree';
    }
    if (y > L.hz + 0.08) {
      if (this.night > 0.4 && !this.shoot.on) Object.assign(this.shoot, { on: true, x, y, t: 0 });
      return 'sky';
    }
    return 'grass';
  }

  /** The shooting star now: x, y, age, on. */
  shootNow(): [number, number, number, number] {
    const s = this.shoot;
    return s.on ? [s.x, s.y, s.t, 1] : [0, 0, 0, 0];
  }

  /** The fish now: x, y, angle, alpha. */
  fishNow(): [number, number, number, number] {
    const f = this.fish;
    if (!f.on) return [0, 0, 0, 0];
    const u = Math.min(1, f.t / 0.95), H = 0.065;
    const x = f.x + f.dir * 0.05 * u, y = f.y + 4 * H * u * (1 - u);
    const ang = Math.atan2(4 * H * (1 - 2 * u), f.dir * 0.05) + (f.dir < 0 ? Math.PI : 0);
    return [x, y, ang, Math.min(1, Math.min(u, 1 - u) * 12)];
  }

  /** The bird now: x, y, wing lift, alpha. */
  birdNow(): [number, number, number, number] {
    const b = this.bird;
    if (!b.on) return [0, 0, 0, 0];
    const u = b.t / b.dur, half = this.L.aspect / 2 + 0.05;
    const x = -b.dir * half + b.dir * 2 * half * u;
    const beating = Math.sin(b.t * 0.9) > -0.2;
    const wing = beating ? 0.5 + 0.5 * Math.sin(b.t * 11) : 0.35;
    return [x, b.y + Math.sin(b.t * 1.3) * 0.01, wing, 1];
  }

  /** What the corner says. */
  hud(): string {
    const s = this.season;
    const count = (k: number[]) => this.ps.filter(p => k.includes(p.kind)).length;
    const what = s === 'spring' ? `petals ${count([KIND.petal])}`
      : s === 'summer' ? `fireflies ${count([KIND.firefly])}`
      : s === 'autumn' ? `leaves ${count([KIND.leafA, KIND.leafB, KIND.leafC])}`
      : this.lights > 0.5 ? `lights on · snow ${Math.round(this.dress.snow * 100)}%` : `snow ${Math.round(this.dress.snow * 100)}%`;
    const deg = (this.swing * 180) / Math.PI;
    return `${s} · ${what} · swing ${deg >= 0 ? '+' : '−'}${Math.abs(deg).toFixed(1)}°`;
  }

  /** The particles packed for the shader. */
  pack(out: Float32Array) {
    out.fill(0);
    this.ps.forEach((p, i) => {
      const r = p.kind === KIND.firefly ? p.r * (0.8 + 0.4 * p.a) : p.r;
      out.set([p.x, p.y, r, p.kind + Math.min(0.999, Math.max(0, p.a)) * 0.999], i * 4);
    });
  }
}
