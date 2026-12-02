/* Cuts every picture the avenue look shows into AVIF at a few widths, next to the original, and writes the list the
   pages read (src/site/avenue/pics.json), so a phone downloads a picture its own size, often a tenth of the bytes of
   the full 1600 pixel JPEG. Every current browser shows AVIF; the few that don't get the original JPEG.

   Run it after adding or changing a picture:  npm i --no-save sharp@0.33 && node scripts/pictures.mjs
   It skips cuts that are already newer than their original. */
import { readFileSync, statSync, writeFileSync, existsSync } from 'node:fs';
import path from 'node:path';
import sharp from 'sharp';

const root = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');
const pub = (src) => path.join(root, 'public', src);
const WIDTHS = [640, 1100, 1600];

// Every picture path in the avenue's copy and the stories it borrows from.
const sources = ['src/site/block/copy.ts', 'src/site/avenue/work.ts', 'src/site/stories.ts', 'src/site/cobalt/copy.ts', 'src/site/block/psyche.ts', 'src/site/block/teammate.ts']
  .filter(f => existsSync(path.join(root, f)))
  .map(f => readFileSync(path.join(root, f), 'utf8'));
const found = new Set();
for (const s of sources) for (const m of s.matchAll(/['"`](\/[\w/-]+\.(?:jpg|jpeg|png))['"`]/g)) if (!m[1].startsWith('/og/') && existsSync(pub(m[1]))) found.add(m[1]);

const cut = (src, w, ext) => src.replace(/\.(jpg|jpeg|png)$/, `.${w}.${ext}`);
const fresh = (out, src) => existsSync(out) && statSync(out).mtimeMs > statSync(src).mtimeMs;

const list = {};
for (const src of [...found].sort()) {
  const file = pub(src);
  const meta = await sharp(file).metadata();
  const widths = WIDTHS.filter(w => w < meta.width * 0.92);
  widths.push(Math.min(meta.width, 1600));
  const uniq = [...new Set(widths)].sort((a, b) => a - b);
  for (const w of uniq) {
    const avif = pub(cut(src, w, 'avif'));
    if (!fresh(avif, file)) await sharp(file).resize({ width: w }).avif({ quality: 52, effort: 6, chromaSubsampling: '4:2:0' }).toFile(avif);
  }
  list[src] = { w: meta.width, h: meta.height, widths: uniq };
  const kb = (f) => (statSync(f).size / 1024).toFixed(0);
  console.log(src.padEnd(44), `${meta.width}x${meta.height}`.padEnd(10), `jpg ${kb(file)}k`, uniq.map(w => `${w}: ${kb(pub(cut(src, w, 'avif')))}k`).join(' | '));
}
writeFileSync(path.join(root, 'src/site/avenue/pics.json'), JSON.stringify(list, null, 1) + '\n');
console.log(Object.keys(list).length, 'pictures');
