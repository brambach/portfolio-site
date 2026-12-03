import {
  BACKDROP, BLOOM, DOT_PITCH, DOT_RADIUS, EXPOSURE, INTRO, MAX_DPR, MAX_PARTICLES, PHONE_WIDTH, STILL_AT, YEAR_SECONDS, YEAR_START,
} from './config';
import { layout } from './layout';
import { DOTS, SCENE, VERT } from './shaders';
import { Sim, type Rgb } from './sim';

/* The lakeside's render loop, kept apart from React. mountLakeside() takes a canvas, sizes it to its box, and draws
   until it's torn down. It draws nothing while the tab is hidden or the scene is off screen, and under reduced motion
   it draws one still frame (again on resize) and stops. */

/** What the scene is showing, a few times a second, for a page that wants to wear the same colours. */
export type Tint = { season: string; at: number; light: Rgb; accent: Rgb; sky: Rgb; low: Rgb; night: number; lights: number };

export type Mounted = {
  destroy: () => void;
  showHud: (on: boolean) => void;
  /** Drag the year to a fraction (0 the start of spring), or let go with null and it runs on from there. */
  scrub: (at: number | null) => void;
  /** The holiday lights through winter, on or off. */
  holiday: (on: boolean) => void;
  /** The pointer over the scene, in CSS pixels from the box's top left, or off. */
  point: (x: number, y: number, on: boolean) => void;
  /** A tap or click on the scene, in CSS pixels from the box's top left. Says what it touched. */
  tap: (x: number, y: number) => string;
  /** 0 awake to 1 dimmed at rest, for a scene the page is scrolling away from. */
  sleep: (v: number) => void;
  /** Where the year is now, as a fraction. */
  at: () => number;
};

/** What the dial needs: the year, by hand, and the holiday lights. */
export type YearControl = Pick<Mounted, 'scrub' | 'holiday' | 'at'>;

type Opts = {
  canvas: HTMLCanvasElement; box: HTMLElement; hud?: HTMLElement | null; still: boolean; onReady?: () => void; perf?: boolean;
  /** Where the year starts, as a fraction, if not the usual. */
  start?: number;
  /** Raise the world up its box (0 to about 0.25), for words over the lower part. A function of the box's aspect. */
  lift?: (aspect: number) => number;
  /** Lights through winter. */
  holiday?: boolean;
  /** How fast the year turns (1 is the usual, 0 holds it). */
  pace?: number;
  onTint?: (t: Tint) => void;
};

/** Seconds the still frame is run for before it's drawn, so it has leaves in the air. */
const WARM = 20;

const hex = (h: string): Rgb => [parseInt(h.slice(1, 3), 16) / 255, parseInt(h.slice(3, 5), 16) / 255, parseInt(h.slice(5, 7), 16) / 255];

export function program(gl: WebGLRenderingContext, frag: string) {
  const make = (type: number, src: string) => {
    const s = gl.createShader(type)!;
    gl.shaderSource(s, src);
    gl.compileShader(s);
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS) && !gl.isContextLost()) throw new Error(gl.getShaderInfoLog(s) ?? 'shader');
    return s;
  };
  const p = gl.createProgram()!;
  gl.attachShader(p, make(gl.VERTEX_SHADER, VERT));
  gl.attachShader(p, make(gl.FRAGMENT_SHADER, frag));
  gl.bindAttribLocation(p, 0, 'aPos');
  gl.linkProgram(p);
  if (!gl.getProgramParameter(p, gl.LINK_STATUS) && !gl.isContextLost()) throw new Error(gl.getProgramInfoLog(p) ?? 'link');
  const u = new Map<string, WebGLUniformLocation | null>();
  return { p, u: (name: string) => (u.has(name) ? u.get(name)! : (u.set(name, gl.getUniformLocation(p, name)), u.get(name)!)) };
}

export function mountLakeside({ canvas, box, hud, still, onReady, perf, start, holiday = false, pace = 1, onTint, lift }: Opts): Mounted | null {
  const gl = canvas.getContext('webgl', { antialias: false, alpha: false, depth: false, stencil: false, premultipliedAlpha: false, preserveDrawingBuffer: false, powerPreference: 'high-performance' });
  if (!gl) return null;
  let scene: ReturnType<typeof program>, dots: ReturnType<typeof program>;
  try { scene = program(gl, SCENE); dots = program(gl, DOTS); } catch (e) { console.warn('lakeside', e); return null; }

  const quad = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, quad);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0);
  gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);

  const tex = gl.createTexture(), fbo = gl.createFramebuffer();
  let cols = 0, rows = 0, pitch = 1;
  let L = layout(1.6);
  // ?year=0.5 starts the year somewhere else (0 spring, 0.25 summer, 0.5 autumn, 0.75 winter), to look at a season.
  const asked = parseFloat(new URLSearchParams(location.search).get('year') ?? '');
  const from = Number.isFinite(asked) ? asked : start ?? (still ? STILL_AT : YEAR_START);
  const sim = new Sim(L, from - (still ? WARM / YEAR_SECONDS : 0));
  sim.holiday = holiday;
  sim.pace = pace;
  // Opened somewhere in particular: arrive with the season already settled in (snow on the ground, lights on).
  if (start !== undefined) sim.settle();
  let sleepy = 0;
  const ptr = { u: 0.5, v: 0.5, on: false, k: 0 };
  const pulses: { u: number; v: number; age: number }[] = [];
  const pulsePack = new Float32Array(9);
  const pack = new Float32Array(MAX_PARTICLES * 4), rip = new Float32Array(16);
  const back = hex(BACKDROP);

  const resize = () => {
    const r = box.getBoundingClientRect();
    const w = Math.max(1, r.width), h = Math.max(1, r.height);
    const dpr = Math.min(MAX_DPR, window.devicePixelRatio || 1);
    const step = innerWidth <= PHONE_WIDTH ? DOT_PITCH.phone : DOT_PITCH.desktop;
    const W = Math.round(w * dpr), H = Math.round(h * dpr);
    if (W === canvas.width && H === canvas.height && cols) return false;
    canvas.width = W; canvas.height = H;
    cols = Math.max(8, Math.round(w / step));
    pitch = W / cols;
    rows = Math.max(8, Math.ceil(H / pitch));
    gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, cols, rows, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.bindFramebuffer(gl.FRAMEBUFFER, fbo);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tex, 0);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    L = layout(cols / rows, lift?.(cols / rows) ?? 0);
    sim.setLayout(L);
    return true;
  };

  const v3 = (pr: ReturnType<typeof program>, n: string, c: Rgb) => gl.uniform3f(pr.u(n), c[0], c[1], c[2]);

  let intro = still ? 99 : 0, raysIn = still ? 1 : 0;
  const draw = () => {
    // Pass one: the scene, one texel per dot.
    gl.bindFramebuffer(gl.FRAMEBUFFER, fbo);
    gl.viewport(0, 0, cols, rows);
    gl.useProgram(scene.p);
    const s = scene, c = sim.colors;
    gl.uniform2f(s.u('uGrid'), cols, rows);
    gl.uniform1f(s.u('uAspect'), cols / rows);
    gl.uniform1f(s.u('uTime'), sim.t % 2000);
    gl.uniform4f(s.u('uTree'), L.tx, L.base, L.s, L.hz);
    gl.uniform1f(s.u('uFloor'), L.floor);
    gl.uniform2f(s.u('uSun'), L.sun[0], L.sun[1]);
    gl.uniform4f(s.u('uCrown'), ...L.crown);
    gl.uniform3f(s.u('uPivot'), L.pivot[0], L.pivot[1], L.rope);
    gl.uniform1f(s.u('uSwing'), sim.swing);
    gl.uniform2f(s.u('uWind'), sim.windPhase % 6283.18, sim.windStrength);
    gl.uniform4f(s.u('uDress'), sim.dress.leaf, sim.dress.bloom, sim.dress.fall, sim.dress.snow);
    gl.uniform1f(s.u('uRays'), raysIn * (1 - 0.35 * sim.weight('winter')) * (1 - sim.night));
    gl.uniform1f(s.u('uNight'), sim.night);
    gl.uniform1f(s.u('uLights'), sim.lights);
    gl.uniform4f(s.u('uShoot'), ...sim.shootNow());
    v3(s, 'uSkyTop', c.skyTop); v3(s, 'uSkyMid', c.skyMid); v3(s, 'uSkyLow', c.skyLow); v3(s, 'uFar', c.far);
    v3(s, 'uWater', c.water); v3(s, 'uLeafA', c.leafA); v3(s, 'uLeafB', c.leafB); v3(s, 'uGrassA', c.grassA);
    v3(s, 'uGrassB', c.grassB); v3(s, 'uLight', c.light); v3(s, 'uBark', c.bark); v3(s, 'uAccent', c.accent);
    sim.pack(pack);
    gl.uniform4fv(s.u('uP'), pack);
    gl.uniform4f(s.u('uFish'), ...sim.fishNow());
    gl.uniform4f(s.u('uBird'), ...sim.birdNow());
    rip.fill(0);
    sim.ripples.forEach((r, i) => rip.set([r.x, r.y, r.age, r.k], i * 4));
    gl.uniform4fv(s.u('uRip'), rip);
    gl.drawArrays(gl.TRIANGLES, 0, 3);

    // Pass two: the dots.
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.viewport(0, 0, canvas.width, canvas.height);
    gl.useProgram(dots.p);
    const d = dots;
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.uniform1i(d.u('uScene'), 0);
    gl.uniform2f(d.u('uGrid'), cols, rows);
    gl.uniform1f(d.u('uPitch'), pitch);
    gl.uniform1f(d.u('uIntro'), intro);
    gl.uniform2f(d.u('uFrom'), L.sun[0] / L.aspect + 0.5, L.sun[1]);
    gl.uniform3f(d.u('uBack'), ...back);
    gl.uniform2f(d.u('uRadius'), DOT_RADIUS.min, DOT_RADIUS.max);
    gl.uniform3f(d.u('uLook'), BLOOM, EXPOSURE, INTRO.sweep);
    gl.uniform2f(d.u('uIn'), INTRO.delay, INTRO.dot);
    gl.uniform3f(d.u('uPtr'), ptr.u, ptr.v, ptr.k);
    pulsePack.fill(-1);
    pulses.forEach((p, i) => pulsePack.set([p.u, p.v, p.age], i * 3));
    gl.uniform3fv(d.u('uPulse'), pulsePack);
    gl.uniform1f(d.u('uSleep'), sleepy);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  };

  // The corner readout, a few times a second (and the frame time, with ?perf).
  let hudOn = true, hudAt = 0, frames = 0, frameMs = 0, worst = 0;
  const writeHud = (now: number) => {
    if (!hud || !hudOn || now - hudAt < 250) return;
    const ms = frames ? frameMs / frames : 0;
    hud.textContent = sim.hud() + (perf && frames ? ` · ${ms.toFixed(1)}ms avg ${worst.toFixed(1)}ms max · ${cols}×${rows}` : '');
    hudAt = now; frames = 0; frameMs = 0; worst = 0;
  };

  if (still) {
    // A moment in early autumn, as if the scene had been running a while: leaves in the air and on the water.
    for (let i = 0; i < WARM * 30; i++) sim.step(1 / 30);
    sim.fish.on = false; sim.bird.on = false;
    sim.settle();
  }

  // The colours the scene is wearing, for the page around it.
  let tintAt = -1e9;
  const tint = (now: number) => {
    if (!onTint || now - tintAt < 180) return;
    tintAt = now;
    const c = sim.colors;
    onTint({ season: sim.season, at: sim.at, light: c.light, accent: c.accent, sky: c.skyMid, low: c.skyLow, night: sim.night, lights: sim.lights });
  };

  let raf = 0, last = 0, visible = true, onscreen = true, ready = false, dead = false;
  const frame = (now: number) => {
    raf = 0;
    if (!last) last = now;
    const dt = Math.min(1 / 20, (now - last) / 1000);
    if (perf && last !== now) { const ms = now - last; frameMs += ms; frames++; worst = Math.max(worst, ms); }
    last = now;
    sim.step(dt);
    intro += dt;
    ptr.k += ((ptr.on ? 1 : 0) - ptr.k) * Math.min(1, dt * 6);
    for (const p of pulses) p.age += dt;
    while (pulses.length && pulses[0].age > 2.6) pulses.shift();
    const full = INTRO.delay + INTRO.sweep + INTRO.dot + 0.2;
    raysIn = Math.min(1, Math.max(0, (intro - full + INTRO.rays * 0.6) / INTRO.rays));
    raysIn = raysIn * raysIn * (3 - 2 * raysIn);
    draw();
    writeHud(now);
    tint(now);
    schedule();
  };
  const schedule = () => { if (!raf && !dead && !still && visible && onscreen && ready) raf = requestAnimationFrame(frame); };
  const pause = () => { if (raf) cancelAnimationFrame(raf); raf = 0; last = 0; };

  const ro = new ResizeObserver(() => {
    if (dead || !resize()) return;
    if (still) { draw(); hud && (hud.textContent = sim.hud()); }
  });
  ro.observe(box);
  resize();

  const io = new IntersectionObserver(([e]) => { onscreen = e.isIntersecting; onscreen ? schedule() : pause(); }, { threshold: 0 });
  io.observe(box);
  const vis = () => { visible = document.visibilityState === 'visible'; visible ? schedule() : pause(); };
  document.addEventListener('visibilitychange', vis);
  const lost = (e: Event) => { e.preventDefault(); pause(); ready = false; };
  canvas.addEventListener('webglcontextlost', lost);

  // Warm up before the load-in: the first draw compiles the shaders for real on some GPUs, so it's done with every
  // dot still dark (intro 0) and the clock starts on the frame after, so the wave never starts with a hitch.
  draw();
  gl.finish();
  const warm = requestAnimationFrame(() => {
    if (dead) return;
    ready = true;
    onReady?.();
    if (still) { draw(); hud && (hud.textContent = sim.hud()); tint(performance.now()); } else schedule();
  });

  /** A still scene changes only when asked: draw it again now. */
  const redraw = () => { if (!still || !ready || dead) return; sim.settle(); draw(); hud && (hud.textContent = sim.hud()); tintAt = -1e9; tint(performance.now()); };
  /** From CSS pixels in the box to the grid's uv and the scene's units. */
  const where = (x: number, y: number) => {
    const r = box.getBoundingClientRect(), dpr = canvas.width / Math.max(1, r.width);
    const u = x / Math.max(1, r.width), v = ((r.height - y) * dpr) / pitch / rows;
    return { u, v, sx: (u - 0.5) * (cols / rows), sy: v };
  };

  return {
    destroy() {
      dead = true; cancelAnimationFrame(warm);
      pause(); ready = false; ro.disconnect(); io.disconnect();
      document.removeEventListener('visibilitychange', vis);
      canvas.removeEventListener('webglcontextlost', lost);
      // Free what this mount made, but keep the context: React can mount again on the same canvas (StrictMode does),
      // and a lost context can't come back.
      gl.deleteTexture(tex); gl.deleteFramebuffer(fbo); gl.deleteBuffer(quad);
      gl.deleteProgram(scene.p); gl.deleteProgram(dots.p);
    },
    showHud(on) { hudOn = on; if (on && hud) { hudAt = 0; hud.textContent = sim.hud(); } },
    scrub(at) {
      if (still) { if (at !== null) { sim.year = at * YEAR_SECONDS; redraw(); } return; }
      sim.target = at;
    },
    holiday(on) { sim.holiday = on; redraw(); },
    point(x, y, on) { const w = where(x, y); ptr.u = w.u; ptr.v = w.v; ptr.on = on && !still; },
    tap(x, y) {
      const w = where(x, y);
      if (!still) { if (pulses.length >= 3) pulses.shift(); pulses.push({ u: w.u, v: w.v, age: 0 }); }
      return sim.tap(w.sx, w.sy);
    },
    sleep(v) { sleepy = v; },
    at: () => sim.at,
  };
}
