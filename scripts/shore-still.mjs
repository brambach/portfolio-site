/* The hero's stills and the home page's link preview, taken from the live water (src/site/tahoe/lake/shore.ts). Run it
   whenever the shader changes, or the water will jump when it takes over from its still.

     npm run dev &
     CHROME_PATH=... node scripts/shore-still.mjs

   The page is loaded with its frame loop stopped, so every picture is the first frame the water draws. */
import { writeFileSync } from 'node:fs';
import { chromium } from 'playwright';

const base = process.env.BASE ?? 'http://127.0.0.1:3000';
const browser = await chromium.launch({ ...(process.env.CHROME_PATH ? { executablePath: process.env.CHROME_PATH } : {}), args: ['--use-angle=metal', '--ignore-gpu-blocklist'] });
const SHOTS = [
  // The whole of each plate: SHAPES.wide and SHAPES.tall.
  { file: 'public/tahoe/shore.webp', type: 'image/webp', width: 1260, height: 600, out: [2520, 1200], quality: .84, bare: true },
  { file: 'public/tahoe/shore-tall.webp', type: 'image/webp', width: 738, height: 900, out: [1230, 1500], quality: .82, bare: true },
  { file: 'public/og/tahoe-shore.jpg', type: 'image/jpeg', width: 1320, height: 693, out: [1200, 630], quality: .9, bare: false },
];
for (const { file, type, width, height, out, quality, bare } of SHOTS) {
  const page = await browser.newPage({ viewport: { width, height }, deviceScaleFactor: 2 });
  await page.addInitScript(() => { window.requestAnimationFrame = () => 0; });
  await page.goto(base, { waitUntil: 'load' });
  await page.waitForSelector('.th-hero[data-lake=live]');
  await page.addStyleTag({ content: `*{transition:none!important} .th-header{display:none!important}
    ${bare ? '.th-intro{display:none!important}' : '.th-veil{padding-top:90px!important}.th-more{display:none!important}'}` });
  await page.evaluate(() => document.fonts.ready);
  await page.waitForTimeout(300);
  const shot = await page.screenshot();
  const data = await page.evaluate(async ([png, w, h, type, quality]) => {
    const image = new Image();
    image.src = 'data:image/png;base64,' + png;
    await image.decode();
    const canvas = Object.assign(document.createElement('canvas'), { width: w, height: h });
    const c = canvas.getContext('2d');
    c.imageSmoothingQuality = 'high';
    c.drawImage(image, 0, 0, w, h);
    return canvas.toDataURL(type, quality).split(',')[1];
  }, [shot.toString('base64'), ...out, type, quality]);
  writeFileSync(file, Buffer.from(data, 'base64'));
  await page.close();
}
await browser.close();
