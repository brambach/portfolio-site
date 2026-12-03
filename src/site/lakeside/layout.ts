/* Where things stand in the scene. Scene units: y runs 0 (bottom) to 1 (top), x is centred, so the frame spans
   -aspect/2 to aspect/2. The shader (shaders.ts) and the particles (sim.ts) both read this, so a leaf lands on the
   same grass the shader draws. */

export type Layout = {
  aspect: number;
  /** The willow's trunk, its foot, and its size. */
  tx: number; base: number; s: number;
  /** The waterline of the far shore. */
  hz: number;
  /** The top of the low grass bank along the bottom. */
  floor: number;
  /** The sun, upper right, where the light comes from. */
  sun: [number, number];
  /** Where the swing hangs from, and how long its ropes are. */
  pivot: [number, number]; rope: number;
  /** The middle of the willow's crown and its half width and height. */
  crown: [number, number, number, number];
};

const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
const clamp = (v: number, a = 0, b = 1) => Math.min(b, Math.max(a, v));

/** `lift` raises the whole world up the frame (0 to about 0.25), for a box with words over its lower part. */
export function layout(aspect: number, lift = 0): Layout {
  const half = aspect / 2;
  // Wide screens get a tree at full size off to the left; tall ones a smaller tree nearer the middle, so the swing
  // and the lake still both fit.
  const wide = clamp((aspect - 0.5) / 1.3);
  const s = lerp(0.62, 1, wide);
  const tx = -half + lerp(0.13, 0.5, wide);
  const base = lerp(0.24, 0.27, wide) + lift;
  const hz = lerp(0.47, 0.5, wide) + lift * 0.85;
  const floor = 0.11 + lift * 0.7;
  const sun: [number, number] = [half - lerp(0.12, 0.42, wide), Math.min(0.9, lerp(0.8, 0.74, wide) + lift * 0.45)];
  const fork = base + 0.36 * s;
  const pivot: [number, number] = [tx + 0.27 * s, fork + 0.07 * s];
  const rope = pivot[1] - (groundAt(pivot[0], { tx, base, s, floor }) + 0.075);
  return { aspect, tx, base, s, hz, floor, sun, pivot, rope, crown: [tx + 0.04 * s, fork + 0.18 * s, 0.37 * s, 0.19 * s] };
}

/** The top of the grass at x: a low bank along the bottom that rises into the hill the willow stands on. Mirrors
 *  ground() in the shader, less its fine noise. */
export function groundAt(x: number, l: Pick<Layout, 'tx' | 'base' | 's' | 'floor'>): number {
  const w = 0.42 * l.s + 0.2;
  return l.floor + (l.base - l.floor) * Math.exp(-(((x - l.tx) / w) ** 2));
}

/** Whether the lake shows at x (some water between the grass and the far shore). */
export const lakeAt = (x: number, l: Layout) => groundAt(x, l) < l.hz - 0.04;
