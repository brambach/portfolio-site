import { motion, sample, type V } from './pose';

/* How far the shoulders and the hips have turned, seen from above, in degrees from address. Read off the capture itself
   (pose.ts), so it's what this golfer did: 90 and 49 at the top, and by the strike the hips are already well open. */

const heading = (a: V, b: V) => Math.atan2(b[2] - a[2], b[0] - a[0]) * 180 / Math.PI;
const wrap = (d: number) => ((d + 540) % 360) - 180;
const STEPS = 400;
let table: Float32Array | undefined;

function read() {
  const rows = new Float32Array((STEPS + 1) * 2);
  let shoulders = 0, hips = 0;
  for (let i = 0; i <= STEPS; i++) {
    const { arms, legs } = motion(sample(i / STEPS));
    const s = heading(arms[0].shoulder, arms[1].shoulder), h = heading(legs[0].hip, legs[1].hip);
    if (!i) { shoulders = s; hips = h; }
    rows[i * 2] = wrap(s - shoulders);
    rows[i * 2 + 1] = wrap(h - hips);
  }
  return rows;
}

/** Positive is wound up, away from the target. Negative is opened up past it. */
export function turn(t: number) {
  table ??= read();
  const at = Math.min(1, Math.max(0, t)) * STEPS, i = Math.min(STEPS - 1, Math.floor(at)), f = at - i;
  const between = (k: number) => table![i * 2 + k] + (table![i * 2 + 2 + k] - table![i * 2 + k]) * f;
  return { shoulders: between(0), hips: between(1) };
}
