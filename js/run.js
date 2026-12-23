// The run: one continuous line from the B of Bryce to the i of "Say hi", and the map from scroll to a place on it.
// Everything here is in page pixels, y down, so it can be laid straight over the layout.
import { tops } from './letters.js';

export class Run {
  constructor(R, z) {
    this.R = R; this.z0 = z;
    this.x = []; this.y = []; this.z = []; this.w = []; // w: how long the ball lingers on a sample, relative to its speed
    this.spin = []; this.way = 1; this.pace = 1; this.g = []; // spin: which way it turns; g: how slowly it goes
    this.marks = {}; this.syncs = []; this.rails = []; this.touch = []; this.hits = []; // touch: things that react when the ball reaches them
  }
  get n() { return this.x.length; }
  get px() { return this.x[this.n - 1]; }
  get py() { return this.y[this.n - 1]; }
  get pz() { return this.z[this.n - 1]; }
  put(x, y, z = this.n ? this.pz : this.z0, w = 0) { this.x.push(x); this.y.push(y); this.z.push(z); this.w.push(w); this.spin.push(this.way); this.g.push(this.pace); return this; }
  mark(name) { this.marks[name] = Math.max(0, this.n - 1); return this; }
  /** Pin the scroll here: the ball sits at this fraction of the window's height. */
  sync(f) { this.syncs.push([this.n - 1, f]); return this; }
  /** The ball waits while something else moves. px is how much scrolling that takes. */
  dwell(px, name) {
    if (name) this.mark(name);
    const n = Math.max(2, Math.round(px / 4));
    for (let i = 0; i < n; i++) this.put(this.px, this.py, this.pz, px / n);
    if (name) this.mark(name + 'End');
    return this;
  }

  _trace(f, len, rail) {
    const n = Math.max(3, Math.ceil(len / 4)), a = this.n - 1; if (rail) this.way = rail.side;
    for (let i = 1; i <= n; i++) { const p = f(i / n); this.put(p[0], p[1], p[2] ?? this.pz); }
    if (rail) this.rails.push({ a, b: this.n - 1, ...rail });
    return this;
  }
  /** Fall: sideways speed stays, down speed grows. */
  fall(x, y, z) {
    const { px: x0, py: y0, pz: z0 } = this, dy = y - y0;
    return this._trace(t => [x0 + (x - x0) * t, y0 + dy * t * t, z === undefined ? z0 : z0 + (z - z0) * t], Math.hypot(x - x0, dy) * 1.05);
  }
  /** A bounce or a throw that clears h above the higher end. */
  hop(x, y, h, z) {
    const { px: x0, py: y0, pz: z0 } = this, top = Math.min(y0, y) - h, a = Math.sqrt(y0 - top), b = Math.sqrt(y - top), T = a / (a + b);
    return this._trace(t => [x0 + (x - x0) * t, t < T ? top + (y0 - top) * (1 - t / T) ** 2 : top + (y - top) * ((t - T) / (1 - T)) ** 2, z === undefined ? z0 : z0 + (z - z0) * t], Math.hypot(x - x0, y - y0) + h * 1.6);
  }
  curve(c, rail, z) {
    const [ax, ay, bx, by, x, y] = c, { px: x0, py: y0, pz: z0 } = this;
    const f = t => { const u = 1 - t, p = u * u * u, q = 3 * u * u * t, r = 3 * u * t * t, s = t * t * t; return [p * x0 + q * ax + r * bx + s * x, p * y0 + q * ay + r * by + s * y, z === undefined ? z0 : z0 + (z - z0) * t]; };
    let len = 0, l = f(0); for (let i = 1; i <= 24; i++) { const p = f(i / 24); len += Math.hypot(p[0] - l[0], p[1] - l[1]); l = p; }
    return this._trace(f, len, rail);
  }
  line(x, y, rail, z) { const { px: a, py: b } = this; return this.curve([a + (x - a) / 3, b + (y - b) / 3, a + (x - a) * 2 / 3, b + (y - b) * 2 / 3, x, y], rail, z); }

  /** Roll across the tops of a line of letters. Where the outline drops away the ball flies, on the arc it would really take. */
  over(line, dir, { from = -Infinity, to = Infinity, land = false, word = '' } = {}) {
    const e = tops(line, this.R).filter(p => p[0] >= from && p[0] <= to), k = this.sag, reach = Math.ceil(190 / 3);
    if (dir < 0) e.reverse();
    const arc = e.map(([x, y], i) => { let m = y; for (let j = Math.max(0, i - reach); j < Math.min(e.length, i + reach); j++) { const d = e[j][0] - x, v = e[j][1] + k * d * d; if (v < m) m = v; } return [x, m]; });
    let s = 0;
    if (land && this.n) { // come down on the letters where a real throw would, then bounce once
      const { px, py } = this;
      while (s < arc.length - 1 && ((arc[s][0] - px) * dir < 0 || py + k * (arc[s][0] - px) ** 2 < arc[s][1])) s++;
      const drop = arc[s][1] - py; this.fall(arc[s][0], arc[s][1]);
      if (drop > this.R * 2) { this.hit(word); const h = Math.min(drop * .14, this.R * 1.5), d = 2 * Math.sqrt(h / k); let q = s; while (q < arc.length - 1 && Math.abs(arc[q][0] - arc[s][0]) < d) q++; if (q < arc.length - 1) { this.hop(arc[q][0], arc[q][1], h); s = q; } }
    } else if (this.n) this.fall(arc[0][0], arc[0][1]);
    this.way = dir;
    const a = this.n;
    for (; s < arc.length; s++) this.put(arc[s][0], arc[s][1]);
    if (word) this.touch.push({ a, b: this.n - 1, word });
    return this;
  }
  hit(what) { this.hits.push({ i: this.n - 1, what }); return this; }
  get sag() { return .012 * 24 / this.R; }

  /** Height of the ball on a line of letters at x. */
  static onto(line, R, x) { let best = 1e9, y = 0; for (const p of tops(line, R)) if (Math.abs(p[0] - x) < best) { best = Math.abs(p[0] - x); y = p[1]; } return y; }

  /** Work out when the ball is where. s[i] is the scroll position at which it reaches sample i. */
  settle(vh, maxScroll) {
    const n = this.n, roll = this.roll = new Float64Array(n), len = this.len = new Float64Array(n), s = this.s = new Float64Array(n);
    // Time on each stretch comes from its speed: gravity adds, the track takes a little back.
    const dt = new Float64Array(n); let v2 = 1.4;
    for (let i = 1; i < n; i++) {
      const dx = this.x[i] - this.x[i - 1], dy = this.y[i] - this.y[i - 1], dz = this.z[i] - this.z[i - 1], d = Math.hypot(dx, dy, dz);
      len[i] = len[i - 1] + d; roll[i] = roll[i - 1] - this.spin[i] * d / this.R;
      v2 = Math.min(9, Math.max(1, v2 + dy * .02 - d * .0035));
      dt[i] = d / Math.sqrt(v2) * this.g[i];
    }
    const sy = [[0, 0], ...this.syncs.map(([i, f]) => [i, Math.min(maxScroll, Math.max(0, this.y[i] - f * vh))]), [n - 1, maxScroll]].filter((p, i, a) => i === 0 || p[0] > a[i - 1][0]);
    for (let q = 1; q < sy.length; q++) {
      const [a, s0] = sy[q - 1], [b, s1] = [sy[q][0], Math.max(sy[q][1], s0 + 1)];
      let lingers = 0, moves = 0;
      for (let i = a + 1; i <= b; i++) { lingers += this.w[i]; if (!this.w[i]) moves += dt[i]; }
      const span = s1 - s0, kw = Math.min(1, span * .7 / (lingers || 1)), km = (span - lingers * kw) / (moves || 1);
      s[a] = s0; for (let i = a + 1; i <= b; i++) s[i] = s[i - 1] + (this.w[i] ? this.w[i] * kw : dt[i] * km);
      sy[q][1] = s1;
    }
    // Never let the ball leave the window. Where that means speeding it up or holding it back, spread the change out.
    const lo = i => Math.max(0, this.y[i] - vh * .88), hi = i => Math.min(maxScroll, Math.max(0, this.y[i] - vh * .07)), fix = new Float64Array(n), sum = new Float64Array(n + 1), w = 150;
    for (let k = 0; k < 14; k++) {
      for (let i = 0; i < n; i++) sum[i + 1] = sum[i] + (Math.min(hi(i), Math.max(lo(i), s[i] + fix[i])) - s[i]);
      for (let i = 0; i < n; i++) { const a = Math.max(0, i - w), b = Math.min(n - 1, i + w); fix[i] = (sum[b + 1] - sum[a]) / (b - a + 1); }
    }
    for (let i = 0; i < n; i++) s[i] = Math.min(hi(i), Math.max(lo(i), s[i] + fix[i]));
    for (let i = 1; i < n; i++) if (s[i] <= s[i - 1]) s[i] = s[i - 1] + 1e-4;
    s[0] = 0;
  }
  /** Sample index (with a fraction) for a scroll position. */
  find(p) {
    const s = this.s; let a = 0, b = s.length - 1;
    if (p <= s[0]) return 0; if (p >= s[b]) return b;
    while (b - a > 1) { const m = (a + b) >> 1; s[m] <= p ? a = m : b = m; }
    return a + (p - s[a]) / (s[b] - s[a] || 1);
  }
  at(i, out) {
    const a = Math.min(this.n - 1, Math.floor(i)), b = Math.min(this.n - 1, a + 1), f = i - a;
    out.x = this.x[a] + (this.x[b] - this.x[a]) * f; out.y = this.y[a] + (this.y[b] - this.y[a]) * f; out.z = this.z[a] + (this.z[b] - this.z[a]) * f;
    out.len = this.len[a] + (this.len[b] - this.len[a]) * f; out.roll = this.roll[a] + (this.roll[b] - this.roll[a]) * f; out.i = i;
    out.dx = this.x[b] - this.x[a]; out.dy = this.y[b] - this.y[a];
    return out;
  }
  /** How far through a named stretch the ball is, 0 to 1. */
  part(a, b, i) { const p = this.marks[a], q = this.marks[b]; return Math.min(1, Math.max(0, (i - p) / (q - p))); }
}
