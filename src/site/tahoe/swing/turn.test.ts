import { describe, expect, it } from 'vitest';
import { impact } from './pose';
import { turn } from './turn';

describe('The swing’s numbers', () => {
  it('start square, and read what the page says they do at the top', () => {
    expect(turn(0)).toEqual({ shoulders: 0, hips: 0 });
    const top = turn(.36);
    expect(Math.round(top.shoulders)).toBe(90);
    expect(Math.round(top.hips)).toBe(49);
  });

  it('open past the target by the strike, hips first', () => {
    const { shoulders, hips } = turn(impact);
    expect(shoulders).toBeLessThan(0);
    expect(hips).toBeLessThan(shoulders - 20);
  });

  it('never jump between frames, forward or back', () => {
    for (let t = 0; t < 1; t += .0025) {
      expect(Math.abs(turn(t + .0025).shoulders - turn(t).shoulders)).toBeLessThan(4);
      expect(Math.abs(turn(t + .0025).hips - turn(t).hips)).toBeLessThan(4);
    }
    expect(turn(2)).toEqual(turn(1));
    expect(turn(-1)).toEqual(turn(0));
  });
});
