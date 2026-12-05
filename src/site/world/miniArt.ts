import { variant, type Rgb } from '../lakeside/species';
import type { Specimen } from './specimenStore';

/* The visitor's butterfly in twenty two dots on a 32 square: for the tab's icon while it rides the cursor, and for the
   small one that waits on the other pages (MiniButterfly.tsx). The same seed, so the same colours. */

export type Dot = { x: number; y: number; r: number; c: string };

const hex = (c: Rgb) => `#${c.map(v => Math.round(Math.min(1, Math.max(0, v)) * 255).toString(16).padStart(2, '0')).join('')}`;
const mix = (a: Rgb, b: Rgb, t: number): Rgb => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];

export function miniDots(s: Pick<Specimen, 'species' | 'seed'>): Dot[] {
  const sp = variant(s.species, s.seed);
  const inner = hex(sp.c1), mid = hex(mix(sp.c1, sp.c2, 0.6)), outer = hex(sp.c2), edge = hex(sp.margin), spot = hex(sp.spot);
  const body = hex([0.24 + sp.c1[0] * 0.15, 0.2 + sp.c1[1] * 0.12, 0.3 + sp.c1[2] * 0.15]);
  const right: Dot[] = [
    { x: 20.2, y: 10, r: 2.3, c: inner }, { x: 24.6, y: 9, r: 2.2, c: mid }, { x: 28, y: 11.4, r: 1.7, c: edge },
    { x: 21.6, y: 14.4, r: 2.2, c: mid }, { x: 25.4, y: 13.8, r: 1.9, c: outer }, { x: 28.2, y: 15.4, r: 1.3, c: spot },
    { x: 20.4, y: 19.4, r: 2.1, c: inner }, { x: 23.8, y: 21.6, r: 1.8, c: outer },
  ];
  return [
    ...right, ...right.map(d => ({ ...d, x: 32 - d.x })),
    { x: 16, y: 12, r: 1.5, c: body }, { x: 16, y: 15.6, r: 1.7, c: body }, { x: 16, y: 19.4, r: 1.4, c: body }, { x: 16, y: 22.6, r: 1.1, c: body },
    { x: 13.6, y: 7.4, r: 1, c: spot }, { x: 18.4, y: 7.4, r: 1, c: spot },
  ];
}

/** The same, as an SVG on the favicon's dark rounded square. */
export function miniSvg(s: Pick<Specimen, 'species' | 'seed'>) {
  const dots = miniDots(s).map(d => `<circle cx="${d.x}" cy="${d.y}" r="${d.r}" fill="${d.c}"/>`).join('');
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32"><rect width="32" height="32" rx="7" fill="#0a0a0a"/>${dots}</svg>`;
}
