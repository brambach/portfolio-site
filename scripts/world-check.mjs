/* Proof for the living world's home page, measured on the pixels the browser draws, not on the code.

     node scripts/world-check.mjs <url> [out.json]      e.g. against `npx vite preview` on :4173
     ONLY=seams,motion node scripts/world-check.mjs ...   just those parts (seams, contrast, motion, cost)

   1. Seams. The page is walked top to bottom with every word, picture and control made invisible, so only the ground
      is left, and each screen is read row by row. For every row it compares the band of pixels just above with the
      band just below (13px each, 14px apart), column by column, and takes the median across the width: a hard edge
      across the page shows up as a step there. Lines drawn on purpose (any border wider than 40% of the screen, and
      the field's dotted rules, which stand in for borders) are left out, since a line is a step on each side.
      Both the brightness step and the texture step (how much the dots vary) are reported, in 8 bit levels, and the
      dots' spacing just above and below each boundary (a change of spacing is a seam however dark the ground is).
   2. Contrast. In each season (and the holiday night), held still, every line of text on screen is measured against
      the ground actually drawn behind it: the brightest tenth of the pixels under its box, with the text hidden.
      WCAG ratios, 4.5 for text and 3 for large text.
   3. Life: the share of the screen that moves in a second with no one touching the page, in the hero, halfway down
      and behind the footer.
   4. The field's own cost per frame on the main thread, with the CPU slowed four times, while the page scrolls. (The
      GPU's time needs a real GPU: open the page with ?perf on a computer and read the corner.)

   Runs in Playwright's Chromium with SwiftShader for WebGL. */
import fs from 'node:fs';
import zlib from 'node:zlib';
import { chromium, devices } from 'playwright';

const URL0 = process.argv[2] ?? 'http://127.0.0.1:4173/';
const OUT = process.argv[3];
const SIZES = { computer: { viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1 }, phone: { ...devices['iPhone 13'], deviceScaleFactor: 1 } };
const SEASONS = { spring: 'year=0.1&glow=0', summer: 'year=0.35&glow=0', autumn: 'year=0.6&glow=0', winter: 'year=0.85&glow=0', holiday: 'year=0.82&glow=1' };
const url = q => URL0 + (URL0.includes('?') ? '&' : '?') + q;

/** A new page that gives up after 45 s on any one step, so a stuck page fails its part instead of the whole run. */
async function open(ctx) { const p = await ctx.newPage(); p.setDefaultTimeout(45000); return p; }

const browser = await chromium.launch({
  ...(process.env.CHROME_PATH ? { executablePath: process.env.CHROME_PATH } : {}),
  args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'],
});

/** Only the ground: every word, picture, drawing and control made invisible, but kept in its place. */
const GROUND = `* { color: transparent !important; text-shadow: none !important; caret-color: transparent !important; }
  img, svg, picture, video, canvas:not(.wd-field canvas):not(.lk canvas), .av-bar, .av-sp-plate *, button, .av-link, .av-bullet, .wd-dial, .av-logo, .wd-dp { visibility: hidden !important; }`;
const TEXT_ONLY = `* { color: transparent !important; text-shadow: none !important; caret-color: transparent !important; } svg { visibility: hidden !important; }`;

/** Reads a screenshot's pixels (8 bit RGB or RGBA PNG, as Chromium writes them). */
function pixels(png) {
  let p = 8, w = 0, h = 0, type = 0;
  const idat = [];
  while (p < png.length) {
    const len = png.readUInt32BE(p), tag = png.toString('ascii', p + 4, p + 8), data = png.subarray(p + 8, p + 8 + len);
    if (tag === 'IHDR') { w = data.readUInt32BE(0); h = data.readUInt32BE(4); type = data[9]; if (data[8] !== 8 || data[12]) throw new Error('unexpected PNG'); }
    else if (tag === 'IDAT') idat.push(data);
    else if (tag === 'IEND') break;
    p += 12 + len;
  }
  const bpp = type === 6 ? 4 : type === 2 ? 3 : 0;
  if (!bpp) throw new Error(`PNG colour type ${type}`);
  const raw = zlib.inflateSync(Buffer.concat(idat)), stride = w * bpp, d = Buffer.alloc(h * stride);
  for (let y = 0; y < h; y++) {
    const f = raw[y * (stride + 1)], src = y * (stride + 1) + 1, row = y * stride;
    for (let x = 0; x < stride; x++) {
      const a = x >= bpp ? d[row + x - bpp] : 0, b = y ? d[row - stride + x] : 0, c = x >= bpp && y ? d[row - stride + x - bpp] : 0;
      let v = raw[src + x];
      if (f === 1) v += a; else if (f === 2) v += b; else if (f === 3) v += (a + b) >> 1;
      else if (f === 4) { const q = a + b - c, pa = Math.abs(q - a), pb = Math.abs(q - b), pc = Math.abs(q - c); v += pa <= pb && pa <= pc ? a : pb <= pc ? b : c; }
      d[row + x] = v & 255;
    }
  }
  // Relative luminance per pixel (0 to 1), and plain 8 bit brightness for the seams.
  const lin = new Float32Array(256);
  for (let i = 0; i < 256; i++) { const v = i / 255; lin[i] = v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }
  const L = new Float32Array(w * h), Y = new Float32Array(w * h);
  for (let i = 0; i < w * h; i++) {
    const r = d[i * bpp], g = d[i * bpp + 1], b = d[i * bpp + 2];
    L[i] = 0.2126 * lin[r] + 0.7152 * lin[g] + 0.0722 * lin[b];
    Y[i] = 0.299 * r + 0.587 * g + 0.114 * b;
  }
  return { w, h, L, Y };
}

const median = a => { const s = [...a].sort((x, y) => x - y); return s[Math.floor(s.length / 2)]; };

/** The step at each row of one screen: median over columns of (band below minus band above). */
function steps({ w, h, Y }, k = 13, g = 7, skipTop = 0) {
  const P = new Float64Array((h + 1) * w), Q = new Float64Array((h + 1) * w);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const v = Y[y * w + x];
    P[(y + 1) * w + x] = P[y * w + x] + v;
    Q[(y + 1) * w + x] = Q[y * w + x] + v * v;
  }
  const band = (x, y0, y1) => {
    const n = y1 - y0, s = P[y1 * w + x] - P[y0 * w + x], q = Q[y1 * w + x] - Q[y0 * w + x];
    const m = s / n;
    return [m, Math.sqrt(Math.max(0, q / n - m * m))];
  };
  const out = [];
  const cols = [];
  for (let x = 0; x < w; x += 2) cols.push(x);
  for (let y = skipTop + k + g; y < h - k - g; y++) {
    const dm = [], dt = [];
    for (const x of cols) {
      const [ma, sa] = band(x, y - g - k, y - g), [mb, sb] = band(x, y + g, y + g + k);
      dm.push(mb - ma); dt.push(sb - sa);
    }
    out.push({ y, step: Math.abs(median(dm)), tex: Math.abs(median(dt)) });
  }
  return out;
}

/** The spacing of the dots (px, to a twentieth) in rows y0 to y1 of a screen, from the rows' spectrum: the longest
 *  period with a clear peak of its own (a grid of 13 px also has a peak at 6.5, its second harmonic; one of 6.5 has
 *  none at 13). Fractional, since the field's pitch is the screen's width over a whole number of dots. */
function pitch({ w, Y }, y0, y1) {
  const periods = [];
  for (let p = 4; p <= 20; p += 0.05) periods.push(p);
  const power = new Float64Array(periods.length), cs = periods.map(p => [Math.cos(2 * Math.PI / p), Math.sin(2 * Math.PI / p)]);
  let rows = 0;
  for (let y = y0; y < y1; y++) {
    const row = Y.subarray(y * w, y * w + w), m = row.reduce((s, v) => s + v, 0) / w;
    let v0 = 0;
    for (let x = 0; x < w; x++) v0 += (row[x] - m) ** 2;
    if (v0 < w * 4) continue; // A row with no dots in it (flat) says nothing.
    rows++;
    for (let k = 0; k < periods.length; k++) {
      // The row's component at this period, by rotating a phasor along it.
      const [c1, s1] = cs[k];
      let re = 0, im = 0, c = 1, sn = 0;
      for (let x = 0; x < w; x++) { const v = row[x] - m; re += v * c; im += v * sn; const t = c * c1 - sn * s1; sn = sn * c1 + c * s1; c = t; }
      power[k] += (re * re + im * im) / v0;
    }
  }
  if (!rows) return null;
  const top = Math.max(...power);
  const sorted = [...power].sort((a, b) => a - b), floor = sorted[Math.floor(sorted.length / 2)];
  if (top < floor * 8) return null;
  for (let k = periods.length - 2; k > 0; k--) {
    if (power[k] >= 0.25 * top && power[k] >= power[k - 1] && power[k] >= power[k + 1]) return +periods[k].toFixed(2);
  }
  return null;
}

async function seams(kind) {
  const ctx = await browser.newContext({ ...SIZES[kind], reducedMotion: 'reduce' });
  const page = await open(ctx);
  await page.goto(url(`${SEASONS.summer}&hold`), { waitUntil: 'networkidle' });
  await page.waitForTimeout(2500);
  const H = await page.evaluate(() => document.documentElement.scrollHeight), vh = await page.evaluate(() => innerHeight);
  for (let y = 0; y < H; y += vh * 0.7) { await page.evaluate(t => scrollTo(0, t), y); await page.waitForTimeout(150); }
  const marks = await page.evaluate(() => {
    const at = s => { const e = document.querySelector(s); return e ? e.getBoundingClientRect().top + scrollY : null; };
    const hero = document.querySelector('.wd-hero');
    // Lines drawn on purpose (borders and the field's dotted rules) are steps too, but not seams: they're left out.
    const rules = [];
    for (const el of document.querySelectorAll('body *')) {
      const r = el.getBoundingClientRect(), cs = getComputedStyle(el);
      if (r.width < innerWidth * 0.4 || cs.display === 'none') continue;
      if (parseFloat(cs.borderTopWidth) > 0) rules.push(r.top + scrollY);
      if (parseFloat(cs.borderBottomWidth) > 0) rules.push(r.bottom + scrollY);
    }
    return { heroEnd: hero ? hero.getBoundingClientRect().bottom + scrollY : null, footTop: at('#contact'), rules };
  });
  await page.addStyleTag({ content: GROUND });
  const rows = new Map();
  for (let y = 0; ; y += Math.round(vh * 0.4)) {
    const top = Math.min(y, H - vh);
    await page.evaluate(t => scrollTo(0, t), top);
    await page.waitForTimeout(500);
    const px = pixels(await page.screenshot());
    for (const r of steps(px, 13, 7, 70)) {
      const d = Math.round(top + r.y), was = rows.get(d);
      if (marks.rules.some(l => Math.abs(l - d) < 24)) continue;
      if (!was || r.step > was.step) rows.set(d, { ...r, y: d });
    }
    if (top >= H - vh) break;
  }
  // The dots' spacing just above and just below each boundary: a different spacing is a seam however dark it is.
  const spacing = {};
  for (const [k, at] of [['heroEnd', marks.heroEnd], ['footTop', marks.footTop]]) {
    if (at == null) continue;
    const top = Math.max(0, Math.min(H - vh, Math.round(at - vh / 2)));
    await page.evaluate(t => scrollTo(0, t), top);
    await page.waitForTimeout(500);
    const px = pixels(await page.screenshot()), m = Math.round(at - top);
    spacing[k] = { above: pitch(px, Math.max(0, m - 140), m - 30), below: pitch(px, m + 30, Math.min(px.h, m + 140)) };
  }
  await ctx.close();
  const all = [...rows.values()];
  const near = (at, span = 160) => at == null ? null : all.filter(r => Math.abs(r.y - at) < span).reduce((m, r) => ({ step: Math.max(m.step, r.step), tex: Math.max(m.tex, r.tex) }), { step: 0, tex: 0 });
  const worst = [...all].sort((a, b) => b.step - a.step).slice(0, 5).map(r => ({ y: r.y, step: +r.step.toFixed(1), tex: +r.tex.toFixed(1) }));
  const r1 = v => +v.toFixed(1);
  const he = near(marks.heroEnd), fe = near(marks.footTop);
  return {
    page: H, heroEnd: marks.heroEnd, footTop: marks.footTop, rulesLeftOut: marks.rules.length,
    atHeroEnd: he && { step: r1(he.step), tex: r1(he.tex), spacing: spacing.heroEnd }, atFooter: fe && { step: r1(fe.step), tex: r1(fe.tex), spacing: spacing.footTop },
    typical: { step: r1(median(all.map(r => r.step))), tex: r1(median(all.map(r => r.tex))) }, worst,
  };
}

async function contrast(kind, season) {
  const ctx = await browser.newContext({ ...SIZES[kind], reducedMotion: 'reduce' });
  const page = await open(ctx);
  await page.goto(url(`${SEASONS[season]}&hold`), { waitUntil: 'networkidle' });
  await page.waitForTimeout(2500);
  const H = await page.evaluate(() => document.documentElement.scrollHeight), vh = await page.evaluate(() => innerHeight);
  for (let y = 0; y < H; y += vh * 0.7) { await page.evaluate(t => scrollTo(0, t), y); await page.waitForTimeout(150); }
  const results = [];
  for (let y = 0; ; y += Math.round(vh * 0.85)) {
    const top = Math.min(y, H - vh);
    await page.evaluate(t => scrollTo(0, t), top);
    await page.waitForTimeout(450);
    // Every element with words of its own that's on screen, with its colour and size.
    const items = await page.evaluate(() => {
      const out = [];
      const vh = innerHeight, vw = innerWidth;
      // Any CSS colour (rgb, color(srgb), oklab, color-mix...) as the sRGB the browser paints, by painting it.
      const cv = document.createElement('canvas'); cv.width = cv.height = 1;
      const g = cv.getContext('2d', { willReadFrequently: true });
      const paint = css => { g.clearRect(0, 0, 1, 1); g.fillStyle = css; g.fillRect(0, 0, 1, 1); const d = g.getImageData(0, 0, 1, 1).data; return [d[0], d[1], d[2], d[3] / 255]; };
      const hidden = n => { for (; n; n = n.parentElement) { const c = getComputedStyle(n); if (c.clip.startsWith('rect(0') || c.clipPath.includes('inset(50%') || (n.offsetWidth <= 1 && c.overflow !== 'visible')) return true; } return false; };
      for (const el of document.querySelectorAll('body *')) {
        if (!(el instanceof HTMLElement) && !(el instanceof SVGElement)) continue;
        const own = [...el.childNodes].some(n => n.nodeType === 3 && n.textContent.trim());
        if (!own) continue;
        const cs = getComputedStyle(el);
        if (cs.visibility === 'hidden' || cs.display === 'none') continue;
        let op = 1;
        for (let n = el; n; n = n.parentElement) op *= parseFloat(getComputedStyle(n).opacity);
        // Hidden from screen readers is still seen: only skip what's hidden because it's said another way (the
        // number boards' big digits are, the hero's name and the corner readout are not).
        if (op < 0.5 || el.closest('[aria-hidden="true"]:not(.av-word)') && !el.closest('.wd-name, .wd-hud')) continue;
        if (el.closest('.av-vh, .sr-only, .cb-vh') || hidden(el)) continue;
        // The text's own box, not the element's.
        const range = document.createRange();
        range.selectNodeContents(el);
        const r = range.getBoundingClientRect();
        if (r.width < 4 || r.height < 4 || r.bottom < 70 || r.top > vh - 2 || r.right < 0 || r.left > vw) continue;
        const m = paint(cs.color);
        out.push({
          name: (el.id ? `#${el.id}` : el.className && typeof el.className === 'string' ? `.${el.className.split(' ')[0]}` : el.tagName.toLowerCase()) + ` "${el.textContent.trim().slice(0, 28)}"`,
          x: Math.max(0, r.left), y: Math.max(70, r.top), w: Math.min(vw, r.right) - Math.max(0, r.left), h: Math.min(vh, r.bottom) - Math.max(70, r.top),
          rgb: m.slice(0, 3), a: m[3] * op, size: parseFloat(cs.fontSize), weight: parseFloat(cs.fontWeight),
        });
      }
      return out;
    });
    const style = await page.addStyleTag({ content: TEXT_ONLY });
    await page.waitForTimeout(80);
    const bg = pixels(await page.screenshot());
    await style.evaluate(s => s.remove());
    const lin = v => { v /= 255; return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; };
    for (const it of items) {
      const Ls = [];
      for (let yy = Math.floor(it.y); yy < Math.min(bg.h, it.y + it.h); yy++) for (let xx = Math.floor(it.x); xx < Math.min(bg.w, it.x + it.w); xx++) Ls.push(bg.L[yy * bg.w + xx]);
      if (!Ls.length) continue;
      Ls.sort((a, b) => a - b);
      const hi = Ls[Math.floor(Ls.length * 0.9)], mean = Ls.reduce((s, v) => s + v, 0) / Ls.length;
      const tl = 0.2126 * lin(it.rgb[0]) + 0.7152 * lin(it.rgb[1]) + 0.0722 * lin(it.rgb[2]);
      const text = tl * it.a + mean * (1 - it.a);
      const ratio = (Math.max(text, hi) + 0.05) / (Math.min(text, hi) + 0.05);
      const large = it.size >= 24 || (it.size >= 18.66 && it.weight >= 700);
      results.push({ name: it.name, at: Math.round(top + it.y), ratio: +ratio.toFixed(2), need: large ? 3 : 4.5 });
    }
    if (top >= H - vh) break;
  }
  await ctx.close();
  const fails = results.filter(r => r.ratio < r.need);
  // Each line once, at its worst.
  const byName = new Map();
  for (const r of results) if (!byName.has(r.name) || r.ratio < byName.get(r.name).ratio) byName.set(r.name, r);
  const lines = [...byName.values()];
  return {
    lines: lines.length, failing: [...new Map(fails.map(f => [f.name, f])).values()].length,
    worst: lines.sort((a, b) => a.ratio / a.need - b.ratio / b.need).slice(0, 6),
  };
}

/** Whether the ground is alive: the share of the screen whose brightness moves in a second, with no one touching it,
 *  in the hero, halfway down the page and behind the footer. */
async function motion(kind) {
  const ctx = await browser.newContext({ ...SIZES[kind] });
  const page = await open(ctx);
  await page.goto(url(SEASONS.summer), { waitUntil: 'networkidle' });
  await page.waitForTimeout(3500);
  const H = await page.evaluate(() => document.documentElement.scrollHeight), vh = await page.evaluate(() => innerHeight);
  await page.addStyleTag({ content: GROUND });
  const out = {};
  for (const [k, at] of [['hero', 0], ['middle', Math.round(H / 2 - vh / 2)], ['footer', H - vh]]) {
    await page.evaluate(t => scrollTo(0, t), at);
    await page.waitForTimeout(1200);
    const a = pixels(await page.screenshot());
    await page.waitForTimeout(1000);
    const b = pixels(await page.screenshot());
    let moved = 0;
    for (let i = 0; i < a.Y.length; i++) if (Math.abs(a.Y[i] - b.Y[i]) > 4) moved++;
    out[k] = +(100 * moved / a.Y.length).toFixed(2);
  }
  await ctx.close();
  return out;
}

async function cost() {
  const ctx = await browser.newContext({ ...SIZES.computer });
  const page = await open(ctx);
  const cdp = await ctx.newCDPSession(page);
  await page.goto(url(`${SEASONS.autumn}&perf`), { waitUntil: 'networkidle' });
  await page.waitForTimeout(3000);
  const ok = await page.evaluate(() => !!window.__field);
  await cdp.send('Emulation.setCPUThrottlingRate', { rate: 4 });
  // Every frame's gap, whatever draws the page, so the old page and the new one are measured the same way.
  await page.evaluate(() => {
    window.__long = 0; window.__gaps = [];
    new PerformanceObserver(l => { window.__long += l.getEntries().length; }).observe({ type: 'longtask', buffered: false });
    let last = performance.now();
    const tick = t => { window.__gaps.push(t - last); last = t; requestAnimationFrame(tick); };
    requestAnimationFrame(tick);
    window.__field?.reset();
  });
  const H = await page.evaluate(() => document.documentElement.scrollHeight);
  await page.mouse.move(700, 450);
  for (let y = 0; y < H; y += 240) { await page.mouse.wheel(0, 240); await page.waitForTimeout(60); }
  for (let i = 0; i < 20; i++) { await page.mouse.move(300 + i * 40, 300 + (i % 5) * 30); await page.waitForTimeout(40); }
  const s = await page.evaluate(() => ({ ...(window.__field?.stats() ?? {}), long: window.__long, gaps: window.__gaps.slice(1) }));
  await ctx.close();
  const g = [...s.gaps].sort((a, b) => a - b), pct = q => +g[Math.min(g.length - 1, Math.floor(g.length * q))].toFixed(1);
  return {
    frameGapMs: { p50: pct(0.5), p95: pct(0.95) }, frames: g.length, longTasks: s.long,
    ...(ok ? { fieldCpuPerFrameMs: +s.cpuAvg.toFixed(3), fieldFramesDrawn: s.frames, fieldFramesSkippedWhileIdle: s.skipped, grid: `${s.cols}x${s.rows}` } : {}),
    note: 'CPU slowed 4x, WebGL on SwiftShader (the GPU is the CPU here, so frame gaps are far worse than on a real machine); compare before and after, and read GPU time with ?perf on a real computer',
  };
}

const report = { url: URL0, seams: {}, contrast: {}, motion: {}, cost: null };
// ONLY=seams,motion runs just those parts.
const only = new Set((process.env.ONLY ?? 'seams,contrast,motion,cost').split(','));
/** Runs one part; if it fails, says so in the report and goes on. */
const part = async (f, ...a) => { try { return await f(...a); } catch (e) { return { failed: String(e.message).split('\n')[0] }; } };
if (only.has('seams')) for (const kind of Object.keys(SIZES)) {
  report.seams[kind] = await part(seams, kind);
  console.log(`seams, ${kind}:`, JSON.stringify(report.seams[kind]));
}
if (only.has('contrast')) for (const kind of Object.keys(SIZES)) for (const season of Object.keys(SEASONS)) {
  report.contrast[`${kind} ${season}`] = await part(contrast, kind, season);
  const c = report.contrast[`${kind} ${season}`];
  if (c.failed) { console.log(`contrast, ${kind} ${season}: failed, ${c.failed}`); continue; }
  console.log(`contrast, ${kind} ${season}: ${c.lines} lines, ${c.failing} under the bar; worst ${c.worst.slice(0, 3).map(w => `${w.name} ${w.ratio}/${w.need}`).join(', ')}`);
}
if (only.has('motion')) for (const kind of Object.keys(SIZES)) {
  report.motion[kind] = await part(motion, kind);
  console.log(`moving in a second (% of screen), ${kind}:`, JSON.stringify(report.motion[kind]));
}
if (only.has('cost')) {
  report.cost = await part(cost);
  console.log('cost:', JSON.stringify(report.cost));
}
await browser.close();
if (OUT) fs.writeFileSync(OUT, JSON.stringify(report, null, 2));
