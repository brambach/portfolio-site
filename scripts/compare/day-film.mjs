// A short film of the redesign's first screen: the afternoon runs into sunset, blue hour, night and the next
// sunrise. Each frame sets the lake's clock and takes a still, so the motion is exact whatever the machine's speed.
// Usage: node day-film.mjs <url> <framesDir> <width> <height>
import { createRequire } from 'module';
const require = createRequire('/opt/npm-tools/node_modules/');
const { chromium } = require('playwright');
const [url, dir, w, h] = process.argv.slice(2);
const FPS = 30;
const ease = t => t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
// [seconds, from hour, to hour]
const shots = [[1.2, 15.6, 15.6], [3.6, 15.6, 17.75], [.8, 17.75, 17.75], [2.6, 17.75, 19.25], [.5, 19.25, 19.25], [2.8, 19.25, 23.2], [1.2, 23.2, 23.2], [3.2, 23.2, 30.4], [1.4, 30.4, 30.4]];
const browser = await chromium.launch({ channel: 'chrome', args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const page = await (await browser.newContext({ viewport: { width: +w, height: +h }, deviceScaleFactor: 1, reducedMotion: 'reduce' })).newPage();
await page.goto(`${url}?t=${shots[0][1]}`, { waitUntil: 'networkidle' });
await page.waitForTimeout(2500);
await page.addStyleTag({ content: '.pl-now{visibility:hidden!important}' });
let n = 0;
for (const [secs, a, b] of shots) {
  const frames = Math.round(secs * FPS);
  for (let i = 0; i < frames; i++) {
    const hs = a + (b - a) * ease(frames > 1 ? i / (frames - 1) : 1);
    await page.evaluate(v => new Promise(done => { window.lakeClock.set(v); requestAnimationFrame(() => requestAnimationFrame(done)); }), hs);
    await page.screenshot({ path: `${dir}/f${String(n++).padStart(4, '0')}.jpg`, quality: 93 });
  }
}
await browser.close();
console.log('frames', n);
