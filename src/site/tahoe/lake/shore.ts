import { clamp, finePointer, soft } from '../../avenue/feel';
import { splash } from '../soundscape';
import { fragment, MOST_RINGS, vertex } from './shore.glsl';
import { bed, caustics, waves } from './tiles';

/* The lake at the top of the page, from the edge of the water. The Sierra, the pine and the granite are cut from the
   painted plate (scripts/cut-shore.py). All of the water is worked out per pixel: what it mirrors, what you can see
   through it, and the light on the bottom. It comes up onto the page's own paper, so the page is the beach.

   Two compositions, a wide one and a tall one, each with a still of its own (scripts/shore-still.mjs) that stands in
   until the first frame, or for good without WebGL or with reduced motion. */

export type Shape = {
  /** The plate's width, when its height is 1. The window shows its right hand end, and all of its height if it can. */
  across: number;
  horizon: number; shore: number;
  sun: readonly [x: number, y: number];
  /** Where the bank's bottom right corner is, and how many pixels of it fit in the plate's height. */
  pine: readonly [x: number, y: number]; tree: number;
  /** The same for the range. */
  range: number;
  lens: number;
  /** Where you're standing. It stays put whatever the window's shape, so the live lake always lines up with its still. */
  centre: number;
};
const EYE = 1.75;
export const SHAPES: Record<'wide' | 'tall', Shape> = {
  wide: { across: 2.1, horizon: .57, shore: .95, sun: [1.63, .345], pine: [2.1, .965], tree: 1060, range: 968, lens: 1.15, centre: 1.3 },
  tall: { across: .82, horizon: .565, shore: .955, sun: [.60, .435], pine: [.90, .955], tree: 1500, range: 1560, lens: 1.05, centre: .59 },
};
/** Windows this narrow for their height, or narrower, get the tall one. The picture element in Hero.tsx says the same. */
export const shapeFor = (width: number, height: number) => width / height <= .8201 ? SHAPES.tall : SHAPES.wide;

/** The part of the plate a window shows. Held to the bottom right, where the shore and the bank are. */
export function crop(width: number, height: number, shape: Shape) {
  const w = Math.min(shape.across, width / height), h = Math.min(1, shape.across * height / width);
  return [shape.across - w, 1 - h, w, h] as const;
}

/** How far down the page the evening has got: 0 at the top, 1 once the lake has gone by. */
export type Hour = { horizon: number; eye: number; sun: readonly [x: number, y: number]; dusk: number };

/** You sit down at the water as you scroll. The horizon drops toward the shore while the shore stays where it is, so the
 *  eye has to come down with it, and everything on the lake keeps its place in between. The sun drops faster than the
 *  range does, and goes behind it. */
export function hourAt(gone: number, shape: Shape): Hour {
  const p = clamp(gone), low = .085 * soft(p / .9) + .02 * p;
  const horizon = shape.horizon + low;
  return {
    horizon, dusk: soft((p - .04) / .56),
    eye: EYE * (shape.shore - horizon) / (shape.shore - shape.horizon),
    sun: [shape.sun[0], shape.sun[1] + low + .20 * soft((p + .10) / .64) - .20 * soft(.10 / .64)],
  };
}

/** Where on the lake a point of the plate is, in metres, or null if it isn't water. */
export function onWater(x: number, y: number, shape: Shape, { horizon, eye } = hourAt(0, shape)) {
  const down = y - horizon;
  if (down < .004 || y > shape.shore + .01) return null;
  const away = eye * shape.lens / down;
  return { x: (x - shape.centre) / shape.lens * away, z: away };
}

type Ring = { x: number; z: number; born: number; force: number };
const LIFE = 5;

async function picture(src: string) {
  const image = new Image();
  image.src = src;
  await image.decode();
  return image;
}

function build(gl: WebGL2RenderingContext) {
  const program = gl.createProgram()!;
  for (const [type, source] of [[gl.VERTEX_SHADER, vertex], [gl.FRAGMENT_SHADER, fragment]] as const) {
    const shader = gl.createShader(type)!;
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    if (import.meta.env.DEV && !gl.getShaderParameter(shader, gl.COMPILE_STATUS)) console.warn('Tahoe shore', gl.getShaderInfoLog(shader));
    gl.attachShader(program, shader);
    gl.deleteShader(shader);
  }
  gl.linkProgram(program);
  return program;
}

/** Starts the water. Calls `ready` once the first frame is down, and `lost` if the browser takes the context away. */
export async function mountShore(root: HTMLElement, canvas: HTMLCanvasElement, signal: AbortSignal, ready: () => void, lost: () => void) {
  const gl = canvas.getContext('webgl2', { alpha: false, antialias: false, depth: false, powerPreference: 'high-performance' });
  if (!gl) return;
  // Compiled off the main thread where the browser can, while the painted layers come down.
  const later = gl.getExtension('KHR_parallel_shader_compile');
  const program = build(gl);
  const [sierra, granite] = await Promise.all([picture('/tahoe/sierra.webp'), picture('/tahoe/granite.webp')]);
  while (later && !signal.aborted && !gl.getProgramParameter(program, later.COMPLETION_STATUS_KHR)) await new Promise(r => setTimeout(r, 16));
  if (signal.aborted || !gl.getProgramParameter(program, gl.LINK_STATUS)) return;
  gl.useProgram(program);

  const sharp = gl.getExtension('EXT_texture_filter_anisotropic');
  const textures: WebGLTexture[] = [];
  function texture(name: string, repeat: boolean, upload: () => void) {
    const unit = textures.length, map = gl!.createTexture()!;
    textures.push(map);
    gl!.activeTexture(gl!.TEXTURE0 + unit);
    gl!.bindTexture(gl!.TEXTURE_2D, map);
    upload();
    gl!.generateMipmap(gl!.TEXTURE_2D);
    gl!.texParameteri(gl!.TEXTURE_2D, gl!.TEXTURE_MIN_FILTER, gl!.LINEAR_MIPMAP_LINEAR);
    const wrap = repeat ? gl!.REPEAT : gl!.CLAMP_TO_EDGE;
    gl!.texParameteri(gl!.TEXTURE_2D, gl!.TEXTURE_WRAP_S, wrap);
    gl!.texParameteri(gl!.TEXTURE_2D, gl!.TEXTURE_WRAP_T, wrap);
    if (repeat && sharp) gl!.texParameteri(gl!.TEXTURE_2D, sharp.TEXTURE_MAX_ANISOTROPY_EXT, 8);
    gl!.uniform1i(gl!.getUniformLocation(program, name), unit);
  }
  const breathe = () => new Promise(r => setTimeout(r));
  const swell = waves();
  texture('uWaves', true, () => gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 256, 256, 0, gl.RGBA, gl.UNSIGNED_BYTE, swell.pixels));
  await breathe();
  const net = caustics(swell);
  texture('uLight', true, () => gl.texImage2D(gl.TEXTURE_2D, 0, gl.R8, 256, 256, 0, gl.RED, gl.UNSIGNED_BYTE, net));
  await breathe();
  const grid = finePointer() ? 1024 : 512, stones = bed(grid);
  texture('uBed', true, () => gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, grid, grid, 0, gl.RGBA, gl.UNSIGNED_BYTE, stones));
  await breathe();
  if (signal.aborted) return;
  gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
  texture('uSierra', false, () => gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, sierra));
  texture('uGranite', false, () => gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, granite));

  const u = Object.fromEntries(['uCrop', 'uSun', 'uPine', 'uTime', 'uHorizon', 'uShore', 'uCentre', 'uEye', 'uLens', 'uRight', 'uRange', 'uTree', 'uPixel', 'uRing', 'uRings', 'uDusk']
    .map(name => [name, gl.getUniformLocation(program, name)]));
  const rings: Ring[] = [], packed = new Float32Array(MOST_RINGS * 4);
  let shape = SHAPES.wide, view = crop(1, 1, shape), hour = hourAt(0, shape), gone = 0, tall = 1;
  // The still is taken at this same moment, so nothing jumps when the water takes over from it.
  let clock = 20, last = 0, raf = 0, visible = true, budget = 2_600_000, slow = 0, over = false, dipped = '';

  function resize() {
    const w = canvas.clientWidth, h = canvas.clientHeight;
    if (!w || !h) return;
    shape = shapeFor(w, h);
    tall = h;
    view = crop(w, h, shape);
    const scale = Math.min(devicePixelRatio, 2, Math.sqrt(budget / (w * h)));
    canvas.width = Math.round(w * scale);
    canvas.height = Math.round(h * scale);
    gl!.viewport(0, 0, canvas.width, canvas.height);
    gl!.uniform4f(u.uCrop, ...view);
    gl!.uniform2f(u.uPine, ...shape.pine);
    gl!.uniform1f(u.uShore, shape.shore);
    gl!.uniform1f(u.uCentre, shape.centre);
    gl!.uniform1f(u.uLens, shape.lens);
    gl!.uniform1f(u.uRight, shape.across);
    gl!.uniform1f(u.uRange, shape.range);
    gl!.uniform1f(u.uTree, shape.tree);
    gl!.uniform1f(u.uPixel, view[3] / canvas.height);
    draw();
  }
  function draw() {
    hour = hourAt(gone, shape);
    gl!.uniform2f(u.uSun, ...hour.sun);
    gl!.uniform1f(u.uHorizon, hour.horizon);
    gl!.uniform1f(u.uEye, hour.eye);
    gl!.uniform1f(u.uDusk, hour.dusk);
    // The name goes down behind the same range, so its mask moves in the same frame.
    const dip = ((hour.horizon - shape.horizon) / view[3] * tall).toFixed(1);
    root.toggleAttribute('data-setting', window.scrollY > window.innerHeight * .14);
    if (dip !== dipped) root.style.setProperty('--dip', `${dipped = dip}px`);
    while (rings.length && clock - rings[0].born > LIFE) rings.shift();
    rings.forEach((r, i) => packed.set([r.x, r.z, clock - r.born, r.force], i * 4));
    gl!.uniform4fv(u.uRing, packed);
    gl!.uniform1i(u.uRings, rings.length);
    gl!.uniform1f(u.uTime, clock);
    gl!.drawArrays(gl!.TRIANGLES, 0, 3);
  }
  function frame(now: number) {
    raf = requestAnimationFrame(frame);
    const gap = last ? now - last : 16;
    last = now;
    clock += Math.min(gap, 50) / 1000;
    // The hero is the top of the page, so the scroll is how much of it has gone. It trails by a couple of frames.
    const aim = clamp(window.scrollY / tall);
    gone = Math.abs(aim - gone) < .0004 ? aim : gone + (aim - gone) * (1 - Math.exp(-Math.min(gap, 50) / 55));
    // If frames keep coming late, draw a little softer rather than a little slower.
    if (gap < 120) slow = slow * .95 + gap * .05;
    if (slow > 24 && budget > 600_000) { budget *= .65; slow = 0; resize(); return; }
    draw();
  }
  function schedule() {
    cancelAnimationFrame(raf);
    last = slow = 0;
    if (visible && !document.hidden && !over) raf = requestAnimationFrame(frame);
  }

  function touch(e: PointerEvent, force: number) {
    const box = canvas.getBoundingClientRect();
    const x = view[0] + (e.clientX - box.left) / box.width * view[2], y = view[1] + (e.clientY - box.top) / box.height * view[3];
    // The bank is in front of the lake there.
    if ((x - shape.pine[0]) * shape.tree > -258 && (y - shape.pine[1]) * shape.tree < 0) return false;
    const spot = onWater(x, y, shape, hour);
    if (!spot) return false;
    if (rings.length >= MOST_RINGS) rings.shift();
    // Far out a ring has to be bigger to be seen at all.
    rings.push({ ...spot, born: clock, force: force * clamp(spot.z / 9, .8, 2.2) });
    return true;
  }
  let trail = { x: 0, y: 0, at: 0 };
  function move(e: PointerEvent) {
    if (e.pointerType !== 'mouse') return;
    const far = Math.hypot(e.clientX - trail.x, e.clientY - trail.y);
    if (far < 26 || e.timeStamp - trail.at < 70) return;
    trail = { x: e.clientX, y: e.clientY, at: e.timeStamp };
    touch(e, clamp(far / 260, .10, .26));
  }
  let down: PointerEvent | null = null;
  const press = (e: PointerEvent) => { down = e.isPrimary && !(e.target as Element).closest('a,button') ? e : null; };
  function lift(e: PointerEvent) {
    // A tap, not the start of a scroll.
    if (down && Math.hypot(e.clientX - down.clientX, e.clientY - down.clientY) < 9 && touch(e, .85)) splash();
    down = null;
  }
  const size = new ResizeObserver(resize);
  const watch = new IntersectionObserver(([entry]) => { visible = entry.isIntersecting; schedule(); });
  const options = { signal };
  root.addEventListener('pointermove', move, options);
  root.addEventListener('pointerdown', press, options);
  root.addEventListener('pointerup', lift, options);
  root.addEventListener('pointercancel', () => { down = null; }, options);
  document.addEventListener('visibilitychange', schedule, options);
  canvas.addEventListener('webglcontextlost', e => { e.preventDefault(); over = true; schedule(); lost(); }, options);
  signal.addEventListener('abort', () => {
    over = true;
    cancelAnimationFrame(raf);
    size.disconnect();
    watch.disconnect();
    textures.forEach(t => gl.deleteTexture(t));
    gl.deleteProgram(program);
    root.style.removeProperty('--dip');
    root.removeAttribute('data-setting');
  });
  // A visit that opens part way down starts at that hour.
  gone = clamp(window.scrollY / Math.max(1, canvas.clientHeight));
  resize();
  size.observe(canvas);
  watch.observe(root);
  ready();
}
