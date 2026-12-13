import { describe, expect, it } from 'vitest';
import { render, screen } from '@testing-library/react';
import Home from './Home';
import { bodies, lampLit, LAMPS, layoutFor } from './layout';
import { clockFor, daylight, hourAtLake, lightAt, partOfDay } from './sky';

describe('the lake’s clock', () => {
  it('calls sunrise 6 and sunset 18 in every season', () => {
    for (const day of ['2026-06-21', '2026-12-21', '2026-03-20']) {
      const { rise, set, eq } = daylight(new Date(day + 'T12:00:00Z'));
      const at = (solar: number) => new Date(Date.parse(day + 'T00:00:00Z') + (solar - (-120.03) / 15 - eq / 60) * 36e5);
      expect(hourAtLake(at(rise + .001))).toBeCloseTo(6, 1);
      expect(hourAtLake(at(set - .001))).toBeCloseTo(18, 1);
      expect(hourAtLake(at(12))).toBeCloseTo(12, 1);
    }
  });
  it('has short days in December and long ones in June', () => {
    const dec = daylight(new Date('2026-12-21T12:00:00Z')), jun = daylight(new Date('2026-06-21T12:00:00Z'));
    expect(dec.set - dec.rise).toBeGreaterThan(9); expect(dec.set - dec.rise).toBeLessThan(10);
    expect(jun.set - jun.rise).toBeGreaterThan(14.3); expect(jun.set - jun.rise).toBeLessThan(15.3);
  });
  it('names the hour and prints a wall clock for it', () => {
    expect(partOfDay(12)).toBe('midday'); expect(partOfDay(18.1)).toBe('sunset'); expect(partOfDay(23)).toBe('night');
    expect(clockFor(12, new Date('2026-12-12T20:00:00Z'))).toMatch(/^1[12]:\d\d (am|pm)$/);
  });
});

describe('the light', () => {
  it('never jumps: a minute apart is nearly the same sky, all day', () => {
    for (let h = 0; h < 24; h += 1 / 60) {
      const a = lightAt(h), b = lightAt(h + 1 / 60);
      for (const k of ['top', 'low', 'glow'] as const) a[k].forEach((v, i) => expect(Math.abs(v - b[k][i])).toBeLessThan(.03));
      expect(Math.abs(a.night - b.night)).toBeLessThan(.03);
    }
  });
  it('is day inks at noon and night inks at midnight', () => {
    expect(lightAt(12).night).toBe(0); expect(lightAt(12).dusk).toBe(0);
    expect(lightAt(0).night).toBe(1);
  });
  it('lights the far shore one lamp at a time', () => {
    const lit = (n: number) => LAMPS.filter((_, i) => lampLit(i, n) > .5).length;
    expect(lit(0)).toBe(0); expect(lit(.5)).toBeGreaterThan(2); expect(lit(.5)).toBeLessThan(8); expect(lit(1)).toBe(10);
  });
});

describe('the plates on a screen', () => {
  const screens: [number, number][] = [[320, 568], [390, 844], [768, 1024], [1052, 854], [1440, 900], [1920, 1080], [2560, 1080], [844, 390]];
  it('cover the view with the far shore and the road on every screen', () => {
    for (const [w, h] of screens) {
      const l = layoutFor(w, h);
      for (const r of [l.far, l.road]) { expect(r[0]).toBeLessThanOrEqual(0); expect(r[0] + r[2]).toBeGreaterThanOrEqual(1); }
      expect(l.road[1] + l.road[3]).toBeGreaterThanOrEqual(1);
    }
  });
  it('keep the high sun on screen and the car on the road', () => {
    for (const [w, h] of screens) {
      const l = layoutFor(w, h), b = bodies(l, lightAt(12));
      expect(b.sun[0]).toBeGreaterThan(.3); expect(b.sun[0]).toBeLessThan(.95);
      expect(b.sun[1]).toBeGreaterThan(.05); expect(b.sun[1]).toBeLessThan(l.orbit.cy);
      expect(l.car[1] + l.car[3]).toBeLessThan(1.04);
    }
  });
});

describe('the home page', () => {
  it('reads whole without the live print: name, work, a way to say hello', () => {
    render(<Home />);
    expect(screen.getByRole('heading', { level: 1, name: 'Bryce Rambach' })).toBeTruthy();
    expect(screen.getByRole('slider', { name: 'Time of day at the lake' })).toBeTruthy();
    for (const name of ['AI teammate', 'Psyche', 'Dervo', 'Trace']) expect(screen.getByRole('heading', { level: 3, name: new RegExp(name) })).toBeTruthy();
    expect(screen.getByRole('link', { name: /bryce@/ })).toBeTruthy();
  });
});
