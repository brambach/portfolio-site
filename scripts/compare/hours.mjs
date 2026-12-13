// Screenshot the redesign's first screen at a list of solar hours.
// Usage: node hours.mjs <baseUrl> <outPrefix> <width> <height> <dpr> <hours,comma> [mobile]
import { createRequire } from 'module';
const require = createRequire('/opt/npm-tools/node_modules/');
const { chromium } = require('playwright');
const [base, out, w, h, dpr, hours, mobile] = process.argv.slice(2);
const browser = await chromium.launch({ channel: 'chrome', args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const ctx = await browser.newContext({ viewport: { width: +w, height: +h }, deviceScaleFactor: +dpr, isMobile: !!mobile, hasTouch: !!mobile });
const page = await ctx.newPage();
page.on('console', m => { if (m.type() === 'error' || m.type() === 'warning') console.log('console:', m.text().slice(0, 300)); });
page.on('pageerror', e => console.log('pageerror:', String(e).slice(0, 300)));
for (const t of hours.split(',')) {
  await page.goto(`${base}?t=${t}`, { waitUntil: 'networkidle' });
  await page.waitForTimeout(3200);
  await page.screenshot({ path: `${out}-${t}.jpg`, quality: 88 });
}
await browser.close();
