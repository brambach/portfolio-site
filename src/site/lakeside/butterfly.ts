import { edge, makeBody, makeChrysalis, makeWing, variant, type Body, type Rgb, type Species, type Wing } from './species';
import type { Specimen } from '../world/specimenStore';

/* The butterfly: born on the home page and living in it. It's drawn in the field's own canvas (field.ts), as a fourth
   pass of round dots over the three that draw the page, and it casts its light into the first of them, so it lights
   the willow, the water and the rules it passes.

   The first visit opens close on a chrysalis that beats like a heart while the page wakes. It pulls back to where it
   hangs on the willow, goes clear, splits, and the wings come out wet and pump open while colour runs down the veins.
   The first wingbeat lights the name. After that it follows the page: scrolling is its wingbeat, it settles on a
   rule or the swing when the scroll stops, and it stays out of the way of the words. A cursor that holds still gets
   a flower under it, and the butterfly comes to the flower; move gently and it rides along; flick and it's gone. A
   finger held on a phone does the same. A tap on the lake sends it down to drink. A visitor who comes back finds the
   same one asleep on the willow. Under reduced motion it's a still butterfly on the willow, and nothing moves. */

export type Scene = {
  W: number; vh: number; scroll: number;
  /** Where the chrysalis hangs and the butterfly sits on the willow, page px. */
  branch: { x: number; y: number };
  /** The swing seats, page px, and a push for the swing. */
  seats: { x: number; y: number; nudge: (k: number) => void }[];
  /** The page's rules and the corners of the demos, where it can rest, page px, and the element each belongs to. */
  perches: { x: number; y: number; el?: Element }[];
  /** The year as the hero's lake shows it: how much of each season, and the holiday lights (0 to 1). */
  year: { spring: number; summer: number; autumn: number; winter: number; lights: number };
  /** The footer's sky over its lake, page px: where it starts and its waterline. */
  dusk: { top: number; water: number } | null;
  /** Whether a page point is over the lake. */
  water: (x: number, y: number) => boolean;
  /** The waterline under page x if there's lake there, page px, for reflections and for what falls in. */
  shore: (x: number, y: number) => number | null;
  /** A ring on the water at a page point. */
  ripple: (x: number, y: number, k: number) => void;
  /** Whether a page point is clear of the words, by a margin (it never rests on them, nor its reflection). */
  clear: (x: number, y: number, mx?: number, my?: number) => boolean;
};

export type BfEvent = 'born' | 'rest' | 'hand' | 'drink' | 'wake' | 'hatch' | 'fly' | 'beat' | 'crack' | 'startle' | 'sip' | 'scatter';
/** What a live demo on the home page tells it (wd:demo-beat): a wing flick, a step back along the frame, a glint, two flaps. */
export type Beat = 'flick' | 'step' | 'glint' | 'double';

type Opts = { still: boolean; phone: boolean; on: (e: BfEvent) => void };
type Mode = 'birth' | 'roost' | 'stretch' | 'perch' | 'fly' | 'approach' | 'loiter' | 'hand' | 'drink' | 'migrate';
type Target = { kind: 'branch' | 'seat' | 'rule' | 'hand' | 'water' | 'spot'; i?: number; x?: number; y?: number };
/** One pose to draw: where, how big, the wing angle and heading, and how it's drawn. */
type Pose = { x: number; y: number; S: number; theta: number; phi: number; lift: number; alpha: number; crumple: number; flood: number; wing: Wing; body: boolean; halo: boolean; dust: boolean; tint?: number };

/** Floats per point: page x, page y, size (css px), r, g, b (already times alpha), alpha (0 adds light), soft. */
export const STRIDE = 8;
/** Writes one dot: page x, y, size, colour, alpha, soft, and the waterline under it to mirror it in (or null). */
type Put = (x: number, y: number, s: number, r: number, g: number, b: number, a: number, soft: number, wl: number | null) => void;
export const MAX_POINTS = 4096;

const clamp = (v: number, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
const sm = (a: number, b: number, v: number) => { const t = clamp((v - a) / (b - a)); return t * t * (3 - 2 * t); };
const easeOut = (t: number) => 1 - Math.pow(1 - clamp(t), 3);
const inout = (t: number) => { t = clamp(t); return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2; };
const beat = (t: number) => { const f = ((t % 1) + 1) % 1; return Math.exp(-((f - 0.08) ** 2) * 260) + 0.6 * Math.exp(-((f - 0.26) ** 2) * 260); };

/** When things happen in the birth, in seconds from the page opening. */
const B = { pull: 0.9, home: 1.55, clear: 1.4, crack: 1.75, open: 1.9, beat: 2.55, done: 3.85 };
/** When the field's load-in wave should start, so it sweeps out from the chrysalis as the view pulls back. */
export const BIRTH_WAVE = B.pull;

export class Butterfly {
  mode: Mode = 'perch';
  sp!: Species;
  private wing!: Wing;
  private body!: Body;
  private chrys = makeChrysalis();
  private outline!: (a: number) => number;
  specimen: Specimen | null = null;

  // Where it is, on the page, and how it moves.
  x = 0; y = 0; private vx = 0; private vy = 0; private ox = 0; private oy = 0;
  private phi = 0; private theta = 0.3; private phase = 0; private flyAmt = 0; private lift = 0.6;
  private S = 50; private base = 50;
  alpha = 1; private glow = 0.25; private gust = 0;
  private crumple = 0; private flood = 1.3;
  private target: Target = { kind: 'branch' };
  private t = 0; private bt = 0; private fast = false; private born = false;
  private lastScroll = 0; private scrollAt = -10; private perchScroll = 0; private scrollVel = 0;
  private handCool = 0; private flee = { until: 0, x: 0, y: 0 };
  private drinkAt = 0; private sips = 0; private stretchAt = 0;
  private emitDust = false; private emitted = false;
  private dust: { x: number; y: number; vx: number; vy: number; life: number; c: Rgb; ph: number }[] = [];
  private shell: { x: number; y: number; vx: number; vy: number; life: number; gold: boolean; land: number | null }[] = [];
  private husk: { u: number; v: number; gold: boolean }[] = [];
  private cocoon = { x: 0, y: 0, len: 0, trans: 0, shiver: 0, beat: 0 };
  /** The pointer (client px) and a finger held on a phone. */
  private ptr = { x: 0, y: 0, on: false, open: false, still: 0, moved: 0, speed: 0, vx: 0, armed: false };
  private touch = { down: false, x: 0, y: 0, at: 0, moved: false, up: 0 };
  /** The flower that opens under them (page px). */
  private flower = { x: 0, y: 0, bloom: 0, on: false };
  /** How far it has flown this visit (page px) and how many times it has rested. */
  flown = 0; rests = 0;
  /** Its own small kin: the winter roost under the willow's lights, and the migration over the footer's lake. */
  private mini!: Wing; private kinWing!: Wing;
  private roost: { ox: number; oy: number; s: number; phi: number; ph: number }[] = [];
  private roostAmt = 0; private scatterAt = -10;
  private flock: { x: number; y0: number; y: number; d: number; ph: number; f: number; sp: number; bob: number; born: number; tint: number }[] = [];
  private flockAmt = 0; private migrated = false; private migrateUntil = 0;
  /** Moments: a flick, a second flap, a glint, a hop on a spring. */
  private flickAt = -10; private flick2 = -10; private glintAt = -10; private hopAt = -10; private hopFn: ((t: number) => number) | null = null;
  private shift = new Map<Element, number>();
  private year = { spring: 0, summer: 0, autumn: 0, winter: 0, lights: 0 };
  private beatN = -1; private hopY = 0;

  constructor(private o: Opts) {}

  /** A new butterfly: hatching, or the one from before, asleep on the willow. */
  meet(s: Specimen, hatch: boolean, sc: Scene) {
    this.specimen = s;
    this.sp = variant(s.species, s.seed);
    this.outline = edge(this.sp);
    this.base = this.o.phone ? 40 : 54;
    this.wing = makeWing(this.sp, this.o.phone ? 1 / 14 : 1 / 16, s.seed);
    this.body = makeBody(this.wing.step, this.sp.feather);
    this.S = this.base; this.phi = 0; this.vx = this.vy = 0; this.ox = this.oy = 0; this.lift = 0.6;
    this.dust = []; this.shell = []; this.husk = []; this.flown = 0; this.rests = 0;
    this.mini = makeWing(this.sp, 0.2, s.seed);
    this.kinWing = makeWing(this.sp, 1 / 10, s.seed);
    const spots: [number, number, number][] = [[-48, -6, 0.82], [40, -12, 0.78], [-20, 22, 0.86], [24, 24, 0.8], [66, 8, 0.74], [-72, 14, 0.76]];
    this.roost = spots.slice(0, 4 + (s.seed % 3)).map(([ox, oy, k], i) => ({ ox, oy, s: k, phi: ((i * 37) % 7 - 3) * 0.08, ph: i * 1.7 }));
    this.flock = []; this.flockAmt = 0; this.migrated = false; this.shift.clear();
    this.target = { kind: 'branch' };
    const b = this.perchAt(this.target, sc)!;
    this.x = b.x; this.y = b.y;
    this.crumple = 0; this.flood = 1.3; this.alpha = 1; this.glow = 0.25;
    if (this.o.still) { this.mode = 'perch'; this.theta = 0.15; this.born = true; return; }
    if (hatch) { this.mode = 'birth'; this.bt = 0; this.fast = false; this.born = false; this.alpha = 0; this.glow = 0; this.o.on('hatch'); }
    else { this.mode = 'roost'; this.theta = 1.35; this.born = true; }
  }

  get hatching() { return this.mode === 'birth'; }
  /** Where it is and what it's doing, for a look from the console. */
  state() { return { mode: this.mode, target: this.target.kind, x: Math.round(this.x), y: Math.round(this.y), flower: +this.flower.bloom.toFixed(2), still: +(this.t - this.ptr.moved).toFixed(2), scrollAt: +(this.t - this.scrollAt).toFixed(2), cool: +(this.handCool - this.t).toFixed(2) }; }
  /** Hurry the birth along (a scroll, a tap, a key). */
  hurry() { if (this.mode === 'birth') this.fast = true; }

  /** Where the chrysalis is, page px: the load-in wave starts there. */
  get origin() { return { x: this.cocoon.x, y: this.cocoon.y }; }

  /** The light it casts on the dots: page x, y, how bright, how far (css px). */
  light(): [number, number, number, number] { return [this.x + this.ox, this.y + this.oy, this.glow * this.alpha, Math.min(90 + this.S * 1.6, 260)]; }
  get color(): Rgb { return this.sp ? this.sp.glow : [1, 1, 1]; }

  /** Whether the field should draw every frame (the field halves its frames while nothing moves). */
  busy() {
    return this.mode === 'birth' || this.mode === 'fly' || this.mode === 'approach' || this.mode === 'loiter' || this.mode === 'stretch' ||
      this.mode === 'hand' || this.mode === 'drink' || this.mode === 'migrate' || this.flower.bloom > 0.01 || this.flower.on || this.dust.length > 0 || this.shell.length > 0 ||
      this.t - this.scatterAt < 3 || (this.flockAmt > 0.01) || this.t - this.hopAt < 2.5 || this.t - this.flickAt < 1;
  }

  /** The mouse, in client px: where, whether it's on the page, and whether it's over open space (not a link or a control). */
  pointer(x: number, y: number, on: boolean, open: boolean) {
    const p = this.ptr, d = Math.hypot(x - p.x, y - p.y), now = this.t;
    const dt = Math.max(0.008, now - p.moved);
    // Only a cursor that moved and then came to rest asks for the flower: one left still while the page scrolls under it
    // (someone reading) doesn't.
    if (on && p.on && d > 0.5) { p.speed = d / dt; p.vx = lerp(p.vx, (x - p.x) / dt, 0.4); p.moved = now; if (d > 2) p.armed = true; }
    if (!p.on && on) p.moved = now;
    p.x = x; p.y = y; p.on = on; p.open = open;
    if (!on) return;
    if (this.mode === 'hand') { if (p.speed > 1400) this.startle(); else if (p.speed > 650) this.leave(1.2); return; }
    const near = Math.hypot(x - (this.x + this.ox), y + 0 - (this.y + this.oy - this.lastScroll));
    if (p.speed > 1400 && near < 140 && (this.mode === 'perch' || this.mode === 'loiter' || this.mode === 'approach') && this.target.kind !== 'water') this.startle();
  }

  /** A finger on a phone: down, moving, up or cancelled (a scroll took it), in client px. */
  finger(phase: 'down' | 'move' | 'up' | 'cancel', x: number, y: number) {
    const f = this.touch;
    if (phase === 'down') { Object.assign(f, { down: true, x, y, at: this.t, moved: false }); return; }
    if (phase === 'move') { if (Math.hypot(x - f.x, y - f.y) > 12) f.moved = true; return; }
    f.down = false; f.up = this.t;
    if (phase === 'cancel') f.moved = true;
  }

  /** Down to the water at a page point, to drink. */
  drink(x: number, y: number) {
    if (this.mode === 'birth' || this.mode === 'roost' || this.o.still) return;
    this.target = { kind: 'water', x, y: y - 4 };
    this.mode = 'approach'; this.drinkAt = 0; this.sips = 0;
  }

  /** A tap on the willow: the winter roost scatters in a flurry and settles back under the lights. */
  scatter() {
    if (this.o.still || this.mode === 'birth') return;
    this.scatterAt = this.t;
    if (this.roostAmt > 0.3) this.o.on('scatter');
    if ((this.mode === 'perch' || this.mode === 'roost') && this.target.kind === 'branch') { this.mode = 'fly'; this.scrollAt = this.t; this.vy -= 120; }
  }

  /** Over to a spot on the page (a number or a row under the pointer, the sandbox), if it's free to go. */
  visit(x: number, y: number) {
    if (!this.free()) return;
    this.target = { kind: 'spot', x, y }; this.mode = 'approach';
  }

  /** A live demo did something: go and sit on its frame, and answer it. */
  react(kind: Beat, el: Element | null, sc: Scene) {
    if (this.o.still || this.mode === 'birth' || !this.sp) return;
    const i = el ? sc.perches.findIndex(p => p.el === el) : -1;
    if (kind === 'step' && el) this.shift.set(el, Math.max(-120, (this.shift.get(el) ?? 0) - 14));
    if (i >= 0 && this.free() && !(this.target.kind === 'rule' && this.target.i === i)) { this.target = { kind: 'rule', i }; this.mode = 'approach'; }
    if (kind === 'flick' || kind === 'double') { this.flickAt = this.t; for (let k = 0; k < 4; k++) this.puff(this.x + this.ox, this.y + this.oy, 0.6); }
    if (kind === 'double') this.flick2 = this.t + 0.34;
    if (kind === 'glint') this.glintAt = this.t;
  }

  /** A hop on a spring (the motion sandbox's, as it plays): `fn` is its offset over time, in px. */
  hop(fn: (t: number) => number) { if (!this.o.still) { this.hopAt = this.t; this.hopFn = fn; } }

  /** How many are roosting in the willow now, counting this one if it's there. */
  roosting() { return this.roostAmt > 0.5 ? this.roost.length + ((this.mode === 'perch' || this.mode === 'roost') && this.target.kind === 'branch' ? 1 : 0) : 0; }
  /** Whether it's on the flower now. */
  get onHand() { return this.mode === 'hand'; }

  private free() { return !this.o.still && this.t > this.handCool && (this.mode === 'perch' || this.mode === 'loiter' || this.mode === 'fly' || this.mode === 'approach' || this.mode === 'roost') && this.target.kind !== 'water'; }

  /** Called to a flower in the middle of the screen (the command bar, the keyboard, the console). */
  call(sc: Scene) {
    if (this.mode === 'birth' || this.o.still) return;
    this.flower.x = sc.W / 2; this.flower.y = sc.scroll + sc.vh * 0.5; this.flower.on = true;
    this.target = { kind: 'hand' }; this.mode = 'hand'; this.called = this.t;
  }
  private called = -10;

  private leave(cool: number) { this.mode = 'fly'; this.scrollAt = this.t; this.vy -= 90; this.handCool = this.t + cool; this.o.on('fly'); }
  private startle() {
    const bx = this.x + this.ox, by = this.y + this.oy - this.lastScroll;
    const ax = bx - this.ptr.x, ay = by - this.ptr.y, l = Math.hypot(ax, ay) + 1;
    this.flee = { until: this.t + 0.75, x: this.x + (ax / l) * 280, y: this.y + (ay / l) * 200 - 90 };
    this.mode = 'fly'; this.scrollAt = this.t + 0.4; this.handCool = this.t + 3;
    for (let i = 0; i < 8; i++) this.puff(this.x + this.ox, this.y + this.oy, 1);
    this.o.on('startle');
  }

  private perchAt(p: Target, sc: Scene): { x: number; y: number } | null {
    const S = this.base;
    switch (p.kind) {
      case 'branch': return { x: sc.branch.x, y: sc.branch.y - S * 0.3 };
      case 'seat': { const s = sc.seats[p.i ?? 0]; return s ? { x: s.x, y: s.y - S * 0.34 } : null; }
      case 'rule': { const r = sc.perches[p.i ?? 0]; return r ? { x: r.x + (r.el ? this.shift.get(r.el) ?? 0 : 0), y: r.y - S * 0.3 } : null; }
      case 'spot': return { x: p.x ?? 0, y: (p.y ?? 0) - S * 0.3 };
      case 'hand': return { x: this.flower.x, y: this.flower.y - S * 0.72 };
      case 'water': return { x: p.x ?? 0, y: p.y ?? 0 };
    }
  }

  private choose(sc: Scene): Target | null {
    let best: Target | null = null, score = 1e9;
    const consider = (t: Target, bonus: number) => {
      const at = this.perchAt(t, sc); if (!at) return;
      const sy = at.y - sc.scroll;
      if (sy < sc.vh * 0.12 || sy > sc.vh * 0.88 || at.x < 10 || at.x > sc.W - 10 || !sc.clear(at.x, at.y)) return;
      const s = Math.abs(sy - sc.vh * 0.5) - bonus;
      if (s < score) { score = s; best = t; }
    };
    consider({ kind: 'branch' }, 140);
    sc.seats.forEach((_, i) => consider({ kind: 'seat', i }, 90));
    sc.perches.forEach((_, i) => consider({ kind: 'rule', i }, 0));
    return best;
  }

  private cruise(sc: Scene) {
    const ty = sc.scroll + sc.vh * (0.42 + 0.05 * Math.sin(this.t * 0.8));
    const s = Math.sin(ty * 0.0014 + (this.specimen?.seed ?? 0) % 7);
    // Most of the time near one edge or the other, so the words stay clear; now and then across.
    const k = Math.sign(s) * Math.pow(Math.abs(s), 0.35);
    const m = sc.W < 700 ? 0.12 : 0.07;
    // Autumn makes it restless (wider drifts); spring makes it playful (little loops).
    const y = this.year;
    return { x: sc.W * (0.5 + (0.5 - m) * k) + (18 + 40 * y.autumn) * Math.sin(this.t * 1.6), y: ty + 26 * y.spring * Math.sin(this.t * 2.7) };
  }

  step(dt: number, sc: Scene) {
    if (!this.sp) return;
    this.t += dt;
    const scrolled = sc.scroll - this.lastScroll;
    this.scrollVel = lerp(this.scrollVel, scrolled / Math.max(dt, 1e-3), 1 - Math.exp(-dt * 10));
    this.lastScroll = sc.scroll;
    this.year = sc.year;
    this.flowerStep(dt, sc);
    this.particles(dt, sc);
    this.kin(dt, sc);
    if (this.o.still) { const b = this.perchAt({ kind: 'branch' }, sc)!; this.x = b.x; this.y = b.y; this.theta = 0.15; this.glow = 0.25; return; }
    if (this.mode === 'birth') { this.birth(dt, sc); return; }
    const px = this.x, py = this.y;

    if (Math.abs(scrolled) > 0.5) {
      this.scrollAt = this.t;
      this.ptr.armed = false;
      if (this.mode === 'hand' && !this.touch.down && Math.abs(scrolled) > 2) this.leave(0.8);
      if (this.mode === 'roost') { this.mode = 'stretch'; this.stretchAt = this.t; this.o.on('wake'); }
      else if (this.mode === 'perch' && Math.abs(sc.scroll - this.perchScroll) > 26) { this.mode = 'fly'; this.vy -= 100; }
      else if (this.mode === 'loiter' || this.mode === 'approach' || this.mode === 'drink') this.mode = 'fly';
      else if (this.mode === 'migrate' && Math.abs(scrolled) > 8) this.mode = 'fly';
    }
    if (this.mode === 'roost' && this.ptr.on && this.t - this.ptr.moved < 0.1 && this.ptr.speed > 30) { this.mode = 'stretch'; this.stretchAt = this.t; this.o.on('wake'); }
    if (this.mode === 'stretch' && this.t - this.stretchAt > 1.1) { this.mode = Math.abs(sc.scroll - this.perchScroll) > 26 ? 'fly' : 'perch'; this.target = { kind: 'branch' }; }

    // The flower: a still cursor or a held finger, and the butterfly comes down to it.
    const p = this.ptr, f = this.touch;
    const still = p.on && p.open && p.armed ? this.t - p.moved : 0;
    const held = f.down && !f.moved ? this.t - f.at : 0;
    const free = this.t > this.handCool && this.t - this.scrollAt > 0.35 && (this.mode === 'perch' || this.mode === 'loiter' || this.mode === 'fly' || this.mode === 'approach') && this.target.kind !== 'water';
    if (free && (still > 0.85 || held > 0.7)) { this.mode = 'hand'; this.target = { kind: 'hand' }; }
    if (this.mode === 'hand') {
      // The flower closed (the finger lifted, the mouse left, the call ran out): off it goes.
      if (!this.flower.on && this.flower.bloom < 0.1) this.leave(1.2);
      // Carried over the lake or onto the swing, it hops off there (only once it has ridden, not on a first landing).
      if (p.on && still > 0.5 && this.carried) {
        const fx = this.flower.x, fy = this.flower.y;
        if (sc.water(fx, fy)) { this.target = { kind: 'water', x: fx, y: fy - 4 }; this.mode = 'approach'; this.drinkAt = 0; this.sips = 0; this.flower.on = false; }
        else sc.seats.forEach((s, i) => { if (Math.hypot(s.x - fx, s.y - fy) < 46) { this.target = { kind: 'seat', i }; this.mode = 'approach'; } });
      }
    }

    let T: { x: number; y: number } | null = null, landing = false;
    // The footer's flock: the first time it comes in, it goes and flies with them a while.
    if (this.flockAmt > 0.3 && !this.migrated && (this.mode === 'fly' || this.mode === 'loiter' || this.mode === 'approach' || this.mode === 'perch')) { this.migrated = true; this.mode = 'migrate'; this.migrateUntil = this.t + 4; }
    if (this.flee.until > this.t) T = { x: clamp(this.flee.x, 30, sc.W - 30), y: clamp(this.flee.y, sc.scroll + 60, sc.scroll + sc.vh - 60) };
    else if (this.mode === 'migrate') {
      const lead = this.flock[(this.specimen?.seed ?? 0) % Math.max(1, this.flock.length)];
      T = lead ? { x: clamp(lead.x, sc.W * 0.15, sc.W * 0.85), y: lead.y - 30 } : this.cruise(sc);
      if (this.t > this.migrateUntil || !lead) { this.mode = 'fly'; this.scrollAt = this.t - 1; }
    }
    else if (this.mode === 'fly') {
      T = this.cruise(sc);
      if (this.t - this.scrollAt > 0.45) { const c = this.choose(sc); if (c) { this.target = c; this.mode = 'approach'; } else this.mode = 'loiter'; }
    } else if (this.mode === 'loiter') {
      T = { x: sc.W * 0.5 + Math.sin(this.t * 0.7) * sc.W * 0.2, y: sc.scroll + sc.vh * 0.42 + Math.sin(this.t * 1.4) * 26 };
      if (Math.floor(this.t * 2) !== Math.floor((this.t - dt) * 2)) { const c = this.choose(sc); if (c) { this.target = c; this.mode = 'approach'; } }
    } else { T = this.perchAt(this.target, sc); landing = true; }
    if (!T) { this.mode = 'fly'; T = this.cruise(sc); landing = false; }

    const dx = T.x - this.x, dy = T.y - this.y, dist = Math.hypot(dx, dy);
    if (landing && dist < 28) {
      const k = 1 - Math.exp(-dt * (this.mode === 'hand' ? 20 : 7));
      this.x += dx * k; this.y += dy * k; this.vx *= 0.8; this.vy *= 0.8;
      if (dist < 1.5 && this.mode === 'approach') {
        if (this.target.kind === 'water') { this.mode = 'drink'; this.drinkAt = this.t; this.rests++; this.o.on('drink'); }
        else {
          this.mode = 'perch'; this.perchScroll = sc.scroll; this.rests++; this.o.on('rest');
          if (this.target.kind === 'seat') sc.seats[this.target.i ?? 0]?.nudge(0.09);
        }
      }
      if (this.mode === 'hand' && dist < 3 && this.handAt < 0) { this.handAt = this.t; this.carried = false; this.rests++; this.o.on('hand'); }
    } else {
      const sp = Math.min(dist * 3.4, landing ? 1100 : 2600) + 1e-3, k = 1 - Math.exp(-dt * 3.6);
      this.vx += ((dx / (dist + 1e-3)) * sp - this.vx) * k; this.vy += ((dy / (dist + 1e-3)) * sp - this.vy) * k;
      this.x += this.vx * dt; this.y += this.vy * dt;
    }
    if (this.mode !== 'hand') this.handAt = -1;
    if (this.mode === 'drink') {
      const a = this.t - this.drinkAt;
      if ((a > 0.6 && this.sips === 0) || (a > 1.4 && this.sips === 1)) { this.sips++; sc.ripple(this.x, this.y + 4, 0.35); this.o.on('sip'); }
      if (a > 2.6) { this.mode = 'fly'; this.scrollAt = this.t - 0.2; }
    }
    this.flown += Math.hypot(this.x - px, this.y - py);
    this.pose(dt, landing, dist);
  }
  private handAt = -1;
  private carried = false;

  private pose(dt: number, landing: boolean, dist: number) {
    const settled = (this.mode === 'perch' || this.mode === 'hand' || this.mode === 'drink' || this.mode === 'roost' || this.mode === 'stretch') && dist < 6;
    const near = landing && dist < 90;
    this.flyAmt = lerp(this.flyAmt, settled ? 0 : near ? 0.35 : 1, 1 - Math.exp(-dt * 4));
    const freq = 4.2 + Math.min(4.5, Math.abs(this.scrollVel) / 450);
    this.phase += 2 * Math.PI * freq * dt * (settled ? 0.2 : 1);
    const riding = this.mode === 'hand' && dist < 14 && this.ptr.on && this.t - this.ptr.moved < 0.12;
    if (riding) { this.phase += 2 * Math.PI * 5 * dt; this.carried = true; }
    let th: number;
    if (this.mode === 'roost') th = 1.35 + 0.04 * Math.sin(this.t * 0.9);
    else if (this.mode === 'stretch') { const a = this.t - this.stretchAt; th = a < 0.7 ? lerp(1.35, 0.05, inout(a / 0.7)) : lerp(0.05, 0.4, inout((a - 0.7) / 0.4)); }
    else if (riding) th = 0.35 + 0.5 * Math.sin(this.phase) * clamp(Math.abs(this.ptr.vx) / 500 + 0.3);
    else if (this.mode === 'drink' && dist < 6) th = 1.3 + 0.05 * Math.sin(this.t * 2);
    else if (settled) th = 0.3 + 0.55 * (0.5 + 0.5 * Math.sin(this.t * 1.15)) * (0.6 + 0.4 * Math.sin(this.t * 0.37));
    else if (near) th = 0.3 + 0.25 * Math.sin(this.phase);
    else th = 0.5 + 0.72 * Math.sin(this.phase);
    // A flick (a demo answered, a double flap): one quick open and close, over the top of whatever else.
    for (const at of [this.flickAt, this.flick2]) { const a = this.t - at; if (a >= 0 && a < 0.34) th = 0.05 + 1.15 * Math.sin((Math.PI * a) / 0.34); }
    const prev = this.theta;
    this.theta = lerp(this.theta, th, 1 - Math.exp(-dt * (settled && !riding && this.t - this.flickAt > 0.7 && this.t - this.flick2 > 0.4 ? 6 : 30)));
    this.gust = clamp(-(this.theta - prev) / Math.max(dt, 1e-3) / 9) * (0.4 + this.flyAmt);
    const down = this.theta - prev < 0;
    if (down && !this.emitted && this.flyAmt > 0.5) { this.emitDust = true; this.emitted = true; }
    if (!down) this.emitted = false;
    const svx = this.vx, svy = this.vy - this.scrollVel;
    const want = riding ? clamp(-this.ptr.vx * 0.0008, -0.45, 0.45) : settled || near ? 0 : clamp(Math.atan2(svx, -svy - 160), -1.1, 1.1);
    this.phi = lerp(this.phi, want, 1 - Math.exp(-dt * 4));
    const wx = (Math.sin(this.t * 2.3 + (this.specimen?.seed ?? 0)) * 30 + Math.sin(this.t * 5.1) * 12) * this.flyAmt;
    const wy = (Math.sin(this.t * 1.7) * 20 - Math.sin(this.phase) * this.S * 0.1) * this.flyAmt;
    this.ox = lerp(this.ox, wx, 1 - Math.exp(-dt * 5)); this.oy = lerp(this.oy, wy, 1 - Math.exp(-dt * 5));
    // A hop on the sandbox's spring, played on top.
    const ha = this.t - this.hopAt;
    this.hopY = this.hopFn && ha >= 0 && ha < 2.5 ? this.hopFn(ha) : 0;
    this.S = lerp(this.S, this.base, 1 - Math.exp(-dt * 3));
    this.glow = lerp(this.glow, settled ? 0.22 : 0.32, 1 - Math.exp(-dt * 2));
  }

  /* --- the birth --------------------------------------------------------------------------------------------- */

  private birth(dt: number, sc: Scene) {
    this.bt += dt * (this.fast ? 4 : 1);
    const t = this.bt, home = sc.branch, small = this.base * 0.95;
    // Close on the chrysalis in the middle of the screen, then back out to where it hangs on the willow.
    const big = Math.min(sc.vh * 0.42, 340), pull = inout((t - B.pull) / (B.home - B.pull));
    const cx = lerp(sc.W / 2, home.x, pull), cy = lerp(sc.scroll + sc.vh * 0.5 - big * 0.5, home.y, pull);
    const c = this.cocoon;
    c.x = cx; c.y = cy; c.len = lerp(big, small, pull);
    c.beat = t < B.crack ? beat(t * 1.05) : 0;
    const bn = Math.floor(t * 1.05 - 0.08);
    if (t < B.crack && bn !== this.beatN && t * 1.05 - Math.floor(t * 1.05) > 0.08) { this.beatN = bn; this.o.on('beat'); }
    c.trans = sm(B.clear, B.crack, t);
    c.shiver = t > B.clear && t < B.crack ? Math.sin(t * 70) * 1.2 : 0;
    if (t >= B.crack && !this.husk.length) { this.crack(sc); this.o.on('crack'); }
    const hang = { x: home.x, y: home.y + small * 1.02 + this.base * 0.22 };
    const emerge = easeOut((t - B.crack) / 0.4);
    this.x = hang.x; this.y = lerp(home.y + small * 0.5, hang.y, emerge);
    this.alpha = sm(B.crack, B.crack + 0.2, t);
    this.crumple = 1 - sm(B.open, B.beat - 0.1, t);
    this.flood = lerp(-0.1, 1.3, sm(B.open + 0.1, B.beat, t));
    this.S = this.base * lerp(1.15, 1, sm(B.beat, B.done, t));
    this.phi = 0; this.lift = 0.6;
    const prev = this.theta;
    this.theta = t < B.beat ? 0.22 + 0.04 * Math.sin(t * 3) : 0.22 + 1.0 * (0.5 - 0.5 * Math.cos(2 * Math.PI * (t - B.beat) / 0.65));
    this.gust = clamp(-(this.theta - prev) / Math.max(dt, 1e-3) / 6);
    if (t >= B.beat && !this.born) { this.born = true; this.glow = 0.9; sc.ripple(this.x, this.y, 0.6); this.o.on('born'); }
    this.glow = t < B.crack ? 0.12 * c.beat : lerp(this.glow, 0.26, 1 - Math.exp(-dt * 1.4));
    if (t >= B.done) {
      this.mode = 'approach'; this.target = { kind: 'branch' }; this.ox = this.oy = 0;
      this.scrollAt = this.t; this.perchScroll = sc.scroll;
    }
  }

  private crack(sc: Scene) {
    const c = this.cocoon, ch = this.chrys;
    for (let i = 0; i < ch.n; i++) {
      const u = ch.u[i], v = ch.v[i], gold = ch.gold[i] === 1;
      if (v > 0.42 && (i * 7919) % 10 < 7) {
        const x = c.x + u * c.len, y = c.y + 4 + v * c.len;
        const side = u >= 0 ? 1 : -1;
        this.shell.push({ x, y, vx: side * (60 + ((i * 31) % 90)) + 40, vy: -30 + ((i * 17) % 50), life: 2.2, gold, land: sc.shore(x + side * 60, y) });
      } else this.husk.push({ u, v, gold });
    }
  }

  /* --- the flower, the dust, the shell ----------------------------------------------------------------------- */

  private flowerStep(dt: number, sc: Scene) {
    const fl = this.flower, p = this.ptr, f = this.touch;
    if (this.mode === 'birth' || this.o.still) { fl.on = false; fl.bloom = Math.max(0, fl.bloom - dt * 4); return; }
    const still = p.on && p.open && p.armed ? this.t - p.moved : 0;
    const held = f.down && !f.moved ? this.t - f.at : 0;
    const open = this.t > this.handCool && this.t - this.scrollAt > 0.35 && this.target.kind !== 'water';
    const inviting = open && (still > 0.45 || held > 0.2);
    const riding = this.mode === 'hand';
    const calledNow = riding && this.t - this.called < 2.5;
    fl.on = calledNow || inviting || (riding && (p.on || f.down || this.t - f.up < 0.6));
    if (!calledNow) {
      if (held > 0 || (riding && f.down)) { fl.x = f.x; fl.y = f.y + sc.scroll - 54; }
      else if (p.on && (inviting || riding)) { fl.x = p.x; fl.y = p.y + sc.scroll; }
    }
    fl.bloom = fl.on ? Math.min(1, fl.bloom + dt * 3) : Math.max(0, fl.bloom - dt * 4);
  }

  private puff(x: number, y: number, k: number) {
    const c = this.sp.c2;
    this.dust.push({ x, y, vx: (Math.random() - 0.5) * 80 * k, vy: (Math.random() - 0.6) * 60 * k, life: 1.6 + Math.random(), c, ph: Math.random() * 6 });
  }

  private particles(dt: number, sc: Scene) {
    for (let i = this.dust.length - 1; i >= 0; i--) {
      const d = this.dust[i];
      d.life -= dt; d.vy = Math.min(d.vy + 18 * dt, 40); d.vx *= 0.985;
      d.x += (d.vx + Math.sin(this.t * 1.3 + d.ph) * 10) * dt; d.y += d.vy * dt;
      const w = sc.shore(d.x, d.y);
      if (d.life <= 0 || (w !== null && d.y > w)) this.dust.splice(i, 1);
    }
    if (this.dust.length > 60) this.dust.splice(0, this.dust.length - 60);
    for (let i = this.shell.length - 1; i >= 0; i--) {
      const s = this.shell[i];
      s.vy += 520 * dt; s.vx *= 0.985; s.x += s.vx * dt; s.y += s.vy * dt; s.life -= dt;
      if (s.land !== null && s.y > s.land) { if (i % 9 === 0) sc.ripple(s.x, s.land + 3, 0.5); this.shell.splice(i, 1); continue; }
      if (s.life <= 0 || s.y > sc.scroll + sc.vh + 40) this.shell.splice(i, 1);
    }
  }

  /* --- drawing ----------------------------------------------------------------------------------------------- */

  /** Writes this frame's dots into `out`. Returns how many. */
  emit(out: Float32Array, sc: Scene): number {
    if (!this.sp) return 0;
    let n = 0;
    const top = sc.scroll - 80, bot = sc.scroll + sc.vh + 80;
    const refl: number[] = [];
    const put: Put = (x, y, s, r, g, b, a, soft, wl) => {
      if (n >= MAX_POINTS || y < top || y > bot || a <= 0.003) return;
      const o = n * STRIDE;
      out[o] = x; out[o + 1] = y; out[o + 2] = s;
      out[o + 3] = r * a; out[o + 4] = g * a; out[o + 5] = b * a; out[o + 6] = soft ? 0 : a; out[o + 7] = soft;
      n++;
      if (wl !== null) {
        const w = wl;
        if (y < w && w - y < 240) { const ry = 2 * w - y, f = 0.3 * (1 - (w - y) / 240); refl.push(x + Math.sin(ry * 0.08 + this.t * 2.2) * 2.5, ry, s, r, g, b, a * f, soft); }
      }
    };
    this.drawFlower(put);
    if (this.mode === 'birth' && !this.husk.length) this.drawCocoon(put, sc.shore(this.cocoon.x, this.cocoon.y));
    if (this.husk.length) this.drawHusk(put, sc);
    for (const s of this.shell) { const p = this.base * 0.05; put(s.x, s.y, p, s.gold ? 1 : 0.55, s.gold ? 0.8 : 0.82, s.gold ? 0.3 : 0.6, clamp(s.life), 0, s.land); }
    this.drawKin(put, sc);
    // Its reflection, if there's water under it and the reflection wouldn't land behind the words.
    const bx = this.x + this.ox, by = this.y + this.oy, wl = sc.shore(bx, by);
    const mirrored = wl !== null && by < wl && sc.clear(bx, 2 * wl - by, this.S * 1.2, this.S) ? wl : null;
    this.drawWings(put, mirrored);
    for (const d of this.dust) {
      const tw = clamp(d.life / 2) * (0.55 + 0.45 * Math.sin(this.t * 9 + d.ph));
      put(d.x, d.y, 2.2, Math.min(1, d.c[0] + 0.35), Math.min(1, d.c[1] + 0.35), Math.min(1, d.c[2] + 0.35), tw, 0, null);
      put(d.x, d.y, 9, d.c[0] * 0.25, d.c[1] * 0.25, d.c[2] * 0.25, tw, 1, null);
    }
    // Reflections go first, under everything.
    const m = Math.min(refl.length / STRIDE, MAX_POINTS - n);
    if (m > 0) {
      out.copyWithin(m * STRIDE, 0, n * STRIDE);
      for (let i = 0; i < m; i++) {
        const o = i * STRIDE, a = refl[o + 6], soft = refl[o + 7];
        out[o] = refl[o]; out[o + 1] = refl[o + 1]; out[o + 2] = refl[o + 2];
        out[o + 3] = refl[o + 3] * a; out[o + 4] = refl[o + 4] * a; out[o + 5] = refl[o + 5] * a * 1.1; out[o + 6] = soft ? 0 : a; out[o + 7] = soft;
      }
      n += m;
    }
    return n;
  }

  private drawWings(put: Put, wl: number | null) {
    this.drawOne(put, { x: this.x + this.ox, y: this.y + this.oy + this.hopY, S: this.S, theta: this.theta, phi: this.phi, lift: this.lift, alpha: this.alpha,
      crumple: this.crumple, flood: this.flood, wing: this.wing, body: true, halo: true, dust: true }, wl);
  }

  /** Draws one butterfly in a pose: this one, or one of its kin. */
  private drawOne(put: Put, p: Pose, wl: number | null) {
    const a0 = p.alpha;
    if (a0 <= 0.01) return;
    const w = p.wing, sp = this.sp, S = p.S, t = this.t, k = p.tint ?? 1;
    const cT = Math.cos(p.theta), sT = Math.sin(p.theta);
    const fx = Math.sin(p.phi), fy = -Math.cos(p.phi), rx = Math.cos(p.phi), ry = Math.sin(p.phi);
    const bx = p.x, by = p.y, lift = p.lift;
    if (p.halo) put(bx, by, Math.min(S * 4, 220), sp.glow[0] * 0.15, sp.glow[1] * 0.15, sp.glow[2] * 0.15, a0, 1, null);
    const shade = 0.55 + 0.45 * Math.abs(cT), pitch = w.step * S;
    const emit = p.dust && this.emitDust ? [(Math.random() * w.n) | 0, (Math.random() * w.n) | 0] : null;
    if (p.dust) this.emitDust = false;
    // Spring brings out the shimmer; a glint (Dervo's handoff) turns the glints cool for a moment.
    const irid = 0.45 + 0.25 * this.year.spring;
    const gl = this.t - this.glintAt < 1.2 ? 1 - (this.t - this.glintAt) / 1.2 : 0;
    for (let s = 0; s < 2; s++) {
      const side = s ? -1 : 1;
      for (let i = 0; i < w.n; i++) {
        let lx = w.x[i], ly = w.y[i];
        if (p.crumple > 0) { lx += p.crumple * 0.1 * Math.sin(i * 12.9 + ly * 20) * lx; ly += p.crumple * 0.12 * Math.cos(i * 7.1 + lx * 25) * lx - p.crumple * 0.25 * lx; lx *= 1 - p.crumple * 0.55; }
        const X = side * lx * cT, Z = lx * sT, persp = 1 + Z * 0.15;
        const px = bx + (rx * X - fx * ly) * S * persp, py = by + (ry * X - fy * ly - Z * lift) * S * persp;
        const kind = w.kind[i], o = i * 3, r = w.r[i];
        let c0 = w.col[o] * k, c1 = w.col[o + 1] * k, c2 = w.col[o + 2] * k;
        if (kind === 0) {
          const sh = 0.5 + 0.5 * Math.sin(w.x[i] * 6 - p.theta * 3.2 + t * 0.9 + w.y[i] * 2);
          c0 = lerp(c0, sp.irid[0], irid * sh); c1 = lerp(c1, sp.irid[1], irid * sh); c2 = lerp(c2, sp.irid[2], irid * sh);
        }
        // Wet and pale until the colour runs out along the veins to it.
        const fl = clamp((p.flood - r) / 0.18);
        if (fl < 1) { c0 = lerp(0.42, c0, fl); c1 = lerp(0.4, c1, fl); c2 = lerp(0.48, c2, fl); }
        const glint = kind === 0 || kind === 2 || kind === 4 ? Math.pow(Math.max(0, Math.sin(w.rnd[i] * 80 + p.theta * 5 + t * 0.6)), 40) : 0;
        const br = shade * 1.05, a = a0 * w.alpha[i];
        const gr = glint * (1 - gl) + glint * gl * 0.4, gg = glint * (1 - gl) + glint * gl * 0.9, gb = glint;
        put(px, py, Math.max(1.2, pitch * persp * 0.94), Math.min(1, c0 * br + gr), Math.min(1, c1 * br + gg + gl * 0.12 * (kind === 0 ? 1 : 0)), Math.min(1, c2 * br + gb + gl * 0.2 * (kind === 0 ? 1 : 0)), a, 0, wl);
        if (emit && emit.includes(i)) this.dust.push({ x: px, y: py, vx: (Math.random() - 0.5) * 40, vy: 10 + Math.random() * 20, life: (2.4 + Math.random() * 1.4) * (1 + 0.6 * this.year.autumn), c: [c0, c1, c2], ph: Math.random() * 6 });
      }
    }
    if (!p.body) return;
    const bp = pitch * 0.62, bc: Rgb = [0.2 + sp.c1[0] * 0.15, 0.17 + sp.c1[1] * 0.12, 0.26 + sp.c1[2] * 0.15];
    for (const [x, y, head] of this.body.pts) {
      put(bx + (rx * x - fx * y) * S, by + (ry * x - fy * y) * S, Math.max(1.3, bp * 1.25), bc[0] + head * 0.08, bc[1] + head * 0.06, bc[2] + head * 0.1, a0, 0, wl);
    }
    for (const [x, y, kk] of this.body.ant) {
      const qx = bx + (rx * x - fx * y) * S, qy = by + (ry * x - fy * y) * S;
      put(qx, qy, kk === 1 ? Math.max(1.6, bp * 1.5) : Math.max(1, bp * 0.8), kk === 1 ? sp.spot[0] : 0.5, kk === 1 ? sp.spot[1] : 0.47, kk === 1 ? sp.spot[2] : 0.6, a0, 0, wl);
      if (kk === 2) for (const d of [-1, 1]) put(qx + d * rx * S * 0.035, qy + d * ry * S * 0.035 + S * 0.02, Math.max(1, bp * 0.6), 0.6, 0.62, 0.5, a0 * 0.8, 0, null);
    }
    if (p.wing === this.wing && this.mode === 'drink' && this.t - this.drinkAt > 0.3) {
      for (const [x, y] of this.body.tongue) put(bx + (rx * x - fx * y) * S, by + (ry * x - fy * y) * S, Math.max(1, bp * 0.7), 0.72, 0.6, 0.5, a0, 0, null);
    }
  }

  /* --- its kin: the winter roost and the footer's migration --------------------------------------------------- */

  private kin(dt: number, sc: Scene) {
    const y = sc.year;
    // The roost: in winter with the holiday lights on, a few fold up together under the willow's bulbs.
    const want = this.o.still ? 0 : sm(0.5, 0.8, y.winter) * sm(0.4, 0.8, y.lights);
    this.roostAmt = lerp(this.roostAmt, want, 1 - Math.exp(-dt * 1.5));
    // The migration: when the footer's lake is on screen the air over it fills with butterflies, more in autumn.
    const d = sc.dusk;
    const seen = !this.o.still && !!d && sc.scroll + sc.vh > d.top + sc.vh * 0.25 && sc.scroll < d.water;
    if (seen && !this.flock.length && d) {
      const n = Math.round((this.o.phone ? 24 : 65) * (0.55 + 0.45 * y.autumn)), top = d.top + (d.water - d.top) * 0.22, bot = d.water - 26;
      let r = (this.specimen?.seed ?? 1) >>> 0;
      const rnd = () => { r = (Math.imul(r, 1664525) + 1013904223) >>> 0; return r / 4294967296; };
      for (let i = 0; i < n; i++) {
        const dd = 0.35 + 0.65 * rnd();
        this.flock.push({ x: rnd() * sc.W * 1.2 - sc.W * 0.1, y0: lerp(bot, top, dd * 0.5 + rnd() * 0.5), y: 0, d: dd, ph: rnd() * 6.28, f: 3.5 + rnd() * 3, sp: (26 + rnd() * 30) * dd, bob: rnd() * 6.28, born: this.t + rnd() * 2.2, tint: 0.85 + rnd() * 0.3 });
      }
    }
    this.flockAmt = lerp(this.flockAmt, seen ? 1 : 0, 1 - Math.exp(-dt * (seen ? 1.2 : 3)));
    if (!seen && this.flockAmt < 0.02) this.flock = [];
    for (const m of this.flock) {
      if (this.t < m.born) continue;
      m.x += m.sp * dt; if (m.x > sc.W + 40) m.x = -40;
      m.ph += 2 * Math.PI * m.f * dt; m.bob += dt;
      m.y = m.y0 + Math.sin(m.bob * 1.4) * 14 * m.d;
    }
  }

  private drawKin(put: Put, sc: Scene) {
    // The roost, folded up under the lights (or flying loops when the willow's tapped).
    if (this.roostAmt > 0.02) {
      const b = sc.branch, sa = this.t - this.scatterAt, fly = sa < 2.6 ? Math.sin(Math.PI * clamp(sa / 2.6)) : 0;
      const wl = sc.shore(b.x, b.y);
      this.roost.forEach((m, i) => {
        const k = this.base / 54, ph = this.t * 6 + m.ph;
        const fx = fly * (Math.sin(sa * 2.4 + m.ph) * 70 + Math.cos(sa * 1.3 + i) * 30) * k, fy = -fly * (Math.abs(Math.sin(sa * 1.9 + m.ph)) * 60 + 20) * k;
        this.drawOne(put, { x: b.x + m.ox * k + fx, y: b.y + m.oy * k + fy, S: this.base * m.s, theta: fly > 0.05 ? 0.5 + 0.7 * Math.sin(ph) : 1.05 + 0.08 * Math.sin(this.t * 0.8 + m.ph),
          phi: fly > 0.05 ? m.phi * 3 : m.phi, lift: 0.6, alpha: this.roostAmt, crumple: 0, flood: 1.3, wing: this.kinWing, body: true, halo: false, dust: false, tint: 0.92 + 0.08 * Math.sin(m.ph) }, wl);
      });
    }
    // The migration over the footer's lake, mirrored in it.
    if (this.flockAmt > 0.02 && sc.dusk) {
      const wl = sc.dusk.water;
      for (const m of this.flock) {
        if (this.t < m.born || m.y < sc.scroll - 60 || m.y > sc.scroll + sc.vh + 60) continue;
        const age = Math.min(1, (this.t - m.born) / 1.2), th = 0.5 + 0.7 * Math.sin(m.ph);
        this.drawOne(put, { x: m.x, y: m.y, S: (this.o.phone ? 11 : 15) * m.d * (0.3 + 0.7 * age), theta: th, phi: 1.2 + Math.sin(m.bob * 0.7) * 0.2, lift: 0.6,
          alpha: (0.35 + 0.65 * m.d) * age * this.flockAmt, crumple: 0, flood: 1.3, wing: this.mini, body: false, halo: false, dust: false, tint: m.tint * (0.7 + 0.5 * m.d) }, wl);
      }
    }
  }


  private drawCocoon(put: Put, wl: number | null) {
    const c = this.cocoon, ch = this.chrys, sp = this.sp, len = c.len, a = clamp(this.bt / 0.35);
    if (this.husk.length) return;
    const p = 0.05 * len;
    put(c.x, c.y - 2, Math.max(1.4, p * 0.6), 0.7, 0.75, 0.7, a, 0, null);
    put(c.x, c.y + len * 0.5, len * 2.4, sp.glow[0] * 0.1 * (0.4 + c.beat), sp.glow[1] * 0.1 * (0.4 + c.beat), sp.glow[2] * 0.1 * (0.4 + c.beat), a, 1, null);
    for (let i = 0; i < ch.n; i++) {
      const u = ch.u[i], v = ch.v[i], gold = ch.gold[i] === 1;
      let col: Rgb = gold ? [1, 0.82, 0.3] : [0.3, 0.84, 0.58];
      if (!gold) {
        const band = Math.sin(v * 30 + u * 8) > 0.55 ? sp.margin : ([sp.c1[0] + (sp.c2[0] - sp.c1[0]) * v, sp.c1[1] + (sp.c2[1] - sp.c1[1]) * v, sp.c1[2] + (sp.c2[2] - sp.c1[2]) * v] as Rgb);
        col = [lerp(col[0], band[0] * 0.85, c.trans), lerp(col[1], band[1] * 0.85, c.trans), lerp(col[2], band[2] * 0.85, c.trans)];
      }
      const br = 0.78 + 0.35 * c.beat + (gold ? 0.25 * Math.pow(Math.max(0, Math.sin(this.bt * 2 + u * 30)), 8) : 0);
      put(c.x + u * len + c.shiver, c.y + 4 + v * len, p * 1.1, Math.min(1, col[0] * br), Math.min(1, col[1] * br), Math.min(1, col[2] * br), a, 0, wl);
    }
  }

  /** The empty case stays on the willow, swaying a little. */
  private drawHusk(put: Put, sc: Scene) {
    const h = sc.branch, len = this.base * 0.95, sway = Math.sin(this.t * 0.9) * 0.05, wl = sc.shore(h.x, h.y);
    for (const q of this.husk) {
      const v = q.v, x = h.x + q.u * len + Math.sin(sway) * v * len, y = h.y + 4 + v * len;
      put(x, y, len * 0.05, q.gold ? 0.7 : 0.55, q.gold ? 0.62 : 0.66, q.gold ? 0.36 : 0.62, 0.34, 0, wl);
    }
  }

  private drawFlower(put: Put) {
    const fl = this.flower, bl = easeOut(fl.bloom);
    if (bl < 0.02) return;
    const x = fl.x, y = fl.y;
    put(x, y, 70 * bl, 0.3 * 0.35, 0.22 * 0.35, 0.28 * 0.35, 1, 1, null);
    for (let k = 0; k < 5; k++) {
      const a = (k * Math.PI * 2) / 5 - Math.PI / 2 + (1 - bl) * 0.8, ca = Math.cos(a), sa = Math.sin(a);
      for (let j = 1; j <= 4; j++) for (const w of j === 2 || j === 3 ? [-1, 0, 1] : [0]) {
        const d = j * 4.3 * bl, tip = j === 4;
        put(x + ca * d - sa * w * 3.6, y + sa * d + ca * w * 3.6, 3.3, 1 - 0.1 * w * w, tip ? 0.95 : 0.66, tip ? 0.98 : 0.8, 1, 0, null);
      }
    }
    put(x, y, 4.2, 1, 0.82, 0.3, 1, 0, null); put(x + 2.5, y - 1.5, 2.8, 1, 0.9, 0.5, 1, 0, null);
  }

  /** The specimen as it would rest on a card: the right wing's scales, for the field note's picture. */
  get scales() { return this.wing; }
  get reach() { return this.outline; }
}

/* --- the pass that draws it ----------------------------------------------------------------------------------- */

const VS = `precision highp float;
attribute vec2 aPos; attribute float aSize; attribute vec4 aCol; attribute float aSoft;
uniform float uK, uTop, uMax; uniform vec2 uCanvas;
varying vec4 vCol; varying float vSize, vSoft;
void main() {
  vec2 d = vec2(aPos.x * uK, aPos.y * uK - uTop);
  vSize = clamp(aSize * uK, 1.0, uMax); vCol = aCol; vSoft = aSoft;
  gl_PointSize = vSize;
  gl_Position = vec4(d.x / uCanvas.x * 2.0 - 1.0, 1.0 - d.y / uCanvas.y * 2.0, 0.0, 1.0);
}`;
const FS = `precision mediump float;
varying vec4 vCol; varying float vSize, vSoft;
void main() {
  float d = length(gl_PointCoord - 0.5);
  float a;
  if (vSoft > 0.5) a = exp(-d * d * 14.0) * step(d, 0.5);
  else if (vSize < 4.0) a = 1.0;
  else { float e = clamp(1.2 / vSize, 0.02, 0.5); a = 1.0 - smoothstep(0.42 - e, 0.42, d) + exp(-d * d * 18.0) * 0.12 * step(d, 0.5); }
  gl_FragColor = vCol * a;
}`;

/** The fourth pass: the butterfly's dots, straight onto the screen after the field's three. */
export function butterflyPass(gl: WebGLRenderingContext) {
  const sh = (type: number, src: string) => {
    const s = gl.createShader(type)!;
    gl.shaderSource(s, src); gl.compileShader(s);
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS) && !gl.isContextLost()) throw new Error(gl.getShaderInfoLog(s) ?? 'butterfly shader');
    return s;
  };
  const p = gl.createProgram()!;
  const vs = sh(gl.VERTEX_SHADER, VS), fs = sh(gl.FRAGMENT_SHADER, FS);
  gl.attachShader(p, vs); gl.attachShader(p, fs);
  // Away from slot 0, which the field's full screen triangle keeps.
  gl.bindAttribLocation(p, 1, 'aPos'); gl.bindAttribLocation(p, 2, 'aSize'); gl.bindAttribLocation(p, 3, 'aCol'); gl.bindAttribLocation(p, 4, 'aSoft');
  gl.linkProgram(p);
  if (!gl.getProgramParameter(p, gl.LINK_STATUS) && !gl.isContextLost()) throw new Error(gl.getProgramInfoLog(p) ?? 'butterfly program');
  gl.deleteShader(vs); gl.deleteShader(fs);
  const buf = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, buf);
  gl.bufferData(gl.ARRAY_BUFFER, MAX_POINTS * STRIDE * 4, gl.DYNAMIC_DRAW);
  const u = (n: string) => gl.getUniformLocation(p, n);
  const uK = u('uK'), uTop = u('uTop'), uMax = u('uMax'), uCanvas = u('uCanvas');
  const maxPt = (gl.getParameter(gl.ALIASED_POINT_SIZE_RANGE) as Float32Array)[1] || 64;
  return {
    /** `k` device px per css px, `topDev` where the band starts (device px), and the quad buffer to give back slot 0. */
    draw(data: Float32Array, n: number, k: number, topDev: number, w: number, h: number, quad: WebGLBuffer | null) {
      if (!n) return;
      gl.useProgram(p);
      gl.bindBuffer(gl.ARRAY_BUFFER, buf);
      gl.bufferSubData(gl.ARRAY_BUFFER, 0, data.subarray(0, n * STRIDE));
      gl.disableVertexAttribArray(0);
      const F = STRIDE * 4;
      gl.enableVertexAttribArray(1); gl.vertexAttribPointer(1, 2, gl.FLOAT, false, F, 0);
      gl.enableVertexAttribArray(2); gl.vertexAttribPointer(2, 1, gl.FLOAT, false, F, 8);
      gl.enableVertexAttribArray(3); gl.vertexAttribPointer(3, 4, gl.FLOAT, false, F, 12);
      gl.enableVertexAttribArray(4); gl.vertexAttribPointer(4, 1, gl.FLOAT, false, F, 28);
      gl.uniform1f(uK, k); gl.uniform1f(uTop, topDev); gl.uniform1f(uMax, maxPt); gl.uniform2f(uCanvas, w, h);
      gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
      gl.drawArrays(gl.POINTS, 0, n);
      gl.disable(gl.BLEND);
      for (const i of [1, 2, 3, 4]) gl.disableVertexAttribArray(i);
      gl.bindBuffer(gl.ARRAY_BUFFER, quad);
      gl.enableVertexAttribArray(0);
      gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    },
    destroy() { gl.deleteBuffer(buf); gl.deleteProgram(p); },
  };
}
