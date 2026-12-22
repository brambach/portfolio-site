import { existsSync, readFileSync, statSync } from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { FEATURED } from '../../avenue/copy';
import { plate, prints, type Print } from './press';

const ids = Object.keys(prints) as Print[];
const root = path.join(__dirname, '../../../..');

describe('The press', () => {
  it('has a sheet for every featured project, small enough to send to a phone', () => {
    expect([...ids].sort()).toEqual([...FEATURED].sort());
    for (const id of ids) {
      const file = path.join(root, 'public', plate(id));
      expect(existsSync(file)).toBe(true);
      expect(statSync(file).size).toBeLessThan(130_000);
      // Lossless, or the press can't tell the inks apart.
      expect(readFileSync(file).subarray(8, 16).toString('latin1')).toBe('WEBPVP8L');
    }
  });

  it.each(ids)('ends with every ink of %s where the picture has it', id => {
    const { ground, inks, pulls } = prints[id];
    // Pull them in order. Whatever covers a part of the plate last is what you see there.
    const seen = inks.map(() => ground);
    for (const [ink, over] of pulls) for (const part of over) seen[part] = ink;
    expect(seen).toEqual(inks.map((_, i) => i));
    expect(pulls).toHaveLength(inks.length - 1);
  });

  it.each(ids)('gives each ink of %s a red of its own', id => {
    const reds = prints[id].inks.map(ink => ink.slice(1, 3));
    expect(new Set(reds).size).toBe(reds.length);
  });

  it.each(ids)('letters %s so it can be read on the sheet before and after the sky goes on', id => {
    const light = (hex: string) => {
      const [r, g, b] = [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16) / 255).map(v => v <= .03928 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4);
      return .2126 * r + .7152 * g + .0722 * b;
    };
    const contrast = (a: string, b: string) => {
      const [hi, lo] = [light(a), light(b)].sort((x, y) => y - x);
      return (hi + .05) / (lo + .05);
    };
    const { ground, inks, type } = prints[id];
    // The bare sheet, and the inks its lettering ends up over.
    const under: Record<Print, number[]> = { 'ai-teammate': [2, 3, 4], dervo: [1, 2, 3], psyche: [4, 5, 6, 7, 8], trace: [3] };
    for (const ink of new Set([ground, ...under[id]])) expect(contrast(type, inks[ink])).toBeGreaterThanOrEqual(4.5);
  });
});
