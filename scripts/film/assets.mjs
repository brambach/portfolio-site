import { createRequire } from 'module';
const req = createRequire(import.meta.url);
const { chromium } = (() => { try { return req('playwright'); } catch { return createRequire((process.env.NODE_GLOBAL || '/opt/node22/lib/node_modules') + '/')('playwright'); } })();
import fs from 'fs';
const FONT = 'data:font/woff2;base64,' + fs.readFileSync(new URL('../../node_modules/', import.meta.url).pathname + '@fontsource-variable/inter/files/inter-latin-wght-normal.woff2').toString('base64');
const b = await chromium.launch({ executablePath: process.env.CHROME_PATH || undefined });
// The pointer: the classic Mac arrow, black with a white keyline and a soft shadow. 8 px per css px; tip at (24, 24).
{
  const p = await (await b.newContext({ viewport: { width: 160, height: 224 }, deviceScaleFactor: 1 })).newPage();
  await p.setContent(`<html><body style="margin:0;background:transparent"><svg width="160" height="224" viewBox="-3 -3 20 28" xmlns="http://www.w3.org/2000/svg">
  <defs><filter id="s" x="-50%" y="-50%" width="200%" height="200%"><feDropShadow dx="0" dy="0.9" stdDeviation="0.9" flood-color="#000" flood-opacity="0.42"/></filter></defs>
  <path filter="url(#s)" d="M0 0 L0 17.2 L4.1 13.5 L6.8 19.9 L9.7 18.7 L7.05 12.45 L12.3 12.3 Z" fill="#0b0b0c" stroke="#fff" stroke-width="1.35" stroke-linejoin="round"/>
  </svg></body></html>`);
  await p.screenshot({ path: new URL('cursor.png', import.meta.url).pathname, omitBackground: true });
}
for (const [name, W] of [['169', 1920], ['43', 1440]]) {
  const p = await (await b.newContext({ viewport: { width: W, height: 52 }, deviceScaleFactor: 2 })).newPage();
  const url = Math.round(W * 0.3);
  await p.setContent(`<html><head><style>
  @font-face { font-family: I; src: url(${FONT}) format('woff2'); font-weight: 100 900; }
  html,body{margin:0;background:transparent}
  .bar{position:relative;height:52px;width:${W}px;background:linear-gradient(#26252b,#1f1e23);box-shadow:inset 0 -1px 0 #0c0b0f, inset 0 1px 0 rgba(255,255,255,.06);font-family:I}
  .tl{position:absolute;left:22px;top:20px;display:flex;gap:8px}.tl i{width:12px;height:12px;border-radius:50%;display:block;box-shadow:inset 0 0 0 .5px rgba(0,0,0,.25)}
  .nav{position:absolute;left:112px;top:17px;display:flex;gap:18px;color:#6d6b74}
  .url{position:absolute;left:50%;top:10px;transform:translateX(-50%);width:${url}px;height:32px;border-radius:9px;background:#141317;box-shadow:inset 0 0 0 1px rgba(255,255,255,.05);display:flex;align-items:center;justify-content:center;gap:7px;color:#e9e7ef;font-size:14px;font-weight:450;letter-spacing:-0.005em}
  .url svg{opacity:.62}
  </style></head><body><div class="bar">
   <div class="tl"><i style="background:#ff5f57"></i><i style="background:#febc2e"></i><i style="background:#28c840"></i></div>
   <div class="nav"><svg width="10" height="18" viewBox="0 0 10 18"><path d="M8 2 L2 9 L8 16" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/></svg><svg width="10" height="18" viewBox="0 0 10 18" style="opacity:.5"><path d="M2 2 L8 9 L2 16" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/></svg></div>
   <div class="url"><svg width="10" height="13" viewBox="0 0 10 13"><rect x="0.5" y="5.5" width="9" height="7" rx="1.6" fill="#e9e7ef"/><path d="M2.6 5.6 V3.9 a2.4 2.4 0 0 1 4.8 0 V5.6" fill="none" stroke="#e9e7ef" stroke-width="1.3"/></svg>brycerambach.com</div>
  </div></body></html>`);
  await p.evaluate(() => document.fonts.ready);
  await p.waitForTimeout(300);
  await p.screenshot({ path: new URL(`toolbar-${name}.png`, import.meta.url).pathname, omitBackground: true });
}
await b.close();
