import {
  BACKDROP, BLOOM, DOT_PITCH, DOT_RADIUS, EXPOSURE, INTRO, MAX_DPR, MAX_PARTICLES, PHONE_WIDTH, STILL_AT, YEAR_SECONDS,
} from './config';
import { layout, type Layout } from './layout';
import { program, type Tint, type YearControl } from './engine';
import { AIR_MAX, FIELD, FIELD_DOTS, GLOW, LINE_MAX, QUIET_MAX } from './fieldShaders';
import { Sim, type Rgb } from './sim';
import { Air } from './air';

/* The home page as one panel of dots, kept apart from React. One canvas stands behind the whole page and draws
   everything under the words: the lakeside in the hero, the night air down the middle, and the lake again in the
   footer, all in the same grid of dots, blended in the shader (fieldShaders.ts), so there's no seam to hide.

   The canvas is fixed to the page, not the screen: it's a band a little taller than the screen that the browser
   scrolls along with everything else, and each frame it's moved to where the screen now is and drawn again. So the
   dots never trail the words, even in a fast flick, and the grid stays put on the page.

   It also reads the page. Anything marked data-quiet gets its dots dimmed under it, so the words always read; anything
   marked data-rule has its borders drawn as rows of lit dots in the same grid, which sweep in the first time they're
   seen and light up under a hover. Under reduced motion it draws when the page moves and otherwise holds still. */

export type Field = {
  destroy: () => void;
  /** The hero's year, for the dial. */
  year: YearControl;
  /** The words and rules moved: read where they are again. */
  measure: () => void;
  /** The pointer, in client px, or off. */
  point: (x: number, y: number, on: boolean) => void;
  /** A tap or click, in client px. Says what it touched. */
  tap: (x: number, y: number) => string;
  /** The element under the pointer or the focus: its rules light up. */
  hover: (el: Element | null) => void;
  /** 0 the hero awake to 1 dimmed at rest, as the page scrolls away from it. */
  sleep: (v: number) => void;
};

type Opts = {
  canvas: HTMLCanvasElement;
  /** The page the field stands behind. It must be position: relative; the canvas's parent fills it. */
  host: HTMLElement;
  hero: HTMLElement;
  foot: HTMLElement | null;
  hud?: HTMLElement | null;
  still: boolean;
  perf?: boolean;
  start: number;
  holiday: boolean;
  /** Raise the hero's world up its box, by the box's aspect. */
  lift?: (aspect: number) => number;
  onReady?: () => void;
  onTint?: (t: Tint) => void;
};

/** How far past the screen the band reaches, above and below, as a part of the screen's height. */
const OVER = 0.12;
const WARM = 20;
/** How far into the night the footer's lake is, and how low it sits in its box (the water under the email). */
const DUSK = 0.45;
const FOOT_LIFT = -0.1;

const hex = (h: string): Rgb => [parseInt(h.slice(1, 3), 16) / 255, parseInt(h.slice(3, 5), 16) / 255, parseInt(h.slice(5, 7), 16) / 255];
const css = (c: string) => { const m = c.match(/[\d.]+/g); return m ? [+m[0] / 255, +m[1] / 255, +m[2] / 255] as Rgb : [1, 1, 1] as Rgb; };
const smooth = (t: number) => { const x = Math.min(1, Math.max(0, t)); return x * x * (3 - 2 * x); };

/** Where an element sits on the page, from the layout alone (a transform mid entrance doesn't move it). */
function place(el: HTMLElement) {
  let x = 0, y = 0, n: HTMLElement | null = el;
  while (n) { x += n.offsetLeft; y += n.offsetTop; n = n.offsetParent as HTMLElement | null; }
  return { x, y, w: el.offsetWidth, h: el.offsetHeight };
}

type Box = { x0: number; y0: number; x1: number; y1: number };
type Line = Box & { k: number; el: Element; side: string; born: number; hot: number };

/** A GPU stopwatch from the timer query extension, where the browser offers one (WebGL2 or WebGL1). */
function gpuTimer(gl: WebGLRenderingContext, gl2: WebGL2RenderingContext | null) {
  type Ext = { TIME_ELAPSED_EXT: number; GPU_DISJOINT_EXT: number; QUERY_RESULT_AVAILABLE_EXT?: number; QUERY_RESULT_EXT?: number;
    createQueryEXT?(): WebGLQuery; beginQueryEXT?(t: number, q: WebGLQuery): void; endQueryEXT?(t: number): void;
    getQueryObjectEXT?(q: WebGLQuery, p: number): number | boolean; deleteQueryEXT?(q: WebGLQuery): void };
  const ext = (gl2 ? gl2.getExtension('EXT_disjoint_timer_query_webgl2') : gl.getExtension('EXT_disjoint_timer_query')) as Ext | null;
  if (!ext) return null;
  const pending: WebGLQuery[] = [];
  let open = false;
  return {
    begin() {
      if (open || pending.length > 4) return false;
      const q = gl2 ? gl2.createQuery() : ext.createQueryEXT!();
      if (!q) return false;
      gl2 ? gl2.beginQuery(ext.TIME_ELAPSED_EXT, q) : ext.beginQueryEXT!(ext.TIME_ELAPSED_EXT, q);
      pending.push(q); open = true;
      return true;
    },
    end() { gl2 ? gl2.endQuery(ext.TIME_ELAPSED_EXT) : ext.endQueryEXT!(ext.TIME_ELAPSED_EXT); open = false; },
    poll(done: (ms: number) => void) {
      while (pending.length && !(open && pending.length === 1)) {
        const q = pending[0];
        const ready = gl2 ? gl2.getQueryParameter(q, gl2.QUERY_RESULT_AVAILABLE) : ext.getQueryObjectEXT!(q, ext.QUERY_RESULT_AVAILABLE_EXT!);
        if (!ready) break;
        pending.shift();
        if (!gl.getParameter(ext.GPU_DISJOINT_EXT)) done(Number(gl2 ? gl2.getQueryParameter(q, gl2.QUERY_RESULT) : ext.getQueryObjectEXT!(q, ext.QUERY_RESULT_EXT!)) / 1e6);
        gl2 ? gl2.deleteQuery(q) : ext.deleteQueryEXT!(q);
      }
    },
  };
}

export function mountField(o: Opts): Field | null {
  const { canvas, host, hero, foot, hud, still, perf } = o;
  const attrs: WebGLContextAttributes = { antialias: false, alpha: false, depth: false, stencil: false, premultipliedAlpha: false, preserveDrawingBuffer: false, powerPreference: 'high-performance' };
  // With ?perf, a WebGL2 context where there is one, for its GPU timer (the same shaders run in either).
  const gl2 = perf ? canvas.getContext('webgl2', attrs) : null;
  const gl = (gl2 ?? canvas.getContext('webgl', attrs)) as WebGLRenderingContext | null;
  if (!gl) return null;
  let fieldP: ReturnType<typeof program>, glowP: ReturnType<typeof program>, dotsP: ReturnType<typeof program>;
  try { fieldP = program(gl, FIELD); glowP = program(gl, GLOW); dotsP = program(gl, FIELD_DOTS); } catch (e) { console.warn('field', e); return null; }

  const quad = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, quad);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0);
  gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);

  const makeTarget = () => ({ tex: gl.createTexture(), fbo: gl.createFramebuffer() });
  const scene = makeTarget(), glow = makeTarget();
  const timer = perf ? gpuTimer(gl, gl2) : null;

  // The two lakes: the hero's, which turns through the year, and the footer's, the same year later in the evening.
  const asked = parseFloat(new URLSearchParams(location.search).get('year') ?? '');
  const from = Number.isFinite(asked) ? asked : o.start ?? STILL_AT;
  let LH: Layout = layout(1.6), LF: Layout = layout(1.6);
  const top = new Sim(LH, from - (still ? WARM / YEAR_SECONDS : 0));
  const low = new Sim(LF, from);
  top.holiday = low.holiday = o.holiday;
  low.pace = 0;
  // ?hold keeps the year where it opened (for a look at one season, and for the site's own checks).
  if (new URLSearchParams(location.search).has('hold')) top.pace = 0;
  top.settle(); low.settle();
  const air = new Air(innerWidth <= PHONE_WIDTH);

  // Measured on the page, in css px.
  let W = 1, vh = 1, dpr = 1, quality = 1, cols = 8, pitch = 1, pitchCss = 1, rows = 8, bandH = 1;
  let heroBox = { y: 0, h: 1 }, footBox = { y: 1e9, h: 1 };
  let quiet: (Box & { k: number })[] = [], lines: Line[] = [];
  const born = new WeakMap<Element, Record<string, number>>();
  let hoverBox: Box | null = null;
  const lineCol = css(getComputedStyle(host).getPropertyValue('--fgc') || 'rgb(243 239 253)');

  const sizeTargets = () => {
    for (const t of [scene, glow]) {
      gl.bindTexture(gl.TEXTURE_2D, t.tex);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, cols, rows, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      gl.bindFramebuffer(gl.FRAMEBUFFER, t.fbo);
      gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t.tex, 0);
    }
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
  };

  /** Reads the page: its width, the two lakes' boxes, the words to keep quiet under and the rules to light. */
  const measure = () => {
    const w = Math.max(1, document.documentElement.clientWidth || host.clientWidth);
    const h = Math.max(1, innerHeight);
    const d = Math.min(MAX_DPR, window.devicePixelRatio || 1) * quality;
    const step = w <= PHONE_WIDTH ? DOT_PITCH.phone : DOT_PITCH.desktop;
    // The band only grows with the screen's height, so a phone's bar sliding in and out doesn't reallocate it.
    const want = Math.max(bandH, Math.ceil(h * (1 + OVER * 2) + step * 3));
    const ncols = Math.max(8, Math.round(w / step));
    if (w !== W || d !== dpr || ncols !== cols || want !== bandH) {
      W = w; dpr = d; cols = ncols; bandH = want;
      const Wd = Math.max(1, Math.round(W * dpr));
      pitch = Wd / cols;
      pitchCss = W / cols;
      const Hd = Math.ceil(bandH * dpr);
      canvas.width = Wd; canvas.height = Hd;
      canvas.style.width = `${W}px`; canvas.style.height = `${Hd / dpr}px`;
      rows = Math.ceil(Hd / pitch) + 2;
      sizeTargets();
    }
    if (h !== vh) air.resize(W, h);
    vh = h;
    const hb = place(hero);
    heroBox = { y: hb.y, h: Math.max(1, hb.h) };
    LH = layout(W / heroBox.h, o.lift?.(W / heroBox.h) ?? 0);
    top.setLayout(LH);
    if (foot) {
      const fb = place(foot);
      footBox = { y: fb.y, h: Math.max(1, fb.h) };
      LF = layout(W / footBox.h, FOOT_LIFT);
      low.setLayout(LF);
    }
    waveFor(Math.max(host.scrollHeight, document.documentElement.scrollHeight));
    quiet = [...host.querySelectorAll<HTMLElement>('[data-quiet]')].filter(el => el.offsetParent).map(el => {
      const b = place(el), pad = 10;
      return { x0: b.x - pad, y0: b.y - pad, x1: b.x + b.w + pad, y1: b.y + b.h + pad, k: parseFloat(el.dataset.quiet ?? '') || 0.7 };
    });
    lines = [];
    for (const el of host.querySelectorAll<HTMLElement>('[data-rule]')) {
      if (!el.offsetParent) continue;
      const b = place(el), cs = getComputedStyle(el), k = parseFloat(el.dataset.rule ?? '') || 0.42;
      const at = born.get(el) ?? {};
      born.set(el, at);
      const add = (side: string, x0: number, y0: number, x1: number, y1: number) => {
        lines.push({ x0, y0, x1, y1, k, el, side, born: at[side] ?? -1, hot: 0 });
      };
      const t = parseFloat(cs.borderTopWidth), bt = parseFloat(cs.borderBottomWidth), l = parseFloat(cs.borderLeftWidth), r = parseFloat(cs.borderRightWidth);
      if (t > 0) add('t', b.x, b.y + t / 2, b.x + b.w, b.y + t / 2);
      if (bt > 0) add('b', b.x, b.y + b.h - bt / 2, b.x + b.w, b.y + b.h - bt / 2);
      if (l > 0) add('l', b.x + l / 2, b.y, b.x + l / 2, b.y + b.h);
      if (r > 0) add('r', b.x + b.w - r / 2, b.y, b.x + b.w - r / 2, b.y + b.h);
    }
    redraw();
  };

  // The pointer and taps, on the page.
  const ptr = { x: 0, y: 0, k: 0, on: false, vx: 0, vy: 0, sx: 0, sy: 0, at: 0 };
  const taps: { x: number; y: number; age: number }[] = [];

  const U = (p: ReturnType<typeof program>, n: string) => p.u(n);
  const v3 = (p: ReturnType<typeof program>, n: string, c: Rgb) => gl.uniform3f(U(p, n), c[0], c[1], c[2]);
  const pack = new Float32Array(MAX_PARTICLES * 4), rip = new Float32Array(16), airPack = new Float32Array(AIR_MAX * 4);
  const qPack = new Float32Array(QUIET_MAX * 4), qk = new Float32Array(QUIET_MAX);
  const lPack = new Float32Array(LINE_MAX * 4), lk = new Float32Array(LINE_MAX * 4);
  const tapPack = new Float32Array(12);
  const back = hex(BACKDROP);

  let intro = still ? 99 : 0, raysIn = still ? 1 : 0, sleepy = 0, now = 0, waveAt = 99;
  /** When the load-in wave (FIELD_DOTS) has reached the farthest dot on the page: the same sum as the shader's, for
   *  the page's bottom corners, which are always the last to light. */
  const waveEnd = () => waveAt;
  const waveFor = (pageH: number) => {
    const fx = LH.sun[0] / LH.aspect + 0.5, fy = LH.sun[1], aspect = W / heroBox.h;
    const norm = Math.hypot(Math.max(fx, 1 - fx) * aspect, Math.max(fy, 1 - fy));
    const far = Math.max(...[0, 1].map(x => Math.hypot((x - fx) * aspect, 1 - pageH / heroBox.h - fy))) / norm;
    waveAt = INTRO.delay + far * INTRO.sweep + 0.18 + INTRO.dot + 0.1;
  };

  /** The lakeside's own uniforms, for one of the two lakes. */
  const lakeUniforms = (sim: Sim, L: Layout, night: number) => {
    const s = fieldP, c = sim.colors;
    gl.uniform1f(U(s, 'uAspect'), L.aspect);
    gl.uniform1f(U(s, 'uTime'), sim.t % 2000);
    gl.uniform4f(U(s, 'uTree'), L.tx, L.base, L.s, L.hz);
    gl.uniform1f(U(s, 'uFloor'), L.floor);
    gl.uniform2f(U(s, 'uSun'), L.sun[0], L.sun[1]);
    gl.uniform4f(U(s, 'uCrown'), ...L.crown);
    gl.uniform3f(U(s, 'uPivot'), L.pivot[0], L.pivot[1], L.rope);
    gl.uniform1f(U(s, 'uSwing'), sim.swing);
    gl.uniform2f(U(s, 'uWind'), sim.windPhase % 6283.18, sim.windStrength);
    gl.uniform4f(U(s, 'uDress'), sim.dress.leaf, sim.dress.bloom, sim.dress.fall, sim.dress.snow);
    const n = Math.max(sim.night, night);
    gl.uniform1f(U(s, 'uRays'), raysIn * (1 - 0.35 * sim.weight('winter')) * (1 - n));
    gl.uniform1f(U(s, 'uNight'), n);
    gl.uniform1f(U(s, 'uLights'), sim.lights);
    gl.uniform4f(U(s, 'uShoot'), ...sim.shootNow());
    v3(s, 'uSkyTop', c.skyTop); v3(s, 'uSkyMid', c.skyMid); v3(s, 'uSkyLow', c.skyLow); v3(s, 'uFar', c.far);
    v3(s, 'uWater', c.water); v3(s, 'uLeafA', c.leafA); v3(s, 'uLeafB', c.leafB); v3(s, 'uGrassA', c.grassA);
    v3(s, 'uGrassB', c.grassB); v3(s, 'uLight', c.light); v3(s, 'uBark', c.bark); v3(s, 'uAccent', c.accent);
    sim.pack(pack);
    gl.uniform4fv(U(s, 'uP'), pack);
    gl.uniform4f(U(s, 'uFish'), ...sim.fishNow());
    gl.uniform4f(U(s, 'uBird'), ...sim.birdNow());
    rip.fill(0);
    sim.ripples.forEach((r, i) => rip.set([r.x, r.y, r.age, r.k], i * 4));
    gl.uniform4fv(U(s, 'uRip'), rip);
  };

  // What the last frame drew, for the readout and for a page that asks (?perf).
  const stats = { frames: 0, cpu: 0, gpu: 0, gpuN: 0, gpuMax: 0, gap: [] as number[], rows: 0, px: 0, skipped: 0, quality: 1 };

  const draw = () => {
    const t0 = performance.now();
    const sy = scrollY;
    const over = vh * OVER;
    const row0 = Math.floor((sy - over) / pitchCss);
    const topDev = Math.round(row0 * pitch);
    canvas.style.transform = `translate3d(0, ${(topDev / dpr).toFixed(3)}px, 0)`;
    const bandTop = row0 * pitchCss, bandBot = bandTop + rows * pitchCss;

    const timing = timer?.begin() ?? false;

    // Pass one: the page under the screen, one texel per dot. The rows near each lake are drawn with that lake's
    // uniforms; the rows between them are air alone.
    gl.bindFramebuffer(gl.FRAMEBUFFER, scene.fbo);
    gl.viewport(0, 0, cols, rows);
    gl.useProgram(fieldP.p);
    const f = fieldP;
    gl.uniform1f(U(f, 'uRow0'), row0);
    gl.uniform1f(U(f, 'uPitch'), pitchCss);
    gl.uniform1f(U(f, 'uW'), W);
    gl.uniform1f(U(f, 'uVh'), vh);
    gl.uniform1f(U(f, 'uScroll'), sy);
    gl.uniform1f(U(f, 'uDepth'), still ? 0 : 1);
    gl.uniform1f(U(f, 'uSleep'), sleepy);
    const c = top.colors;
    v3(f, 'uAirSky', c.skyTop); v3(f, 'uAirMid', c.skyMid); v3(f, 'uAirLight', c.light); v3(f, 'uAirAcc', c.accent);
    gl.uniform1f(U(f, 'uAirNight'), Math.max(top.night, 0.15));
    gl.uniform1f(U(f, 'uAirT'), top.t % 2000);
    air.pack(airPack, sy);
    gl.uniform4fv(U(f, 'uA'), airPack);
    // Only the words and rules near the band.
    qPack.fill(0); qk.fill(0);
    let n = 0;
    for (const q of quiet) {
      if (n >= QUIET_MAX || q.y1 < bandTop - 60 || q.y0 > bandBot + 60) continue;
      qPack.set([q.x0, q.y0, q.x1, q.y1], n * 4); qk[n] = q.k; n++;
    }
    gl.uniform4fv(U(f, 'uQ'), qPack);
    gl.uniform1fv(U(f, 'uQd'), qk);
    lPack.fill(0); lk.fill(0);
    n = 0;
    for (const l of lines) {
      if (n >= LINE_MAX || l.y1 < bandTop - 10 || l.y0 > bandBot + 10) continue;
      const sweep = still ? 1 : l.born < 0 ? 0 : smooth((now - l.born) / 1100);
      lPack.set([l.x0, l.y0, l.x1, l.y1], n * 4);
      lk.set([l.k, sweep * 1.08, l.hot, 0], n * 4);
      n++;
    }
    gl.uniform4fv(U(f, 'uL'), lPack);
    gl.uniform4fv(U(f, 'uLk'), lk);
    v3(f, 'uLineCol', lineCol);
    v3(f, 'uGlowCol', css(host.style.getPropertyValue('--glow') || 'rgb(255 214 176)'));
    gl.uniform4f(U(f, 'uPtr'), ptr.x, ptr.y, ptr.k, 0);
    tapPack.fill(0);
    taps.forEach((p, i) => tapPack.set([p.x, p.y, p.age, 1], i * 4));
    gl.uniform4fv(U(f, 'uTap'), tapPack);

    const rowOf = (y: number) => Math.max(0, Math.min(rows, Math.floor(y / pitchCss) - row0));
    let heroEnd = rowOf(heroBox.y + heroBox.h * 1.08 + pitchCss);
    let footStart = foot ? rowOf(footBox.y - vh * 0.75 - pitchCss) : rows;
    if (heroEnd > footStart) heroEnd = footStart = Math.round((heroEnd + footStart) / 2);
    gl.enable(gl.SCISSOR_TEST);
    if (heroEnd > 0) {
      gl.scissor(0, 0, cols, heroEnd);
      gl.uniform4f(U(f, 'uBox'), heroBox.y, heroBox.h, 1, 1);
      lakeUniforms(top, LH, 0);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    }
    if (footStart > heroEnd) {
      gl.scissor(0, heroEnd, cols, footStart - heroEnd);
      gl.uniform4f(U(f, 'uBox'), 0, 1, 0, 0);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    }
    if (footStart < rows) {
      gl.scissor(0, footStart, cols, rows - footStart);
      gl.uniform4f(U(f, 'uBox'), footBox.y, footBox.h, 2, 1);
      lakeUniforms(low, LF, DUSK);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    }
    gl.disable(gl.SCISSOR_TEST);

    // Pass two: the light each dot spills, once per dot.
    gl.bindFramebuffer(gl.FRAMEBUFFER, glow.fbo);
    gl.viewport(0, 0, cols, rows);
    gl.useProgram(glowP.p);
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, scene.tex);
    gl.uniform1i(U(glowP, 'uScene'), 0);
    gl.uniform2f(U(glowP, 'uTex'), cols, rows);
    gl.uniform1f(U(glowP, 'uBloom'), BLOOM);
    gl.drawArrays(gl.TRIANGLES, 0, 3);

    // Pass three: the dots.
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.viewport(0, 0, canvas.width, canvas.height);
    gl.useProgram(dotsP.p);
    const d = dotsP;
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, scene.tex);
    gl.uniform1i(U(d, 'uScene'), 0);
    gl.activeTexture(gl.TEXTURE1);
    gl.bindTexture(gl.TEXTURE_2D, glow.tex);
    gl.uniform1i(U(d, 'uGlow'), 1);
    gl.uniform2f(U(d, 'uTex'), cols, rows);
    gl.uniform1f(U(d, 'uPitch'), pitch);
    gl.uniform1f(U(d, 'uOff'), row0 * pitch - topDev);
    gl.uniform1f(U(d, 'uCanvasH'), canvas.height);
    gl.uniform1f(U(d, 'uRow0'), row0);
    gl.uniform1f(U(d, 'uHeroH'), (heroBox.y + heroBox.h) * dpr);
    gl.uniform1f(U(d, 'uIntro'), intro);
    gl.uniform2f(U(d, 'uFrom'), LH.sun[0] / LH.aspect + 0.5, LH.sun[1]);
    gl.uniform3f(U(d, 'uBack'), ...back);
    gl.uniform2f(U(d, 'uRadius'), DOT_RADIUS.min, DOT_RADIUS.max);
    gl.uniform3f(U(d, 'uLook'), EXPOSURE, INTRO.sweep, 0);
    gl.uniform2f(U(d, 'uIn'), INTRO.delay, INTRO.dot);
    gl.uniform1f(U(d, 'uWave'), intro < waveEnd() ? 1 : 0);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    gl.activeTexture(gl.TEXTURE0);

    if (timing) timer?.end();
    stats.cpu += performance.now() - t0;
    stats.frames++;
    stats.rows = rows; stats.px = canvas.width * canvas.height;
  };

  // GPU time, read back a few frames late when the driver has it.
  const readGpu = () => timer?.poll(ms => { stats.gpu += ms; stats.gpuN++; stats.gpuMax = Math.max(stats.gpuMax, ms); });

  let hudAt = 0;
  const writeHud = (t: number) => {
    if (!hud || t - hudAt < 250) return;
    hudAt = t;
    let s = top.hud();
    if (perf) {
      const gap = stats.gap.length ? [...stats.gap].sort((a, b) => a - b)[Math.floor(stats.gap.length * 0.95)] : 0;
      s += ` · cpu ${(stats.cpu / Math.max(1, stats.frames)).toFixed(2)}ms`;
      if (stats.gpuN) s += ` · gpu ${(stats.gpu / stats.gpuN).toFixed(2)}ms max ${stats.gpuMax.toFixed(2)}`;
      s += ` · p95 frame ${gap.toFixed(1)}ms · ${cols}×${rows}`;
    }
    hud.textContent = s;
  };

  let tintAt = -1e9;
  const tint = (t: number) => {
    if (!o.onTint || t - tintAt < 180) return;
    tintAt = t;
    const cc = top.colors;
    o.onTint({ season: top.season, at: top.at, light: cc.light, accent: cc.accent, sky: cc.skyMid, low: cc.skyLow, night: top.night, lights: top.lights });
  };

  if (still) {
    // A moment in the year, as if it had been going a while: leaves in the air and on the water.
    for (let i = 0; i < WARM * 30; i++) { top.step(1 / 30); low.year = top.year; low.step(1 / 30); }
    top.fish.on = false; top.bird.on = false; low.fish.on = false; low.bird.on = false;
    top.settle(); low.year = top.year; low.settle();
  }

  let raf = 0, last = 0, lastScroll = scrollY, visible = true, ready = false, dead = false, quietFrames = 0, odd = false;
  const frame = (t: number) => {
    raf = 0;
    if (!last) last = t;
    const gapMs = t - last;
    const dt = Math.min(1 / 20, gapMs / 1000);
    last = t; now = t;
    if (gapMs > 0) { stats.gap.push(gapMs); if (stats.gap.length > 240) stats.gap.shift(); }
    const sy = scrollY, dy = sy - lastScroll;
    lastScroll = sy;
    if (dy) air.scroll(dy);
    top.step(dt);
    low.year = top.year; low.holiday = top.holiday;
    low.step(dt);
    air.step(dt, top, { x: ptr.sx, y: ptr.sy, vx: ptr.vx, vy: ptr.vy, on: ptr.on }, top.windStrength - 0.6);
    intro += dt;
    ptr.k += ((ptr.on ? 1 : 0) - ptr.k) * Math.min(1, dt * 6);
    ptr.vx *= Math.exp(-dt * 8); ptr.vy *= Math.exp(-dt * 8);
    for (const p of taps) p.age += dt;
    while (taps.length && taps[0].age > 2.6) taps.shift();
    const full = INTRO.delay + INTRO.sweep + INTRO.dot + 0.2;
    raysIn = smooth((intro - full + INTRO.rays * 0.6) / INTRO.rays);
    // Rules sweep in the first time they come into the screen, and warm under a hover.
    for (const l of lines) {
      if (l.born < 0 && l.y0 < sy + vh * 0.92 && l.y1 > sy) {
        l.born = t;
        const at = born.get(l.el);
        if (at) at[l.side] = t;
      }
      const want = hoverBox && onEdge(l, hoverBox) ? 1 : 0;
      l.hot += (want - l.hot) * Math.min(1, dt * (want ? 14 : 5));
    }
    // While nobody is doing anything (no scroll, no pointer moving, no tap, no rule sweeping or warming, no year being
    // turned, the load-in over), every other frame is plenty: the willow sways and the air drifts a few px a second,
    // and it halves the work while someone reads. Anything a person does brings back every frame at once.
    const ptrMoving = Math.hypot(ptr.vx, ptr.vy) > 4 || Math.abs((ptr.on ? 1 : 0) - ptr.k) > 0.01;
    const rulesMoving = lines.some(l => (l.born >= 0 && t - l.born < 1200) || (l.hot > 0.005 && l.hot < 0.995));
    const busy = dy || ptrMoving || taps.length || rulesMoving || intro < waveAt || top.target !== null;
    quietFrames = busy ? 0 : quietFrames + 1;
    odd = !odd;
    if (quietFrames > 20 && odd) stats.skipped++;
    else draw();
    readGpu();
    adapt();
    writeHud(t);
    tint(t);
    schedule();
  };
  const schedule = () => { if (!raf && !dead && !still && visible && ready) raf = requestAnimationFrame(frame); };
  const pause = () => { if (raf) cancelAnimationFrame(raf); raf = 0; last = 0; };

  // If the frames come too far apart for a few seconds straight, draw fewer pixels: first three quarters as many
  // across, then half. The dots stay the same size; they're drawn a little softer. A steady 30 a second is a cap
  // (a phone or laptop in low power mode, a pane in the background), not the field running late, so only fewer
  // than 25 a second counts.
  let slowSince = 0, pinned = false;
  const adapt = () => {
    if (still || pinned || quality <= 0.5 || dpr <= 1) return;
    const g = stats.gap;
    if (g.length < 90) return;
    const recent = g.slice(-90).sort((a, b) => a - b)[45];
    if (recent > 40 && document.visibilityState === 'visible') {
      if (!slowSince) slowSince = now;
      if (now - slowSince > 2500) { quality = quality > 0.75 ? 0.75 : 0.5; stats.quality = quality; slowSince = 0; stats.gap.length = 0; measure(); if (perf) console.info('field: fewer pixels', quality); }
    } else slowSince = 0;
  };

  /** A still page draws when something changes. */
  let pend = 0;
  function redraw() {
    if (!ready || dead) return;
    if (!still) return;
    if (pend) return;
    pend = requestAnimationFrame(() => { pend = 0; const dy = scrollY - lastScroll; lastScroll = scrollY; if (dy) air.scroll(dy); draw(); writeHud(performance.now() + 1e6); tintAt = -1e9; tint(performance.now()); });
  }

  const onEdge = (l: Line, b: Box) => {
    const e = 3;
    if (l.y1 - l.y0 < 1) return (Math.abs(l.y0 - b.y0) < e || Math.abs(l.y0 - b.y1) < e) && l.x0 < b.x1 - 4 && l.x1 > b.x0 + 4;
    return (Math.abs(l.x0 - b.x0) < e || Math.abs(l.x0 - b.x1) < e) && l.y0 < b.y1 - 4 && l.y1 > b.y0 + 4;
  };

  const ro = new ResizeObserver(() => { if (!dead) measure(); });
  ro.observe(host);
  const onScrollStill = () => redraw();
  if (still) addEventListener('scroll', onScrollStill, { passive: true });
  const vis = () => { visible = document.visibilityState === 'visible'; visible ? schedule() : pause(); };
  document.addEventListener('visibilitychange', vis);
  const lost = (e: Event) => { e.preventDefault(); pause(); ready = false; };
  canvas.addEventListener('webglcontextlost', lost);
  document.fonts?.ready.then(() => { if (!dead) measure(); });
  addEventListener('load', measure);

  measure();
  air.fill(top, still);
  // The first draw compiles the shaders for real on some GPUs, so it's done with every dot still dark and the clock
  // starts on the frame after.
  draw();
  gl.finish();
  stats.cpu = 0; stats.frames = 0;
  const warm = requestAnimationFrame(() => {
    if (dead) return;
    ready = true;
    o.onReady?.();
    if (still) { draw(); writeHud(1e9); tint(performance.now()); } else schedule();
  });

  /** Client px to the page, and to a lake's own units if it lands in one. */
  const where = (x: number, y: number) => {
    const py = y + scrollY;
    const inBox = (b: { y: number; h: number }, L: Layout, flip: number) => py >= b.y && py < b.y + b.h ? { sx: (x / W - 0.5) * L.aspect * flip, sy: 1 - (py - b.y) / b.h } : null;
    return { px: x, py, hero: inBox(heroBox, LH, 1), foot: foot ? inBox(footBox, LF, -1) : null };
  };

  if (perf) (window as unknown as { __field?: unknown }).__field = {
    stats: () => ({ ...stats, gap: [...stats.gap], gpuAvg: stats.gpuN ? stats.gpu / stats.gpuN : null, cpuAvg: stats.cpu / Math.max(1, stats.frames), timer: !!timer, cols, rows, dpr, quality }),
    reset: () => { stats.frames = 0; stats.cpu = 0; stats.gpu = 0; stats.gpuN = 0; stats.gpuMax = 0; stats.gap.length = 0; stats.skipped = 0; },
    /** Holds the resolution at q (1, 0.75 or 0.5) for measuring. */
    pin: (q: number) => { pinned = true; quality = q; stats.quality = q; measure(); },
  };

  return {
    destroy() {
      dead = true; cancelAnimationFrame(warm); cancelAnimationFrame(pend);
      pause(); ready = false; ro.disconnect();
      removeEventListener('scroll', onScrollStill);
      removeEventListener('load', measure);
      document.removeEventListener('visibilitychange', vis);
      canvas.removeEventListener('webglcontextlost', lost);
      for (const t of [scene, glow]) { gl.deleteTexture(t.tex); gl.deleteFramebuffer(t.fbo); }
      gl.deleteBuffer(quad);
      gl.deleteProgram(fieldP.p); gl.deleteProgram(glowP.p); gl.deleteProgram(dotsP.p);
    },
    year: {
      scrub(at) {
        if (still) { if (at !== null) { top.year = at * YEAR_SECONDS; top.settle(); low.year = top.year; low.settle(); redraw(); } return; }
        top.target = at;
      },
      holiday(on) { top.holiday = low.holiday = on; if (still) { top.settle(); low.settle(); redraw(); } },
      at: () => top.at,
    },
    measure,
    point(x, y, on) {
      const w = where(x, y);
      if (on && ptr.on) { const dt = Math.max(0.008, (performance.now() - ptr.at) / 1000); ptr.vx = (x - ptr.sx) / dt; ptr.vy = (y - ptr.sy) / dt; }
      ptr.at = performance.now();
      ptr.x = w.px; ptr.y = w.py; ptr.sx = x; ptr.sy = y; ptr.on = on && !still;
    },
    tap(x, y) {
      const w = where(x, y);
      if (!still) { if (taps.length >= 3) taps.shift(); taps.push({ x: w.px, y: w.py, age: 0 }); }
      if (w.hero) return top.tap(w.hero.sx, w.hero.sy);
      if (w.foot) return low.tap(w.foot.sx, w.foot.sy);
      air.tap(x, y);
      return 'air';
    },
    hover(el) {
      if (!el) { hoverBox = null; return; }
      const b = place(el as HTMLElement);
      hoverBox = { x0: b.x, y0: b.y, x1: b.x + b.w, y1: b.y + b.h };
    },
    sleep(v) { sleepy = v; },
  };
}
