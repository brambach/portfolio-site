// Captures the real site, frame by frame, on a fake clock: one rAF per frame (16 ms of site time per 1/60 s of film).
import { createRequire } from 'module'; import fs from 'fs';
const req = createRequire(import.meta.url);
const { chromium } = (() => { try { return req('playwright'); } catch { return createRequire((process.env.NODE_GLOBAL || '/opt/node22/lib/node_modules') + '/')('playwright'); } })();
const arg = k => { const i = process.argv.indexOf('--' + k); return i < 0 ? null : process.argv[i + 1]; };
const aspect = arg('aspect') || '169', plate = +(arg('plate') || 1), dpr = +(arg('dpr') || 2);
const every = +(arg('every') || 1), out = arg('out');
const W = aspect === '169' ? 1920 : 1440, H = 1080, FPS = 60, MS = 16;
fs.mkdirSync(out, { recursive: true });
const ease = (x1, y1, x2, y2) => t => { // cubic-bezier
  if (t <= 0) return 0; if (t >= 1) return 1;
  let lo = 0, hi = 1, u = t;
  for (let i = 0; i < 40; i++) { u = (lo + hi) / 2; const x = 3*(1-u)*(1-u)*u*x1 + 3*(1-u)*u*u*x2 + u*u*u; if (x < t) lo = u; else hi = u; }
  return 3*(1-u)*(1-u)*u*y1 + 3*(1-u)*u*u*y2 + u*u*u;
};
const out_ = ease(0.22, 1, 0.36, 1), inout = t => t <= 0 ? 0 : t >= 1 ? 1 : t*t*t*(t*(t*6-15)+10);
const lerp = (a, b, p) => a + (b - a) * p;

const b = await chromium.launch({ executablePath: process.env.CHROME_PATH || undefined, args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--hide-scrollbars', '--force-color-profile=srgb'] });
const ctx = await b.newContext({ viewport: { width: W, height: H }, deviceScaleFactor: dpr, hasTouch: false,
  userAgent: 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36' });
const p = await ctx.newPage();
p.on('pageerror', e => console.log('pageerror', e.message));
await p.clock.install({ time: new Date('2026-12-03T18:00:00') });
await p.clock.pauseAt(new Date('2026-12-03T18:00:01'));
await p.addInitScript(() => {
  window.__film = true;
  Object.defineProperty(navigator, 'platform', { get: () => 'MacIntel' });
  // CSS and Web Animations run on the real clock; hold them and walk them on with the fake one.
  window.__step = ms => { for (const a of document.getAnimations()) { if (!a.__f) { a.__f = 1; a.pause(); a.currentTime = 0; } const d = a.effect?.getComputedTiming?.().endTime; if (d === Infinity || a.currentTime < d) a.currentTime = a.currentTime + ms; } };
});
const q = plate === 1 ? '?glow=0&hold&year=0.12' : '?glow=0&hold&year=0.81';
await p.goto((process.env.SITE || 'http://localhost:4173/') + q);
await p.waitForLoadState('networkidle');
await p.evaluate(() => document.fonts.ready);
const tick = async () => { await p.evaluate(ms => window.__step(ms), MS); await p.clock.runFor(MS); };
for (let i = 0; i < (plate === 1 ? 400 : 170); i++) await tick();   // the load-in wave, done
const R = await p.evaluate(() => { const r = e => { const b = document.querySelector(e).getBoundingClientRect(); return { x: b.x, y: b.y, w: b.width, h: b.height }; };
  const chips = [...document.querySelectorAll('.wd-chip')].map(c => { const b = c.getBoundingClientRect(); return { x: b.x + b.width / 2, y: b.y + b.height / 2 }; });
  return { track: r('.wd-track'), chips, plate: r('.av-sp-plate'), work: document.getElementById('work').getBoundingClientRect().top + scrollY, fine: matchMedia('(pointer: fine)').matches }; });
console.log(JSON.stringify(R));
const ty = R.track.y + R.track.h / 2, tx = f => R.track.x + f * R.track.w;
const star = R.chips[4], winter = R.chips[3];

// The film's timeline in video seconds. Plate 1: video 13.0-16.0 then 0.0-6.5. Plate 2: video 6.5-13.0 (pre-roll from 6.0).
const frames = plate === 1 ? [...Array(180).keys()].map(i => 780 + i).concat([...Array(390).keys()].map(i => i)) : [...Array(390 + 30).keys()].map(i => 360 + i);
const cursorAt = v => {
  if (plate === 1) {
    if (v >= 13 || v < 2.55) return null;
    const P0 = { x: tx(0.04), y: ty };
    if (v < 2.97) { const e = out_((v - 2.55) / 0.42); return { x: lerp(W + 40, P0.x, e), y: lerp(H * 0.78, P0.y, e) + Math.sin(e * Math.PI) * -18 }; }
    const segs = [[3.0, 3.92, 0.04, 0.31], [4.0, 4.92, 0.31, 0.56], [5.0, 5.8, 0.56, 0.84]];
    let f = 0.04;
    for (const [a, z, f0, f1] of segs) { if (v >= a) f = lerp(f0, f1, inout((v - a) / (z - a))); }
    const x = tx(f);
    if (v < 5.95) return { x, y: ty };
    const e = out_((v - 5.95) / 0.7);
    return { x: lerp(x, x - 46, e), y: lerp(ty, ty - 64, e) };
  }
  const A = { x: star.x - 170, y: star.y - 120 };
  if (v < 6.4) { const e = inout((v - 6.0) / 0.4); return { x: lerp(winter.x, A.x - 40, e), y: lerp(winter.y, A.y - 30, e) }; }
  if (v < 7.25) { const e = out_((v - 6.4) / 0.55); return { x: lerp(A.x - 40, star.x, e), y: lerp(A.y - 30, star.y, e) }; }
  const Rz = { x: W * 0.62, y: H * 0.6 }, e = inout((v - 7.25) / 1.6);
  if (v < 12.1) return { x: lerp(star.x, Rz.x, e), y: lerp(star.y, Rz.y, e) };
  // Once the work has scrolled in, the hand moves onto it, and its rules warm under the pointer.
  const T = { x: R.plate.x + R.plate.w * 0.7, y: R.plate.y - (R.work + 40) + R.plate.h * 0.42 }, g = out_((v - 12.1) / 0.75);
  return { x: lerp(Rz.x, T.x, g), y: lerp(Rz.y, T.y, g) + Math.sin(g * Math.PI) * -14 };
};
const downs = plate === 1 ? [3.0] : [6.0, 7.0], ups = plate === 1 ? [5.95] : [6.07, 7.08];
const scrollAt = v => { if (plate !== 2) return 0; const y1 = 320, y2 = R.work + 40;
  if (v < 10.45) return 0; if (v < 11.35) return lerp(0, y1, out_((v - 10.45) / 0.8)); return lerp(y1, y2, out_((v - 11.35) / 1.15)); };

const log = []; let down = false, lastScroll = -1;
const near = (v, list) => list.some(t => Math.abs(v - t) < 0.5 / FPS);
for (let n = 0; n < frames.length; n++) {
  const f = frames[n], v = f / FPS;
  const c = cursorAt(v);
  if (c && c.x >= 0 && c.x < W && c.y >= 0 && c.y < H) await p.mouse.move(c.x, c.y);
  const ev = [];
  if (near(v, downs) && c) { await p.mouse.down(); down = true; ev.push('down'); }
  if (near(v, ups) && c) { await p.mouse.up(); down = false; ev.push('up'); }
  const sy = Math.round(scrollAt(v) * 4) / 4;
  if (sy !== lastScroll) { await p.evaluate(y => scrollTo(0, y), sy); lastScroll = sy; }
  await tick();
  const capture = plate === 1 || f >= 390;
  const rec = { f, cursor: c, down, ev, scroll: sy, file: null };
  if (capture && (n % every === 0)) {
    const file = `${out}/f${String(f).padStart(4, '0')}.png`;
    await p.screenshot({ path: file });
    rec.file = file;
  }
  if (capture) log.push(rec);
  if (n % 30 === 0) console.log('frame', n, '/', frames.length, new Date().toISOString());
}
fs.writeFileSync(`${out}/log.json`, JSON.stringify({ W, H, dpr, aspect, plate, R, frames: log }));
await b.close();
