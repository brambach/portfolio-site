// Scroll a page top to bottom and save a shot per screen. Usage: node shoot-page.mjs <url> <outPrefix> <w> <h> <dpr> [mobile]
import { createRequire } from 'module';
const require = createRequire('/opt/npm-tools/node_modules/');
const { chromium } = require('playwright');
const [url, out, w, h, dpr, mobile] = process.argv.slice(2);
const browser = await chromium.launch({ channel: 'chrome', args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const ctx = await browser.newContext({ viewport: { width: +w, height: +h }, deviceScaleFactor: +dpr, isMobile: !!mobile, hasTouch: !!mobile });
const page = await ctx.newPage();
page.on('pageerror', e => console.log('pageerror:', String(e).slice(0, 300)));
page.on('console', m => { if (m.type() === 'error') console.log('console:', m.text().slice(0, 200)); });
await page.goto(url, { waitUntil: 'networkidle' });
await page.waitForTimeout(2500);
const docH = await page.evaluate(() => document.documentElement.scrollHeight);
const over = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
let i = 0;
for (let y = 0; y < docH; y += Math.round(+h * 0.86)) {
  await page.evaluate(top => window.scrollTo({ top, behavior: 'instant' }), y);
  await page.waitForTimeout(1500);
  await page.screenshot({ path: `${out}-${String(i++).padStart(2, '0')}.jpg`, quality: 82 });
}
console.log('height', docH, 'shots', i, 'sideways overflow', over);
await browser.close();
