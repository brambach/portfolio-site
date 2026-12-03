/* The home page's link preview for the living world: the lakeside on a winter night with the holiday lights on, the
   name in its dots, the line under it and "Founder, Velenic" above, at 1200 by 630. Run it against a built preview:
     npm run build && npx vite preview --port 4173 &
     npm i --no-save sharp@0.33 && node scripts/og-home.cjs
   OUT names the file in public/ (a new name each time the picture changes, so X and Slack fetch it fresh), and PORT
   picks the preview's port. */
const { chromium } = require('playwright');
const sharp = require('sharp');
const path = require('node:path');

const port = process.env.PORT || 4173;
// Taken a little wider than the card and scaled down, so the words sit smaller and the willow has more room.
const W = Number(process.env.W || 1440);
const out = path.resolve(__dirname, '..', 'public', process.env.OUT || 'og-lakeside-v2.png');

(async () => {
  const b = await chromium.launch({ ...(process.env.CHROME_PATH ? { executablePath: process.env.CHROME_PATH } : {}), args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  const ctx = await b.newContext({ viewport: { width: W, height: Math.round(W * 630 / 1200) }, deviceScaleFactor: 2, reducedMotion: process.env.MOTION ? 'no-preference' : 'reduce' });
  const p = await ctx.newPage();
  await p.goto(`http://127.0.0.1:${port}/?glow=1&year=0.81`, { waitUntil: 'networkidle' });
  // Only the picture, the name, the line and the label: nothing that's pressed or read live.
  await p.addStyleTag({ content: `.av-bar, .av-nav, .av-skip, .wd-lamp, .wd-hud, .wd-now, .wd-logos, .wd-dial, .wd-hero-foot > :not(.wd-hero-words),
    .wd-meta > :not(.open) { display: none !important; }
    .wd-meta { font-size: 16px !important; letter-spacing: .14em !important; }` });
  // The line's tune button reads as plain words in a picture.
  await p.evaluate(() => document.querySelectorAll('.wd-line button').forEach(el => { const em = document.createElement('em'); em.textContent = el.textContent || ''; el.replaceWith(em); }));
  await p.evaluate(() => document.fonts.ready);
  await p.waitForTimeout(Number(process.env.WAIT || 2500));
  await sharp(await p.screenshot()).resize(1200, 630).png({ compressionLevel: 9 }).toFile(out);
  await b.close();
})();
