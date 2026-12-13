// Matched captures of both sites for the comparison images: same viewport, same pixel density, same browser.
// Usage: node compare-shots.mjs <originalUrl> <redesignUrl> <outDir>
import { createRequire } from 'module';
const require = createRequire('/opt/npm-tools/node_modules/');
const { chromium } = require('playwright');
const [orig, redo, out] = process.argv.slice(2);
const browser = await chromium.launch({ channel: 'chrome', args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
async function open(url, w, h, mobile) {
  const ctx = await browser.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: 2, isMobile: mobile, hasTouch: mobile });
  const page = await ctx.newPage();
  await page.goto(url, { waitUntil: 'networkidle' });
  await page.waitForTimeout(3200);
  return { ctx, page };
}
const toWork = async (page, sel, lift) => {
  await page.evaluate(([s, l]) => { const el = document.querySelector(s); window.scrollTo({ top: el.getBoundingClientRect().top + scrollY - l, behavior: 'instant' }); }, [sel, lift]);
  await page.waitForTimeout(2600);
};
// The original: sunset is how it opens; a click on the sun gives moonlight, another gives daylight.
for (const [name, w, h, mobile] of [['desktop', 1440, 900, false], ['phone', 390, 844, true]]) {
  const { ctx, page } = await open(orig, w, h, mobile);
  await page.screenshot({ path: `${out}/before-${name}-sunset.png` });
  await page.click('.th-sun', { force: true }); await page.waitForTimeout(1800);
  await page.screenshot({ path: `${out}/before-${name}-night.png` });
  await page.click('.th-sun', { force: true }); await page.waitForTimeout(1800);
  await page.screenshot({ path: `${out}/before-${name}-day.png` });
  await page.click('.th-sun', { force: true }); await page.waitForTimeout(1200);
  await toWork(page, '.th-editions', mobile ? 90 : 150);
  await page.screenshot({ path: `${out}/before-${name}-work.png` });
  await ctx.close();
}
for (const [name, w, h, mobile] of [['desktop', 1440, 900, false], ['phone', 390, 844, true]]) {
  for (const [state, t] of [['sunset', 17.62], ['night', 21.6], ['day', 11]]) {
    const { ctx, page } = await open(`${redo}?t=${t}`, w, h, mobile);
    await page.screenshot({ path: `${out}/after-${name}-${state}.png` });
    if (state === 'sunset') { await toWork(page, '.pl-piece', mobile ? 90 : 150); await page.screenshot({ path: `${out}/after-${name}-work.png` }); }
    await ctx.close();
  }
}
await browser.close();
console.log('done');
