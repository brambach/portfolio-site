/* The print, drawn. One canvas, one fragment shader (shaders.ts), four plates and a table of inks.
   The caller owns the clock: it hands over an hour and this draws that hour. Nothing here animates the
   hour itself; the only things that move on their own are the slow ones (water, lamps, pine, cloud),
   and they stop when the print is off screen, the tab is hidden, or motion is turned down. */
import { FRAG, VERT } from './shaders';
import { bodies, lampLit, LAMPS, layoutFor, type Layout, type Rect } from './layout';
import { lightAt } from './sky';

export type Lake = {
  /** Draw this solar hour. */
  set(hs: number): void;
  /** Point at a lamp on the far shore, or -1 for none. */
  hot(i: number): void;
  /** Where the pointer is, -1..1 each way, for the small shift between plates. */
  lean(x: number, y: number): void;
  layout(): Layout;
  destroy(): void;
  ready: Promise<void>;
};

const PLATES = { uFar: '/plates/far.webp', uFarAux: '/plates/far-aux.png', uRoad: '/plates/road.webp', uCar: '/plates/car.webp', uPine: '/plates/pine.webp', uInks: '/plates/inks.png' };
const DEPTH = { far: .22, road: .62, car: .66, pine: 1 };
const MAX_PIXELS = 3.4e6;

export function createLake(canvas: HTMLCanvasElement, first: number, opts: { still?: boolean; onDraw?: (l: Layout) => void } = {}): Lake | null {
  const gl = canvas.getContext('webgl2', { antialias: false, alpha: false, powerPreference: 'low-power' });
  if (!gl) return null;
  const shader = (type: number, src: string) => {
    const s = gl.createShader(type)!; gl.shaderSource(s, src); gl.compileShader(s);
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s) ?? 'shader');
    return s;
  };
  let prog: WebGLProgram;
  try {
    prog = gl.createProgram()!;
    gl.attachShader(prog, shader(gl.VERTEX_SHADER, VERT)); gl.attachShader(prog, shader(gl.FRAGMENT_SHADER, FRAG));
    gl.linkProgram(prog);
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(prog) ?? 'link');
  } catch (e) { console.warn('The lake could not be drawn live, so the still print is shown.', e); return null; }
  gl.useProgram(prog);
  const buf = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, buf);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  const loc = gl.getAttribLocation(prog, 'p');
  gl.enableVertexAttribArray(loc); gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
  const u = (n: string) => gl.getUniformLocation(prog, n);
  const U = Object.fromEntries(['uRes', 'uPx', 'uT', 'uTop', 'uLow', 'uGlow', 'uDisc', 'uSun', 'uMoon', 'uDusk', 'uNight', 'uHorizon', 'uReveal', 'uStill',
    'uFarRect', 'uRoadRect', 'uCarRect', 'uPineRect', 'uLamps', 'uHot', 'uWind'].map(n => [n, u(n)]));

  let dead = false;
  const names = Object.keys(PLATES) as (keyof typeof PLATES)[];
  const ready = Promise.all(names.map((name, i) => new Promise<void>((done, fail) => {
    const img = new Image();
    img.decoding = 'async';
    img.onload = () => {
      if (dead) return done();
      const tex = gl.createTexture();
      gl.activeTexture(gl.TEXTURE0 + i); gl.bindTexture(gl.TEXTURE_2D, tex);
      gl.pixelStorei(gl.UNPACK_COLORSPACE_CONVERSION_WEBGL, gl.NONE);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, img);
      const table = name === 'uInks';
      if (!table) gl.generateMipmap(gl.TEXTURE_2D);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, table ? gl.LINEAR : gl.LINEAR_MIPMAP_LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      gl.uniform1i(u(name), i);
      done();
    };
    img.onerror = () => fail(new Error('missing plate ' + name));
    img.src = PLATES[name];
  }))).then(() => { loaded = true; revealAt = performance.now(); wake(); });

  let hs = first, hot = -1, loaded = false, revealAt = 0, raf = 0, dirty = true, seen = true, last = 0;
  let lx = 0, ly = 0, tx = 0, ty = 0;
  let lay = layoutFor(canvas.clientWidth || 1, canvas.clientHeight || 1), px = 1;
  const still = () => !!opts.still;

  function size() {
    const w = canvas.clientWidth, h = canvas.clientHeight;
    if (!w || !h) return;
    px = Math.min(window.devicePixelRatio || 1, 2);
    px = Math.min(px, Math.sqrt(MAX_PIXELS / (w * h)));
    const W = Math.round(w * px), H = Math.round(h * px);
    if (canvas.width !== W || canvas.height !== H) { canvas.width = W; canvas.height = H; gl!.viewport(0, 0, W, H); }
    lay = layoutFor(w, h);
    dirty = true; wake();
  }
  const shift = (r: Rect, depth: number): Rect => [r[0] - lx * depth * 9 / canvas.clientWidth, r[1] - ly * depth * 4 / canvas.clientHeight, r[2], r[3]];

  function draw(now: number) {
    const light = lightAt(hs), b = bodies(lay, light);
    const reveal = still() ? 1 : Math.min(1, (now - revealAt) / 1500);
    const eased = 1 - Math.pow(1 - reveal, 3);
    gl!.uniform2f(U.uRes, canvas.width, canvas.height);
    gl!.uniform1f(U.uPx, px);
    gl!.uniform1f(U.uT, still() ? 40 : now / 1000);
    gl!.uniform3fv(U.uTop, light.top); gl!.uniform3fv(U.uLow, light.low); gl!.uniform3fv(U.uGlow, light.glow); gl!.uniform3fv(U.uDisc, light.disc);
    gl!.uniform4fv(U.uSun, b.sun); gl!.uniform4fv(U.uMoon, b.moon);
    gl!.uniform1f(U.uDusk, light.dusk); gl!.uniform1f(U.uNight, light.night);
    gl!.uniform1f(U.uHorizon, lay.horizon);
    gl!.uniform1f(U.uReveal, eased); gl!.uniform1f(U.uStill, still() ? 1 : 0);
    gl!.uniform4fv(U.uFarRect, shift(lay.far, DEPTH.far)); gl!.uniform4fv(U.uRoadRect, shift(lay.road, DEPTH.road));
    gl!.uniform4fv(U.uCarRect, shift(lay.car, DEPTH.car)); gl!.uniform4fv(U.uPineRect, shift(lay.pine, DEPTH.pine));
    gl!.uniform3fv(U.uLamps, LAMPS.flatMap(([x, y], i) => [x, y, lampLit(i, light.night)]));
    gl!.uniform1f(U.uHot, hot);
    gl!.uniform1f(U.uWind, .55 + .45 * Math.sin(now / 5200) * Math.sin(now / 1900));
    gl!.drawArrays(gl!.TRIANGLES, 0, 3);
    opts.onDraw?.(lay);
    return reveal < 1;
  }

  function frame(now: number) {
    raf = 0;
    if (dead || !loaded) return;
    const moving = Math.abs(tx - lx) + Math.abs(ty - ly) > .002;
    if (moving) { lx += (tx - lx) * .08; ly += (ty - ly) * .08; }
    // The slow things only need thirty frames a second. Anything the hand is doing gets every frame.
    if (dirty || moving || now - last > 32) { last = now; const more = draw(now); dirty = more; }
    if (seen && !document.hidden && (!still() || dirty || moving)) raf = requestAnimationFrame(frame);
  }
  function wake() { if (!raf && !dead && loaded) raf = requestAnimationFrame(frame); }

  const ro = new ResizeObserver(size); ro.observe(canvas);
  const io = new IntersectionObserver(e => { seen = e[0].isIntersecting; if (seen) wake(); }); io.observe(canvas);
  const vis = () => wake();
  document.addEventListener('visibilitychange', vis);
  const lost = (e: Event) => { e.preventDefault(); dead = true; canvas.dispatchEvent(new CustomEvent('lake:lost')); };
  canvas.addEventListener('webglcontextlost', lost);
  size();

  return {
    set(h) { if (h !== hs) { hs = h; dirty = true; wake(); } },
    hot(i) { if (i !== hot) { hot = i; dirty = true; wake(); } },
    lean(x, y) { tx = x; ty = y; wake(); },
    layout: () => lay,
    destroy() {
      dead = true; cancelAnimationFrame(raf); ro.disconnect(); io.disconnect();
      document.removeEventListener('visibilitychange', vis); canvas.removeEventListener('webglcontextlost', lost);
      // The context is left alive: React's strict mode mounts twice in development, and the second mount is
      // handed this same context back. The browser frees it with the canvas.
      gl.deleteProgram(prog); gl.deleteBuffer(buf);
    },
    ready,
  };
}
