// The still print shown when the live one can't be drawn: the lake at golden hour, no words on it.
import { createRequire } from 'module';
const require = createRequire('/opt/npm-tools/node_modules/');
const { chromium } = require('playwright');
const [url, out, w, h] = process.argv.slice(2);
const browser = await chromium.launch({ channel: 'chrome', args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const page = await (await browser.newContext({ viewport: { width: +w, height: +h }, deviceScaleFactor: 1, reducedMotion: 'reduce' })).newPage();
await page.goto(url, { waitUntil: 'networkidle' });
await page.waitForTimeout(2500);
await page.addStyleTag({ content: '.th-header,.pl-intro,.pl-foot,.pl-sun,.pl-drive{visibility:hidden!important}' });
await page.waitForTimeout(300);
await page.screenshot({ path: out });
await browser.close();
