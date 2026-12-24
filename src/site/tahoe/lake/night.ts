import { H, W } from './landscape';
import { fragment, NIGHT_RINGS, vertex } from './night.glsl';
import { waves } from './tiles';

/* The lake under the road, worked out per pixel like the one at the top of the page (shore.ts). It draws only the strip
   of the plate the water is in, and the scene lays the shores and the road over it. */

type Ring = { x: number; z: number; born: number; force: number; left?: number };
/** Seconds a ring lasts, how many can be out at once, and how long an older one takes to make room. */
const LIFE = 5, MOST = 16, LEAVE = .5, HORIZON = 622, MIDDLE = 793, LENS = 1140, EYE = 5.2;
/** The strip of the plate that's water, in plate pixels. */
export const STRIP = { top: 621, tall: 300 };

/** Where on the lake a point of the plate is, in metres. */
export function outOnLake(x: number, y: number) {
  const z = EYE * LENS / Math.max(2, y - HORIZON);
  return { x: (x - MIDDLE) / LENS * z, z };
}

export type Sight = {
  time: number;
  /** The strip's height in device pixels. */
  height: number;
  moon: readonly [x: number, y: number];
  /** From plate pixels to the near point's own. The two slide past each other. */
  point: readonly [scale: number, x: number, y: number];
};

export function createNight(range: HTMLCanvasElement, island: HTMLCanvasElement) {
  const canvas = document.createElement('canvas');
  const gl = canvas.getContext('webgl2', { alpha: false, antialias: false, depth: false, powerPreference: 'high-performance' });
  if (!gl) return;
  const program = gl.createProgram();
  for (const [type, source] of [[gl.VERTEX_SHADER, vertex], [gl.FRAGMENT_SHADER, fragment]] as const) {
    const shader = gl.createShader(type)!;
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    if (import.meta.env.DEV && !gl.getShaderParameter(shader, gl.COMPILE_STATUS)) console.warn('Tahoe night', gl.getShaderInfoLog(shader));
    gl.attachShader(program, shader);
    gl.deleteShader(shader);
  }
  gl.linkProgram(program);
  const later = gl.getExtension('KHR_parallel_shader_compile');
  let ready = false, over = false;
  const u: Record<string, WebGLUniformLocation | null> = {};

  const sharp = gl.getExtension('EXT_texture_filter_anisotropic');
  const textures = [0, 1, 2].map(unit => {
    const map = gl.createTexture()!;
    gl.activeTexture(gl.TEXTURE0 + unit);
    gl.bindTexture(gl.TEXTURE_2D, map);
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, unit > 0);
    if (unit) gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, unit === 1 ? range : island);
    else gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 256, 256, 0, gl.RGBA, gl.UNSIGNED_BYTE, waves().pixels);
    gl.generateMipmap(gl.TEXTURE_2D);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
    const wrap = unit ? gl.CLAMP_TO_EDGE : gl.REPEAT;
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, wrap);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, wrap);
    if (!unit && sharp) gl.texParameteri(gl.TEXTURE_2D, sharp.TEXTURE_MAX_ANISOTROPY_EXT, 8);
    return map;
  });

  /** Set up once the program has linked, which some browsers do off the main thread. */
  function link() {
    if (ready || over) return ready;
    if (later && !gl!.getProgramParameter(program, later.COMPLETION_STATUS_KHR)) return false;
    if (!gl!.getProgramParameter(program, gl!.LINK_STATUS)) { over = true; return false; }
    gl!.useProgram(program);
    for (const name of ['uStrip', 'uPoint', 'uMoon', 'uTime', 'uPixel', 'uRing', 'uRings']) u[name] = gl!.getUniformLocation(program, name);
    ['uWaves', 'uRange', 'uIsland'].forEach((name, unit) => gl!.uniform1i(gl!.getUniformLocation(program, name), unit));
    gl!.uniform4f(u.uStrip, 0, STRIP.top, W, STRIP.tall);
    return ready = true;
  }

  const rings: Ring[] = [], packed = new Float32Array(NIGHT_RINGS * 4);
  let clock = 0;
  return {
    /** Touches the water at a point of the plate. */
    touch(x: number, y: number, force: number) {
      // Nothing blinks out: the oldest ring over the limit fades while the new one opens.
      const staying = rings.filter(r => r.left === undefined);
      if (staying.length >= MOST) staying[0].left = clock;
      if (rings.length >= NIGHT_RINGS) rings.shift();
      rings.push({ ...outOnLake(x, y), born: clock, force });
    },
    /** Draws the strip, or gives nothing back until it can. */
    render({ time, height, moon, point }: Sight) {
      clock = time;
      if (!link() || gl.isContextLost()) return;
      const h = Math.max(1, Math.round(height)), w = Math.round(h * W / STRIP.tall);
      if (canvas.width !== w || canvas.height !== h) {
        canvas.width = w;
        canvas.height = h;
        gl.viewport(0, 0, w, h);
      }
      while (rings.length && (clock - rings[0].born > LIFE || clock - (rings[0].left ?? clock) > LEAVE)) rings.shift();
      rings.forEach((r, i) => packed.set([r.x, r.z, clock - r.born, r.force * Math.max(0, 1 - (clock - (r.left ?? clock)) / LEAVE)], i * 4));
      gl.uniform4fv(u.uRing, packed);
      gl.uniform1i(u.uRings, rings.length);
      gl.uniform3f(u.uPoint, ...point);
      gl.uniform2f(u.uMoon, ...moon);
      gl.uniform1f(u.uTime, time);
      // The grain is as fine as the plate's at its own size.
      gl.uniform1f(u.uPixel, STRIP.tall / h * 900 / H);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
      return canvas;
    },
    dispose() {
      over = true;
      textures.forEach(t => gl.deleteTexture(t));
      gl.deleteProgram(program);
      gl.getExtension('WEBGL_lose_context')?.loseContext();
    },
  };
}
