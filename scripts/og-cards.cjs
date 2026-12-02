/* The avenue look's link previews: a picture of each project page's own first screen, 1200 by 630, with the links that
   can't be pressed in a picture left out. Run it against a built preview after a project page's first screen changes:
     npm run build && npx vite preview --port 4173 &
     npm i --no-save sharp@0.33 && node scripts/og-cards.cjs
   then bump V in src/site/meta.ts so previews fetch the new pictures. */
const { chromium } = require('playwright');
const sharp = require('sharp');
const path = require('node:path');

const ids = ['ai-teammate', 'psyche', 'dervo', 'trace', 'easeprint', 'dryline', 'comehome', 'arro'];
const out = path.join(__dirname, '..', 'public', 'og', 'avenue');

(async () => {
  const b = await chromium.launch();
  const ctx = await b.newContext({ viewport: { width: 1200, height: 630 }, deviceScaleFactor: 2, reducedMotion: 'reduce' });
  for (const id of ids) {
    const p = await ctx.newPage();
    await p.goto(`http://127.0.0.1:4173/projects/${id}`, { waitUntil: 'networkidle' });
    await p.addStyleTag({ content: '.av-nav, .pg-links, .av-skip { visibility: hidden !important; }' });
    await p.evaluate(() => document.fonts.ready);
    await p.waitForTimeout(600);
    await sharp(await p.screenshot()).resize(1200, 630).jpeg({ quality: 86, mozjpeg: true }).toFile(path.join(out, `${id}.jpg`));
    await p.close();
  }
  await b.close();
})();
