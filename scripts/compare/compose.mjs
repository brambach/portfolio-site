// Lay the matched captures out as comparison images, once with blind A/B labels and once labeled Before/After.
// Usage: node compose.mjs <srcDir> <outDir> <answer-key.json>
import { createRequire } from 'module';
import fs from 'fs';
const require = createRequire('/opt/npm-tools/node_modules/');
const { chromium } = require('playwright');
const [src, out, keyFile] = process.argv.slice(2);
const key = JSON.parse(fs.readFileSync(keyFile, 'utf8'));
const font = '/home/claude/redesign/node_modules/@fontsource-variable/hanken-grotesk/files/hanken-grotesk-latin-wght-normal.woff2';
const serif = '/home/claude/redesign/node_modules/@fontsource-variable/newsreader/files/newsreader-latin-opsz-italic.woff2';
const css = `
@font-face{font-family:H;src:url(file://${font});font-weight:100 900}
@font-face{font-family:N;src:url(file://${serif});font-style:italic;font-weight:200 800}
*{box-sizing:border-box;margin:0}
body{background:#0d1520;color:#efe8d6;font-family:H;-webkit-font-smoothing:antialiased}
.sheet{display:flex;flex-direction:column;justify-content:center;gap:var(--gap,56px);padding:var(--pad,96px);width:var(--w);height:var(--h)}
.row{display:flex;gap:var(--gap,56px);justify-content:center;align-items:flex-start}
figure{display:flex;flex-direction:column;gap:22px;min-width:0}
figcaption{display:flex;align-items:baseline;gap:18px;font-size:34px;font-weight:600;letter-spacing:.01em;line-height:1}
figcaption small{font-size:26px;font-weight:400;opacity:.58;letter-spacing:0}
img{display:block;width:100%;height:auto;border-radius:16px;box-shadow:0 0 0 1px #ffffff1c,0 40px 90px -40px #000c}
.q{font:italic 400 92px/1 N;letter-spacing:-.02em;text-align:center}
`;
const sets = { blind: { [key.A]: 'A', [key.B]: 'B' }, labeled: { before: 'Before', after: 'After' } };
const order = mode => mode === 'blind' ? [key.A, key.B] : ['before', 'after'];
const fig = (mode, who, file, note = '', style = '') => `<figure style="${style}"><figcaption>${sets[mode][who]}${note ? `<small>${note}</small>` : ''}</figcaption><img src="file://${src}/${who}-${file}.png"></figure>`;
const pages = {
  'desktop-opening': (m) => [2160, 2700, `<div class="sheet">${order(m).map(w => fig(m, w, 'desktop-sunset')).join('')}</div>`],
  'mobile-opening': (m) => [2160, 2700, `<div class="sheet" style="--pad:120px"><div class="row" style="--gap:140px">${order(m).map(w => fig(m, w, 'phone-sunset', '', 'width:880px')).join('')}</div></div>`],
  'day-and-night': (m) => [2700, 2160, `<div class="sheet" style="--pad:84px;--gap:44px">${['day', 'night'].map(s => `<div class="row" style="--gap:44px">${order(m).map(w => fig(m, w, 'desktop-' + s, s === 'day' ? 'day' : 'night', 'flex:1')).join('')}</div>`).join('')}</div>`],
  'projects': (m) => [2160, 2700, `<div class="sheet">${order(m).map(w => fig(m, w, 'desktop-work', 'selected work')).join('')}</div>`],
  'cover': (m) => [2400, 1350, `<div class="sheet" style="--pad:70px;--gap:34px"><div class="row" style="--gap:40px;align-items:center">${order(m).map(w => fig(m, w, 'desktop-sunset', '', 'flex:1')).join('')}</div>${m === 'blind' ? '<p class="q">A or B?</p>' : '<p class="q">Before and after</p>'}</div>`],
};
const browser = await chromium.launch({ channel: 'chrome' });
for (const mode of ['blind', 'labeled']) {
  fs.mkdirSync(`${out}/${mode}`, { recursive: true });
  for (const [name, make] of Object.entries(pages)) {
    const [w, h, body] = make(mode);
    const page = await (await browser.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: 1 })).newPage();
    const file = `/tmp/compose-${mode}-${name}.html`;
    fs.writeFileSync(file, `<!doctype html><meta charset="utf-8"><style>${css}</style><body style="--w:${w}px;--h:${h}px">${body}`);
    await page.goto('file://' + file); await page.waitForTimeout(700);
    await page.screenshot({ path: `${out}/${mode}/${name}.png` });
    await page.context().close();
  }
}
await browser.close();
console.log('composed');
