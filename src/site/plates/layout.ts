/* Where each plate sits for a given window. The plates are separate sheets, so a phone doesn't get a crop of
   the desktop picture: the far shore, the road and the pine are each placed for the shape of the screen.
   Everything is in view units, 0..1 across and down. */
import { clamp, mix, smooth, type Light } from './sky';

export type Rect = [x: number, y: number, w: number, h: number];
/** The wheel the sun and moon ride: its centre sits on the ridge, the sun on one side and the moon opposite. */
export type Orbit = { cx: number; cy: number; rx: number; ry: number };
export type Layout = { far: Rect; road: Rect; car: Rect; pine: Rect; horizon: number; orbit: Orbit; r: number; aspect: number };

const SHAPE = { far: 2576 / 1104, road: 2200 / 1650, pine: 1500 / 2000, car: 990 / 555 };

// A plate is sized by its height in view heights, and pinned by one of its own points to a point of the view.
type Pin = { h: number; at: [number, number]; to: [number, number] };
const WIDE = { far: { h: .86, at: [.66, .52], to: [.585, .54] }, road: { h: 1.1, at: [.5, .712], to: [.5, .925] }, pine: { h: .86, at: [.62, 1], to: [.965, 1.07] } } satisfies Record<string, Pin>;
const TALL = { far: { h: .42, at: [.66, .52], to: [.56, .60] }, road: { h: .60, at: [.665, .712], to: [.44, .88] }, pine: { h: .5, at: [.62, 1], to: [.97, 1.03] } } satisfies Record<string, Pin>;

const pin = (a: Pin, b: Pin, k: number): Pin => ({ h: mix(a.h, b.h, k), at: [mix(a.at[0], b.at[0], k), mix(a.at[1], b.at[1], k)], to: [mix(a.to[0], b.to[0], k), mix(a.to[1], b.to[1], k)] });

function place(p: Pin, shape: number, aspect: number, cover: boolean): Rect {
  let h = p.h, w = (h * shape) / aspect;
  if (cover && w < 1.03) { h *= 1.03 / w; w = 1.03; }
  let x = p.to[0] - p.at[0] * w;
  if (cover) x = clamp(x, 1 - w + .008, -.008);     // a little spare each side for the shift between plates
  return [x, p.to[1] - p.at[1] * h, w, h];
}

export function layoutFor(vw: number, vh: number): Layout {
  const aspect = vw / Math.max(vh, 1);
  const k = smooth(.62, 1.5, aspect);            // 0 on a phone held upright, 1 on a desktop
  const far = place(pin(TALL.far, WIDE.far, k), SHAPE.far, aspect, true);
  const road = place(pin(TALL.road, WIDE.road, k), SHAPE.road, aspect, true);
  const pine = place(pin(TALL.pine, WIDE.pine, k), SHAPE.pine, aspect, false);
  // The 911 rides the right lane of the road plate, wherever that plate lands.
  const cw = road[2] * .19, ch = (cw * aspect) / SHAPE.car;
  const car: Rect = [road[0] + road[2] * .645 - cw / 2, road[1] + road[3] * .683 - ch / 2, cw, ch];
  const horizon = far[1] + far[3] * .52;
  const cy = far[1] + far[3] * mix(.36, .345, k);
  const orbit = { cx: mix(.5, .636, k), cy, rx: mix(.24, .06, k), ry: cy - mix(.35, .155, k) };
  return { far, road, car, pine, horizon, orbit, r: clamp(.026 * vw, 20, 46) / vh, aspect };
}

/** Where the sun and moon are in the view, and how much of each shows. */
export function bodies(l: Layout, light: Light) {
  const o = l.orbit, turn = (Math.PI * (light.hs - 6)) / 12;
  const at = (a: number, alt: number): [number, number, number, number] =>
    [o.cx - o.rx * Math.cos(a), o.cy + l.r * .35 - o.ry * Math.sin(a), l.r, smooth(-.3, -.12, alt)];
  return { sun: at(turn, light.sunAlt), moon: at(turn + Math.PI, light.moonAlt) };
}

/** The ten lamps on the far shore, on the far plate. One for each piece of work, west to east. */
export const LAMPS: [number, number][] = [
  [.052, .549], [.158, .547], [.262, .545], [.395, .541], [.468, .522],
  [.545, .519], [.628, .517], [.71, .517], [.815, .515], [.93, .514],
];
// The order they come on as it gets dark, and how dark it has to be for each.
const ORDER = [6, 2, 8, 4, 0, 7, 3, 9, 1, 5];
export const lampLit = (i: number, night: number) => smooth(.12 + ORDER[i] * .075, .2 + ORDER[i] * .075, night);
