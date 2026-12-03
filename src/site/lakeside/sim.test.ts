import { describe, expect, it } from 'vitest';
import { YEAR_SECONDS } from './config';
import { groundAt, layout } from './layout';
import { Sim } from './sim';

describe('lakeside sim', () => {
  it('walks the year spring, summer, autumn, winter and back to spring', () => {
    const sim = new Sim(layout(1.6), 0);
    const seen: string[] = [];
    for (let t = 0; t < YEAR_SECONDS * 1.05; t += 0.25) {
      sim.step(0.25);
      if (seen[seen.length - 1] !== sim.season) seen.push(sim.season);
    }
    expect(seen).toEqual(['spring', 'summer', 'autumn', 'winter', 'spring']);
  });

  it('starts before the start of the year (reduced motion winds it back to warm up) without breaking', () => {
    const sim = new Sim(layout(1.6), 0.1 - 20 / YEAR_SECONDS);
    expect(sim.season).toBe('winter');
    expect(sim.colors.skyMid.every(Number.isFinite)).toBe(true);
    for (let i = 0; i < 20 * 30; i++) sim.step(1 / 30);
    expect(sim.season).toBe('spring');
  });

  it('blends the seasons smoothly, never in a jump', () => {
    const sim = new Sim(layout(1.6), 0);
    let last = sim.colors.skyMid.slice();
    for (let t = 0; t < YEAR_SECONDS; t += 1 / 30) {
      sim.step(1 / 30);
      const now = sim.colors.skyMid;
      expect(Math.max(...now.map((v, i) => Math.abs(v - last[i])))).toBeLessThan(0.01);
      last = now.slice();
    }
  });

  it('keeps the swing gentle and reports what it shows', () => {
    const sim = new Sim(layout(1.6), 0.6);
    let most = 0;
    for (let t = 0; t < 60; t += 1 / 60) { sim.step(1 / 60); most = Math.max(most, Math.abs(sim.swing)); }
    expect(most * 180 / Math.PI).toBeGreaterThan(0.8);
    expect(most * 180 / Math.PI).toBeLessThan(8);
    expect(sim.hud()).toMatch(/^(spring|summer|autumn|winter) · \w+ \d+%? · swing [+−]\d+\.\d°$/);
  });

  it('lands autumn leaves on the grass or the water and lets them go', () => {
    const L = layout(1.6), sim = new Sim(L, 0.5);
    for (let t = 0; t < 15; t += 1 / 30) sim.step(1 / 30);
    const leaves = sim.ps.filter(p => p.kind >= 5);
    expect(leaves.length).toBeGreaterThan(5);
    for (const p of leaves.filter(p => p.on === 'grass')) expect(p.y).toBeLessThanOrEqual(groundAt(p.x, L) + 1e-6);
    for (const p of leaves.filter(p => p.on === 'water')) expect(p.y).toBeLessThan(L.hz);
  });
});
