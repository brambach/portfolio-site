/* The site's own check, run on every push (.github/workflows/test.yml) against the production build: every page of the
   avenue look, on a phone and on a computer, must load with no script errors, pass axe's accessibility rules, draw nothing flat, and never
   scroll sideways. Run it locally after `npm run build`:  node scripts/check-site.mjs */
import { spawn } from 'node:child_process';
import { chromium, devices } from 'playwright';
import { AxeBuilder } from '@axe-core/playwright';

const PORT = 4179;
const BASE = `http://127.0.0.1:${PORT}`;
const PAGES = ['/', '/projects/ai-teammate', '/projects/psyche', '/projects/dervo', '/projects/trace', '/projects/easeprint',
  '/projects/dryline', '/projects/comehome', '/projects/arro', '/404.html'];
const SIZES = { phone: { ...devices['iPhone 13'] }, computer: { viewport: { width: 1440, height: 900 } } };

const server = spawn('npx', ['vite', 'preview', '--host', '127.0.0.1', '--port', String(PORT), '--strictPort'], { stdio: 'ignore' });
const stop = () => server.kill();
process.on('exit', stop);

async function up() {
  for (let i = 0; i < 60; i++) {
    try { if ((await fetch(BASE)).ok) return; } catch { /* not yet */ }
    await new Promise(r => setTimeout(r, 500));
  }
  throw new Error('the preview server never came up');
}

const failures = [];
await up();
// CHROME_PATH points at a Chrome of your own when Playwright's isn't installed.
const browser = await chromium.launch(process.env.CHROME_PATH ? { executablePath: process.env.CHROME_PATH } : {});
// The four ways of looking at a page run side by side.
const lanes = Object.entries(SIZES).flatMap(([size, opts]) => ['no-preference', 'reduce'].map(motion => ({ size, opts, motion })));
await Promise.all(lanes.map(async ({ size, opts, motion }) => {
  for (const path of PAGES) {
    const ctx = await browser.newContext({ ...opts, reducedMotion: motion });
    const page = await ctx.newPage();
    const errors = [];
    page.on('pageerror', e => errors.push(e.message));
    // Script errors, and anything of the site's own that fails to load. (A request to another site that fails is the
    // network's business, not the page's.)
    page.on('console', m => { if (m.type() === 'error' && !/^Failed to load resource/.test(m.text())) errors.push(m.text()); });
    page.on('response', r => { if (r.url().startsWith(BASE) && r.status() >= 400) errors.push(`${r.status()} for ${r.url().slice(BASE.length)}`); });
    page.on('requestfailed', r => { if (r.url().startsWith(BASE)) errors.push(`couldn't load ${r.url().slice(BASE.length)}`); });
    const where = `${path} on a ${size}${motion === 'reduce' ? ', reduced motion' : ''}`;
    await page.goto(BASE + path, { waitUntil: 'networkidle' });
    await page.waitForTimeout(1200);
    // Scroll the first project just across the fold. Its opacity must never
    // drop after the leading edge has appeared, even on a slow scroll.
    if (path === '/' && await page.locator('.th-piece').count()) {
      const samples = await page.locator('.th-piece').first().evaluate(async card => {
        const opacity = () => Number(getComputedStyle(card).opacity);
        const values = [opacity()];
        const fold = card.getBoundingClientRect().top + scrollY - innerHeight;
        for (let px = 0; px <= 64; px += 4) {
          scrollTo(0, fold + px);
          await new Promise(requestAnimationFrame);
          values.push(opacity());
        }
        await new Promise(resolve => setTimeout(resolve, 600));
        values.push(opacity());
        scrollTo(0, 0);
        return values;
      });
      if (samples.at(-1) !== 1 || samples.some((v, i) => i && v < samples[i - 1]) ||
          (motion === 'reduce' && samples.some(v => v !== 1))) {
        failures.push(`${where}: project flickered or stayed hidden (${samples.join(', ')})`);
      }
    }
    // Down the page the way a person would, so everything that arrives on scroll arrives.
    const height = await page.evaluate(() => document.documentElement.scrollHeight);
    for (let y = 0; y < height; y += 500) { await page.mouse.wheel(0, 500); await page.waitForTimeout(40); }
    await page.waitForTimeout(600);
    const wide = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth);
    if (wide > 1) failures.push(`${where}: scrolls sideways by ${wide}px`);
    // A drawing squashed to nothing (a style lost to a sheet that loaded later, a box with no height) is a broken page.
    const flat = await page.evaluate(() => [...document.querySelectorAll('canvas, [role="img"]')]
      .filter(c => c.getClientRects().length && c.getBoundingClientRect().height < 2)
      .map(c => c.className || c.parentElement?.className || c.tagName.toLowerCase()));
    for (const f of flat) failures.push(`${where}: a drawing has no height (${f})`);
    for (const e of errors) failures.push(`${where}: ${e}`);
    if (motion === 'reduce') {
      // Measured at rest: under reduced motion nothing is mid-animation, so what axe sees is what's there.
      await page.evaluate(() => scrollTo(0, 0));
      await page.waitForTimeout(400);
      const axe = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa', 'best-practice']).analyze();
      for (const v of axe.violations) failures.push(`${where}: ${v.id}, ${v.help} (${v.nodes.map(n => n.target.join(' ')).slice(0, 3).join(', ')})`);
    }
    await ctx.close();
  }
}));
await browser.close();
stop();
if (failures.length) {
  console.error(`${failures.length} problems:\n` + failures.map(f => `  ${f}`).join('\n'));
  process.exit(1);
}
console.log(`${PAGES.length} pages, ${Object.keys(SIZES).length} sizes, with and without motion: no errors, no accessibility problems, no flat drawings, nothing scrolls sideways`);
