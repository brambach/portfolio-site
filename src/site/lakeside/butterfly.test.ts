import { beforeEach, describe, expect, it } from 'vitest';
import { Butterfly, MAX_POINTS, STRIDE, type BfEvent, type Scene } from './butterfly';
import { makeWing, pick, SPECIES, tag, variant, type SpeciesKey } from './species';
import { markQuest, newSpecimen, noteLine, opening, type Specimen } from '../world/specimenStore';
import { miniDots, miniSvg } from '../world/miniArt';

const DASHES = /[–—]/;

/** A page with a willow, a swing, a lake along the bottom and a few rules to rest on. */
function scene(scroll = 0, year: Partial<Scene['year']> = {}): Scene {
  return {
    W: 1440, vh: 900, scroll,
    branch: { x: 420, y: 300 },
    seats: [{ x: 560, y: 640, nudge: () => {} }],
    perches: [{ x: 1300, y: 1400 }, { x: 1300, y: 2600 }],
    water: (_x, y) => y > 700 && y < 900,
    shore: (_x, y) => (y < 900 ? 700 : null),
    ripple: () => {},
    clear: () => true,
    year: { spring: 0, summer: 0, autumn: 0, winter: 0, lights: 0, ...year },
    dusk: { top: 3000, water: 3600 },
  };
}

describe('The species', () => {
  it('hatches the same butterfly from the same seed, every time', () => {
    for (const seed of [1, 7, 4821, 2 ** 31 + 5]) {
      expect(pick(seed, 14)).toBe(pick(seed, 14));
      const a = makeWing(variant(pick(seed, 14), seed), 1 / 16, seed), b = makeWing(variant(pick(seed, 14), seed), 1 / 16, seed);
      expect(a.n).toBe(b.n);
      expect([...a.col]).toEqual([...b.col]);
    }
  });

  it('keeps the rare ones rare, a luna likelier late at night, and the green one for anyone back from the road', () => {
    const count = (hour: number) => {
      const n: Record<string, number> = {};
      for (let s = 0; s < 20000; s++) { const k = pick(s * 2654435761, hour); n[k] = (n[k] ?? 0) + 1; }
      return n;
    };
    const day = count(14), night = count(1);
    const rare = (n: Record<string, number>) => ((n.luna ?? 0) + (n.glasswing ?? 0) + (n.oak911 ?? 0)) / 20000;
    expect(rare(day)).toBeGreaterThan(0.03);
    expect(rare(day)).toBeLessThan(0.08);
    expect((night.luna ?? 0) / 20000).toBeGreaterThan((day.luna ?? 0) / 20000 * 3);
    for (const k of ['morpho', 'monarch', 'swallowtail', 'lady']) expect((day[k] ?? 0) / 20000).toBeGreaterThan(0.2);
    expect(pick(12345, 14, true)).toBe('oak911');
  });

  it('builds every species into a wing of real, finite scales', () => {
    for (const k of Object.keys(SPECIES) as SpeciesKey[]) {
      const w = makeWing(variant(k, 99), 1 / 16, 99);
      expect(w.n, k).toBeGreaterThan(120);
      for (let i = 0; i < w.n * 3; i++) expect(Number.isFinite(w.col[i]), k).toBe(true);
      expect(SPECIES[k].name, k).not.toMatch(DASHES);
    }
    expect(tag(4821)).toBe('4821');
    expect(tag(7)).toBe('0007');
  });
});

describe('The specimen', () => {
  beforeEach(() => localStorage.clear());

  it('hatches a new one on a first visit, then finds the same one asleep', () => {
    const first = opening('?a', new Date(2026, 11, 4, 21, 4));
    expect(first.hatch).toBe(true);
    const again = opening('?b', new Date(2026, 11, 7, 9, 0));
    expect(again.hatch).toBe(false);
    expect(again.specimen.seed).toBe(first.specimen.seed);
    expect(again.specimen.visits).toBe(2);
  });

  it('hatches what the address asks for: a seed, a species, or a replay', () => {
    expect(opening('?seed=4821').specimen.seed).toBe(4821);
    expect(opening('?species=luna').specimen.species).toBe('luna');
    expect(opening('?replay').hatch).toBe(true);
  });

  it('gives the green one to someone back from the drive, once', () => {
    markQuest('drive');
    expect(newSpecimen(5, null).species).toBe('oak911');
    expect(newSpecimen(5, null).species).toBe(pick(5, new Date().getHours()));
  });

  it('writes the field note in my voice, with no dashes', () => {
    const s: Specimen = { seed: 4821, species: 'morpho', bornAt: new Date(2026, 11, 4, 21, 4).getTime(), visits: 1, screens: 0, rests: 0 };
    expect(noteLine({ specimen: s, screens: 8.4, rests: 3, returning: false })).toBe('A blue morpho hatched here at 9:04 pm. Flew 8.4 screens with you and rested 3 times.');
    expect(noteLine({ specimen: { ...s, bornAt: new Date(2026, 11, 4, 6, 12).getTime(), species: 'monarch' }, screens: 5.1, rests: 0, returning: false }))
      .toBe('A monarch hatched here at 6:12 am, early miles. Flew 5.1 screens with you.');
    const back = noteLine({ specimen: { ...s, visits: 2, screens: 9 }, screens: 5.2, rests: 0, returning: true }, new Date(2026, 11, 7, 12).getTime());
    expect(back).toBe('Your blue morpho from 3 days ago woke on the willow. 14.2 screens across 2 visits.');
    expect(noteLine({ specimen: { ...s, species: 'oak911' }, screens: 0, rests: 0, returning: false })).toMatch(/^An oak green swallowtail/);
    for (const t of [back]) expect(t).not.toMatch(DASHES);
  });
});

describe('The butterfly', () => {
  const spec: Specimen = { seed: 4821, species: 'swallowtail', bornAt: 0, visits: 1, screens: 0, rests: 0 };

  it('hatches, says when its first wingbeat lands, and settles on the willow', () => {
    const said: BfEvent[] = [];
    const bf = new Butterfly({ still: false, phone: false, on: e => said.push(e) });
    const sc = scene();
    bf.meet(spec, true, sc);
    expect(bf.hatching).toBe(true);
    for (let i = 0; i < 60 * 7; i++) bf.step(1 / 60, sc);
    expect(said).toContain('born');
    expect(bf.hatching).toBe(false);
    expect(Math.hypot(bf.x - 420, bf.y - (300 - 54 * 0.3))).toBeLessThan(3);
  });

  it('follows the page, comes to a held finger, drinks, and never draws a NaN', () => {
    const bf = new Butterfly({ still: false, phone: true, on: () => {} });
    bf.meet(spec, false, scene());
    const out = new Float32Array(MAX_POINTS * STRIDE);
    let y = 0;
    for (let i = 0; i < 1000; i++) {
      if (i < 300) y += 9;
      else if (i < 400) y -= 27;
      const sc = scene(Math.max(0, y));
      if (i === 450) bf.finger('down', 600, 400);
      if (i === 520) expect(['hand', 'approach']).toContain(bf.state().mode);
      if (i === 600) bf.finger('up', 600, 400);
      if (i === 700) bf.drink(800, 780);
      bf.step(1 / 60, sc);
      const n = bf.emit(out, sc);
      expect(n).toBeLessThanOrEqual(MAX_POINTS);
      for (let j = 0; j < n * STRIDE; j++) if (!Number.isFinite(out[j])) throw new Error(`NaN at step ${i}`);
    }
    expect(bf.flown).toBeGreaterThan(900);
    expect(bf.rests).toBeGreaterThan(0);
  });

  it('holds still under reduced motion, on the willow, wings open', () => {
    const bf = new Butterfly({ still: true, phone: false, on: () => {} });
    const sc = scene();
    bf.meet(spec, true, sc);
    expect(bf.hatching).toBe(false);
    const x = bf.x, y0 = bf.y;
    for (let i = 0; i < 120; i++) bf.step(1 / 60, scene(i * 20));
    expect(bf.x).toBe(x);
    expect(bf.y).toBe(y0);
    expect(bf.busy()).toBe(false);
  });

  it('roosts with its kin under the holiday lights in winter, and they scatter when the willow is tapped', () => {
    const said: BfEvent[] = [];
    const bf = new Butterfly({ still: false, phone: false, on: e => said.push(e) });
    bf.meet(spec, false, scene());
    for (let i = 0; i < 300; i++) bf.step(1 / 60, scene(0, { winter: 1, lights: 1 }));
    expect(bf.roosting()).toBeGreaterThanOrEqual(4);
    bf.scatter();
    expect(said).toContain('scatter');
    for (let i = 0; i < 300; i++) bf.step(1 / 60, scene(0, { summer: 1 }));
    expect(bf.roosting()).toBe(0);
  });

  it('flies with the footer flock, answers the demos, hops on a spring, and still draws no NaN', () => {
    const bf = new Butterfly({ still: false, phone: false, on: () => {} });
    bf.meet(spec, false, scene());
    const out = new Float32Array(MAX_POINTS * STRIDE), plate = {} as Element;
    let n = 0;
    for (let i = 0; i < 600; i++) {
      const sc = { ...scene(i < 200 ? 2900 : 2900, { autumn: 1 }), perches: [{ x: 1300, y: 3200, el: plate }] };
      if (i === 250) bf.react('double', plate, sc);
      if (i === 300) bf.react('glint', plate, sc);
      if (i === 350) bf.react('step', plate, sc);
      if (i === 400) bf.hop(t => -26 * Math.exp(-t * 4) * Math.cos(t * 12));
      bf.step(1 / 60, sc);
      n = bf.emit(out, sc);
      for (let j = 0; j < n * STRIDE; j++) if (!Number.isFinite(out[j])) throw new Error(`NaN at step ${i}`);
    }
    expect(n).toBeGreaterThan(600);
  });

  it('draws the small one in twenty two dots, the same from the same seed', () => {
    expect(miniDots(spec)).toHaveLength(22);
    expect(miniSvg(spec)).toBe(miniSvg({ ...spec }));
    expect(miniSvg(spec)).toMatch(/^<svg[^>]+viewBox="0 0 32 32"/);
  });
});

