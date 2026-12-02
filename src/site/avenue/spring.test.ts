import { describe, expect, it, vi } from 'vitest';
import { Motion, offset, settleTime, springCss, SPRINGS } from './spring';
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

  it('never run backwards when a frame is stamped before the move began', () => {
    // A test DOM stamps frames on its own clock, well behind performance.now(). The move has to start on that frame
    // and still come to rest, rather than run backwards in time and grow without end.
    const frames: FrameRequestCallback[] = [];
    vi.spyOn(window, 'requestAnimationFrame').mockImplementation(cb => { frames.push(cb); return frames.length; });
    vi.spyOn(window, 'cancelAnimationFrame').mockImplementation(() => {});
    const seen: number[] = [];
    let done = false;
    const m = new Motion(0, 'snappy', v => seen.push(v));
    m.to(1, { onDone: () => { done = true; } });
    let clock = performance.now() - 5000;
    for (let i = 0; i < 120 && frames.length; i++) { clock += 1000 / 60; frames.shift()!(clock); }
    vi.restoreAllMocks();
    expect(Math.max(...seen.map(Math.abs))).toBeLessThan(1.05);
    expect(done).toBe(true);
    expect(m.value).toBe(1);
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
