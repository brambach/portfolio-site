import { makeBody, makeWing, SPECIES, tag, variant } from '../lakeside/species';
import { clock, type Specimen } from './specimenStore';
import { BUTTERFLY } from './copy';

/* The specimen card: the visitor's own butterfly, drawn in the same round dots on the same night, square, to keep or
   to post. Made in the browser on a click, from the seed alone, and handed to the share sheet where there is one, or
   saved as a file where there isn't. */

const SIZE = 1200;

export function drawCard(s: Specimen): HTMLCanvasElement {
  const cv = document.createElement('canvas');
  cv.width = cv.height = SIZE;
  const c = cv.getContext('2d')!;
  const sp = variant(s.species, s.seed);
  c.fillStyle = '#0b0817'; c.fillRect(0, 0, SIZE, SIZE);
  // The panel's dots, unlit, with a little of the butterfly's light on them.
  const pitch = 13, cx = SIZE / 2, cy = SIZE * 0.44;
  for (let y = pitch / 2; y < SIZE; y += pitch) for (let x = pitch / 2; x < SIZE; x += pitch) {
    const d = Math.hypot(x - cx, y - cy) / 520, k = Math.exp(-d * d * 2.2);
    c.fillStyle = `rgba(${Math.round(40 + sp.glow[0] * 120 * k)},${Math.round(34 + sp.glow[1] * 120 * k)},${Math.round(70 + sp.glow[2] * 120 * k)},${(0.28 + 0.5 * k).toFixed(3)})`;
    c.beginPath(); c.arc(x, y, 1.4 + 2.2 * k, 0, Math.PI * 2); c.fill();
  }
  // The butterfly, wings open, every scale a dot.
  const wing = makeWing(sp, 1 / 30, s.seed), S = 380, theta = 0.12, cT = Math.cos(theta);
  const rgb = (r: number, g: number, b: number, a = 1) => `rgba(${Math.round(Math.min(1, r) * 255)},${Math.round(Math.min(1, g) * 255)},${Math.round(Math.min(1, b) * 255)},${a})`;
  c.save();
  c.shadowBlur = 14;
  for (const side of [1, -1]) for (let i = 0; i < wing.n; i++) {
    const x = cx + side * wing.x[i] * cT * S, y = cy + wing.y[i] * S;
    const o = i * 3, k = wing.kind[i];
    let r = wing.col[o], g = wing.col[o + 1], b = wing.col[o + 2];
    if (k === 0) { const sh = 0.5 + 0.5 * Math.sin(wing.x[i] * 6 + wing.y[i] * 2); r += (sp.irid[0] - r) * 0.4 * sh; g += (sp.irid[1] - g) * 0.4 * sh; b += (sp.irid[2] - b) * 0.4 * sh; }
    const a = wing.alpha[i];
    c.shadowColor = rgb(r, g, b, 0.55 * a);
    c.fillStyle = rgb(r, g, b, a);
    c.beginPath(); c.arc(x, y, wing.step * S * 0.44, 0, Math.PI * 2); c.fill();
  }
  c.restore();
  const body = makeBody(1 / 16, sp.feather), bp = (1 / 16) * S * 0.62;
  c.fillStyle = rgb(0.22 + sp.c1[0] * 0.15, 0.19 + sp.c1[1] * 0.12, 0.3 + sp.c1[2] * 0.15);
  for (const [x, y] of body.pts) { c.beginPath(); c.arc(cx + x * S, cy + y * S, bp * 0.62, 0, Math.PI * 2); c.fill(); }
  for (const [x, y, k] of body.ant) {
    c.fillStyle = k === 1 ? rgb(sp.spot[0], sp.spot[1], sp.spot[2]) : 'rgba(150,140,175,1)';
    c.beginPath(); c.arc(cx + x * S, cy + y * S, k === 1 ? bp * 0.75 : bp * 0.38, 0, Math.PI * 2); c.fill();
  }
  // The label, set like the site's small print.
  const name = SPECIES[s.species].name, born = new Date(s.bornAt);
  const day = born.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
  c.textBaseline = 'alphabetic';
  c.fillStyle = 'rgba(243,239,253,0.96)';
  c.font = '600 56px "Schibsted Grotesk Variable", "Schibsted Grotesk", "Helvetica Neue", Arial, sans-serif';
  c.fillText(name.charAt(0).toUpperCase() + name.slice(1), 84, SIZE - 176);
  c.fillStyle = 'rgba(243,239,253,0.62)';
  c.font = '500 26px "Geist Mono Variable", "Geist Mono", ui-monospace, Menlo, monospace';
  c.fillText(`#${tag(s.seed)} · HATCHED ${clock(s.bornAt).toUpperCase()} · ${day.toUpperCase()}`, 86, SIZE - 120);
  c.textAlign = 'right';
  c.fillStyle = `rgba(${Math.round(sp.glow[0] * 255)},${Math.round(sp.glow[1] * 255)},${Math.round(sp.glow[2] * 255)},0.9)`;
  c.fillText(BUTTERFLY.site.toUpperCase(), SIZE - 84, SIZE - 120);
  return cv;
}

/** Shares the card where the browser can (a phone's share sheet, so it can go straight to a post), or saves it. */
export async function saveCard(s: Specimen) {
  if (document.fonts?.ready) await document.fonts.ready;
  const cv = drawCard(s);
  const blob = await new Promise<Blob | null>(res => cv.toBlob(res, 'image/png'));
  if (!blob) return;
  const file = `${SPECIES[s.species].name.replace(/^rare /, '').replace(/\s+/g, '-')}-${tag(s.seed)}.png`;
  const nav = navigator as Navigator & { canShare?: (d: ShareData) => boolean };
  const asFile = typeof File === 'function' ? new File([blob], file, { type: 'image/png' }) : null;
  if (asFile && nav.canShare?.({ files: [asFile] }) && !matchMedia('(hover: hover) and (pointer: fine)').matches) {
    await nav.share({ files: [asFile], title: `${SPECIES[s.species].name} #${tag(s.seed)}` });
    return;
  }
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url; a.download = file;
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 4000);
}
