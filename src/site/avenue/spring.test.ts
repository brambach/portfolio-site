import { describe, expect, it } from 'vitest';
import { offset, settleTime, springCss, SPRINGS } from './spring';
import { setSound, soundOn } from './tick';

describe('The springs', () => {
  it('start where they are let go and come to rest at zero', () => {
    for (const s of Object.values(SPRINGS)) {
      expect(offset(s, 1, 0, 0)).toBeCloseTo(1, 6);
      expect(Math.abs(offset(s, 1, 0, settleTime(s)))).toBeLessThan(0.0011);
    }
  });

  it('keep their characters: only the detent overshoots, and the glide is the slowest', () => {
    const over = (s: (typeof SPRINGS)[keyof typeof SPRINGS]) => { let m = 0; for (let t = 0; t < 3; t += 0.001) m = Math.min(m, offset(s, 1, 0, t)); return -m; };
    expect(over(SPRINGS.detent)).toBeGreaterThan(0.04);
    expect(over(SPRINGS.detent)).toBeLessThan(0.12);
    expect(over(SPRINGS.snappy)).toBeLessThan(0.01);
    expect(over(SPRINGS.settle)).toBeLessThan(0.001);
    expect(over(SPRINGS.glide)).toBeLessThan(0.001);
    const times = Object.values(SPRINGS).map(settleTime);
    expect(Math.max(...times)).toBe(settleTime(SPRINGS.glide));
  });

  it('carry speed into a new move', () => {
    // Moving at 2 units a second at the rest point, a spring keeps going past it before it comes back.
    expect(offset(SPRINGS.settle, 0, 2, 0.05)).toBeGreaterThan(0);
  });

  it('write out as a CSS easing that starts at 0 and ends at 1', () => {
    const { easing, ms } = springCss(SPRINGS.detent);
    expect(easing).toMatch(/^linear\(0, .*, 1\)$/);
    expect(ms).toBeGreaterThan(200);
    expect(ms).toBeLessThan(600);
  });
});

describe('The sound switch', () => {
  it('is off until it is turned on, and remembers', () => {
    expect(soundOn()).toBe(false);
    setSound(true);
    expect(soundOn()).toBe(true);
    expect(localStorage.getItem('av-sound')).toBe('1');
    setSound(false);
    expect(localStorage.getItem('av-sound')).toBe('0');
  });
});
