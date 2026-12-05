/* The butterflies, as numbers. A wing is a lattice of scales inside an outline, and each scale is one colour, the way
   a real wing is: thousands of tiny single coloured scales, which is to say a wing is already pixel art. The right
   wing is built here and the left is its mirror. Nothing here touches the page, so it's all testable.

   Every visitor gets a seed. The seed picks the species and nudges it (vein weight, hindwing size, spot rhythm,
   brightness), so no two are quite the same. Four are common. Three are rare: a luna moth that turns up late at night,
   a glasswing you can see the stars through, and a swallowtail in the green of the someday car, which comes to anyone
   who has taken the road or the drive. */

export type Rgb = [number, number, number];
export type SpeciesKey = 'morpho' | 'monarch' | 'swallowtail' | 'lady' | 'luna' | 'glasswing' | 'oak911';

export type Species = {
  key: SpeciesKey;
  /** How the field note says it, after "A" or "An". */
  name: string;
  rare: boolean;
  /** The wing from its root out (c1 to c2), the shimmer it takes on at an angle, the dark margin and the spots in it. */
  c1: Rgb; c2: Rgb; irid: Rgb; margin: Rgb; spot: Rgb;
  /** The veins: dark lines (null) or a colour of their own, and how heavy. */
  vein: Rgb | null; veinW: number;
  /** The light it casts on the dots around it. */
  glow: Rgb;
  /** Where the margin starts (0 root, 1 edge), forewing and hindwing reach, tail length (0 none). */
  marginAt: number; fore: number; hind: number; tail: number;
  eye: boolean;
  /** See through between the veins (the glasswing). */
  glass?: boolean;
  /** Feathered antennae (the luna). */
  feather?: boolean;
};

const C = (h: string): Rgb => [parseInt(h.slice(1, 3), 16) / 255, parseInt(h.slice(3, 5), 16) / 255, parseInt(h.slice(5, 7), 16) / 255];

export const SPECIES: Record<SpeciesKey, Species> = {
  morpho: {
    key: 'morpho', name: 'blue morpho', rare: false,
    c1: C('#143aff'), c2: C('#40e4ff'), irid: C('#b066ff'), margin: C('#211a3d'), spot: C('#f2f6ff'),
    vein: null, veinW: 1, glow: C('#4d80ff'), marginAt: 0.83, fore: 1, hind: 0.82, tail: 0, eye: false,
  },
  monarch: {
    key: 'monarch', name: 'monarch', rare: false,
    c1: C('#ff5405'), c2: C('#ffb22e'), irid: C('#ffe673'), margin: C('#29141f'), spot: C('#fff7e0'),
    vein: null, veinW: 1.7, glow: C('#ff8026'), marginAt: 0.8, fore: 1.03, hind: 0.8, tail: 0, eye: false,
  },
  swallowtail: {
    key: 'swallowtail', name: 'swallowtail', rare: false,
    c1: C('#0de69e'), c2: C('#ff66b3'), irid: C('#80ffe6'), margin: C('#1a1733'), spot: C('#ffe68c'),
    vein: null, veinW: 1.1, glow: C('#59ffcc'), marginAt: 0.78, fore: 0.98, hind: 0.78, tail: 1.1, eye: true,
  },
  lady: {
    key: 'lady', name: 'painted lady', rare: false,
    c1: C('#d9612e'), c2: C('#ffa15a'), irid: C('#ffd099'), margin: C('#1f1214'), spot: C('#fff2d9'),
    vein: null, veinW: 1.2, glow: C('#ff8c4d'), marginAt: 0.82, fore: 1.02, hind: 0.8, tail: 0, eye: false,
  },
  luna: {
    key: 'luna', name: 'rare luna moth', rare: true,
    c1: C('#9ef2c7'), c2: C('#d1ffe0'), irid: C('#f0fff5'), margin: C('#6b8c5c'), spot: C('#ffe08c'),
    vein: C('#7fbf9c'), veinW: 0.8, glow: C('#a6ffcc'), marginAt: 0.95, fore: 0.96, hind: 0.86, tail: 1.55, eye: true, feather: true,
  },
  glasswing: {
    key: 'glasswing', name: 'rare glasswing', rare: true,
    c1: C('#c9d6ff'), c2: C('#e6ecff'), irid: C('#ffffff'), margin: C('#8c3f1a'), spot: C('#fff5e6'),
    vein: C('#b35a26'), veinW: 0.9, glow: C('#ff9a59'), marginAt: 0.9, fore: 1, hind: 0.8, tail: 0, eye: false, glass: true,
  },
  oak911: {
    key: 'oak911', name: 'oak green swallowtail', rare: true,
    c1: C('#1f4a33'), c2: C('#2f6646'), irid: C('#9fbf66'), margin: C('#13251b'), spot: C('#a8572a'),
    vein: C('#e9b860'), veinW: 1, glow: C('#e9b860'), marginAt: 0.84, fore: 1, hind: 0.8, tail: 1.05, eye: false,
  },
};

export const COMMON: SpeciesKey[] = ['morpho', 'monarch', 'swallowtail', 'lady'];
export const isSpecies = (k: string | null | undefined): k is SpeciesKey => !!k && k in SPECIES;

/** A small, fast, seeded random source. The same seed always gives the same butterfly. */
export function rng(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Which species a seed hatches into. Late at night (11 pm to 4 am) a luna is likelier; someone back from the road or
 *  the drive gets the green swallowtail. */
export function pick(seed: number, hour: number, quest = false): SpeciesKey {
  if (quest) return 'oak911';
  const r = rng(seed ^ 0x5bd1e995)();
  const luna = hour >= 23 || hour < 4 ? 0.08 : 0.015;
  if (r < luna) return 'luna';
  if (r < luna + 0.025) return 'glasswing';
  if (r < luna + 0.035) return 'oak911';
  return COMMON[Math.min(3, Math.floor(((r - luna - 0.035) / (1 - luna - 0.035)) * 4))];
}

/** The four digit number on the specimen. */
export const tag = (seed: number) => String((seed >>> 0) % 10000).padStart(4, '0');

/** A species as this seed has it: the same kind, nudged a little. */
export function variant(key: SpeciesKey, seed: number): Species {
  const base = SPECIES[key], r = rng(seed ^ 0x9e3779b9);
  const k = 0.94 + r() * 0.12;
  const tint = (c: Rgb): Rgb => [Math.min(1, c[0] * k), Math.min(1, c[1] * k), Math.min(1, c[2] * k)];
  return { ...base, c1: tint(base.c1), c2: tint(base.c2), veinW: base.veinW * (0.85 + r() * 0.3), hind: base.hind * (0.96 + r() * 0.08), fore: base.fore * (0.98 + r() * 0.04) };
}

export type Wing = {
  n: number; step: number;
  /** Each scale's place on the right wing (x out from the body, y back along it, both in wing lengths). */
  x: Float32Array; y: Float32Array;
  /** How far out it is, 0 at the root to 1 at the edge, and its colour. */
  r: Float32Array; col: Float32Array;
  /** 0 a scale, 1 the margin, 2 a spot, 3 an eyespot, 4 a vein. And a random number per scale, for glints. */
  kind: Uint8Array; rnd: Float32Array;
  /** How opaque: 1, or a little for the glass between the veins. */
  alpha: Float32Array;
};

const angDiff = (a: number, b: number) => { let d = a - b; while (d > Math.PI) d -= 2 * Math.PI; while (d < -Math.PI) d += 2 * Math.PI; return d; };
const mix = (a: Rgb, b: Rgb, t: number): Rgb => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
const sm = (a: number, b: number, v: number) => { const t = Math.min(1, Math.max(0, (v - a) / (b - a))); return t * t * (3 - 2 * t); };

/** The wing's outline, as a reach at each angle from the root (0 straight out, negative toward the head). */
export function edge(sp: Species) {
  return (a: number) => {
    const uf = (a + 0.55) / 1.0;
    const f = Math.abs(uf) >= 1 ? 0 : sp.fore * Math.pow(Math.cos(uf * Math.PI / 2), 0.55);
    const uh = (a - 0.75) / 0.92;
    let h = Math.abs(uh) >= 1 ? 0 : sp.hind * Math.pow(Math.cos(uh * Math.PI / 2), 0.6);
    h *= 1 - 0.05 * (0.5 + 0.5 * Math.cos(a * 16));
    if (sp.tail > 0) {
      const w = (a - (sp.feather ? 1.28 : 1.2)) / (sp.feather ? 0.13 : 0.11);
      if (Math.abs(w) < 1) h = Math.max(h, sp.tail * Math.pow(Math.cos(w * Math.PI / 2), 0.8));
    }
    return Math.max(f, h);
  };
}

const VEINS = [-1.28, -1.02, -0.78, -0.54, -0.3, -0.08, 0.16, 0.42, 0.68, 0.94, 1.2, 1.42];

/** The right wing's scales, on a lattice `step` wing lengths apart. */
export function makeWing(sp: Species, step: number, seed = 1): Wing {
  const outline = edge(sp), r0 = rng(seed);
  const spots = 16 + Math.floor(r0() * 5);
  const eA = 0.82, eR = 0.52 * outline(eA), ex = Math.cos(eA) * eR, ey = Math.sin(eA) * eR;
  const coarse = step > 0.05;
  const xs: number[] = [], ys: number[] = [], rs: number[] = [], kinds: number[] = [], cols: number[] = [], rnds: number[] = [], al: number[] = [];
  for (let gx = step * 0.5; gx < 1.6; gx += step) for (let gy = -1.25; gy < 1.75; gy += step) {
    const a = Math.atan2(gy, gx), rad = Math.hypot(gx, gy), e = outline(a);
    if (rad >= e || rad < 0.07) continue;
    const r = rad / e;
    let kind = 0, col = mix(sp.c1, sp.c2, sm(0.08, 0.95, r)), alpha = 1, vein = false;
    const vw = coarse ? step * 0.42 : (0.02 + 0.012 * rad) * sp.veinW;
    VEINS.forEach((va, i) => { if ((!coarse || i % 2 === 0) && Math.abs(angDiff(a, va)) * rad < vw && rad > (coarse ? 0.3 : 0.14)) vein = true; });
    if (!coarse && a > -1.15 && a < -0.12 && Math.abs(rad - 0.42) < 0.02 * sp.veinW) vein = true;
    if (r > sp.marginAt) {
      kind = 1; col = sp.margin;
      const mid = sp.marginAt + (1 - sp.marginAt) * 0.5;
      if (Math.abs(r - mid) < Math.max(step * 0.75, 0.04) && Math.cos(a * spots) > 0.5) { kind = 2; col = sp.spot; }
    }
    // The painted lady and the monarch carry a dark tip with pale spots on the forewing; the glasswing too.
    if ((sp.key === 'lady' || sp.key === 'glasswing') && a < -0.75 && r > 0.58) {
      kind = 1; col = sp.margin;
      if (Math.cos(a * 30 + r * 9) > 0.62) { kind = 2; col = sp.spot; }
    }
    if (sp.key === 'monarch' && a > -1.2 && a < -0.7 && r > 0.6 && r < 0.8 && Math.cos(a * 34) > 0.6) { kind = 2; col = [1, 0.85, 0.6]; }
    if (sp.eye) {
      const d = Math.hypot(gx - ex, gy - ey), big = sp.key === 'luna' ? 0.1 : 0.13;
      if (d < big) { kind = 3; col = d < big * 0.27 ? [1, 1, 1] : d < big * 0.58 ? (sp.key === 'luna' ? [0.45, 0.2, 0.25] : [0.08, 0.05, 0.14]) : [1, 0.78, 0.25]; vein = false; }
    }
    if (vein && kind === 0) { kind = 4; col = sp.vein ?? mix(col, sp.margin, 0.78); }
    if (sp.glass && kind === 0) { alpha = 0.16; col = mix(col, [1, 1, 1], 0.4); }
    xs.push(gx); ys.push(gy); rs.push(r); kinds.push(kind); cols.push(col[0], col[1], col[2]); rnds.push(r0()); al.push(alpha);
  }
  return { n: xs.length, step, x: Float32Array.from(xs), y: Float32Array.from(ys), r: Float32Array.from(rs), col: Float32Array.from(cols),
    kind: Uint8Array.from(kinds), rnd: Float32Array.from(rnds), alpha: Float32Array.from(al) };
}

export type Body = { pts: [number, number, number][]; ant: [number, number, number][]; tongue: [number, number][] };

/** The body (head, thorax, abdomen), the antennae and the tongue it uncurls to drink, in wing lengths. */
export function makeBody(step: number, feather = false): Body {
  const pts: [number, number, number][] = [], s = step * 0.62;
  for (let y = -0.2; y <= 0.62; y += s) {
    const w = y < -0.08 ? 0.045 : y < 0.16 ? 0.062 : 0.05 + (0.012 - 0.05) * ((y - 0.16) / 0.46);
    for (let x = -w; x <= w + 1e-6; x += s) pts.push([x, y, y < -0.08 ? 1 : 0]);
  }
  const ant: [number, number, number][] = [];
  for (const side of [-1, 1]) for (let t = 0; t <= 1.0001; t += 0.07) {
    const x = side * (0.025 + 0.175 * t), y = -0.2 - 0.46 * t - Math.sin(t * Math.PI) * 0.03;
    ant.push([x, y, feather ? (t > 0.25 ? 2 : 0) : t > 0.88 ? 1 : 0]);
  }
  const tongue: [number, number][] = [];
  for (let t = 0; t <= 1.0001; t += 0.12) tongue.push([0.012 * Math.sin(t * 6), -0.2 - 0.22 * t]);
  return { pts, ant, tongue };
}

/** The chrysalis: a jade drop with a crown of gold dots, in its own length units (u across, v down from the stem). */
export function makeChrysalis(step = 0.05) {
  const u: number[] = [], v: number[] = [], gold: number[] = [];
  for (let y = 0.02; y < 1; y += step) {
    const hw = 0.27 * Math.pow(Math.sin(Math.PI * y), 0.72) * (1 - 0.3 * y);
    for (let x = -hw; x <= hw + 1e-6; x += step) {
      const g = (Math.abs(y - 0.24) < step * 0.6 && Math.round(x / step) % 2 === 0) || (Math.abs(y - 0.62) < step * 0.6 && Math.abs(x) > hw * 0.6);
      u.push(x); v.push(y); gold.push(g ? 1 : 0);
    }
  }
  return { n: u.length, u: Float32Array.from(u), v: Float32Array.from(v), gold: Uint8Array.from(gold) };
}
