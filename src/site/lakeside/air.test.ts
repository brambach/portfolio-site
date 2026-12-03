import { describe, expect, it } from 'vitest';
import { Air } from './air';
import { layout } from './layout';
import { Sim } from './sim';
import { SEASON_AT } from '../world/holiday';

const sim = (at: number) => { const s = new Sim(layout(1.6), at); s.pace = 0; s.settle(); return s; };
const run = (air: Air, s: Sim, secs: number, ptr = { x: -1e4, y: -1e4, vx: 0, vy: 0, on: false }) => {
  for (let t = 0; t < secs; t += 1 / 60) air.step(1 / 60, s, ptr, 0);
};

describe('The air between the lakes', () => {
  it('carries the season: petals, fireflies, leaves or snow, and fewer on a phone', () => {
    const want = { [SEASON_AT.spring]: 1, [SEASON_AT.summer]: 3, [SEASON_AT.autumn]: 5, [SEASON_AT.winter]: 8 };
    for (const [at, kind] of Object.entries(want)) {
      const s = sim(Number(at)), air = new Air(false);
      air.resize(1440, 900);
      air.fill(s, false);
      run(air, s, 3);
      expect(air.ps.length).toBeGreaterThan(8);
      expect(air.ps.every(p => p.id >= kind && p.id <= (kind === 5 ? 7 : kind)), at).toBe(true);
      const phone = new Air(true);
      phone.resize(390, 844);
      phone.fill(s, false);
      expect(phone.ps.length).toBeLessThan(air.ps.length);
    }
  });

  it('sits behind the page: a scroll carries it less than the words, and what leaves one edge comes back at the other', () => {
    const s = sim(SEASON_AT.winter), air = new Air(false);
    air.resize(1440, 900);
    air.fill(s, false);
    const before = air.ps.map(p => p.y);
    air.scroll(100);
    air.ps.forEach((p, i) => {
      const moved = before[i] - p.y;
      if (Math.abs(moved) < 500) { expect(moved).toBeGreaterThan(0); expect(moved).toBeLessThan(100); }
    });
    for (let i = 0; i < 200; i++) air.scroll(60);
    expect(air.ps.every(p => p.y > -0.3 * 900 && p.y < 1.3 * 900)).toBe(true);
    expect(air.ps.length).toBeGreaterThan(10);
  });

  it('holds still under reduced motion, fixed to the page like everything on it', () => {
    const s = sim(SEASON_AT.autumn), air = new Air(false);
    air.resize(1440, 900);
    air.fill(s, true);
    const at = air.ps.map(p => [p.x, p.y]);
    run(air, s, 2);
    expect(air.ps.map(p => [p.x, p.y])).toEqual(at);
    expect(air.ps.every(p => p.a > 0)).toBe(true);
    const y = air.ps[0].y;
    air.scroll(10);
    expect(air.ps[0].y).toBeCloseTo(y - 10);
  });

  it('is brushed aside by the pointer, and the fireflies come nearer', () => {
    const s = sim(SEASON_AT.autumn), air = new Air(false);
    air.resize(1440, 900);
    air.fill(s, false);
    const p = air.ps[0];
    p.x = 700; p.y = 450; p.ix = 0; p.iy = 0;
    air.step(1 / 60, s, { x: 690, y: 450, vx: 0, vy: 0, on: true }, 0);
    expect(p.ix).toBeGreaterThan(0);
    const summer = sim(SEASON_AT.summer), flies = new Air(false);
    flies.resize(1440, 900);
    flies.fill(summer, false);
    const f = flies.ps[0];
    f.x = 900; f.y = 450;
    const d0 = Math.hypot(f.x - 700, f.y - 450);
    for (let i = 0; i < 90; i++) { f.ix = 0; f.iy = 0; flies.step(1 / 60, summer, { x: 700, y: 450, vx: 0, vy: 0, on: true }, 0); }
    expect(Math.hypot(f.x - 700, f.y - 450)).toBeLessThan(d0 + 60);
  });
});
