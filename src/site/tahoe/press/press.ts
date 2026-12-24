import INKS from './inks.json';

/* The press. Each project's print is one flat lossless picture (scripts/cut-prints.py), and this takes it apart into its
   inks and lays them down again in order, darks first and lights last.

   Each plate has a depth map beside it (scripts/depth-prints.py), and the sheet is a window onto it: far things lag
   behind the page as it scrolls, near ones keep up, and the picture goes down back to front the first time it's reached.

   All four sheets share one WebGL context and copy the result into their own 2D canvas. The plate is kept as a map of
   which ink is where, so an edge is found again at the screen's own resolution and stays cut at any size. */

export type Print = keyof typeof INKS;
type Spec = { ground: number; type: string; inks: string[]; pulls: [ink: number, over: number[]][] };
export const prints = INKS as unknown as Record<Print, Spec>;
export const plate = (id: Print) => `/tahoe/prints/${id}.webp`;
export const depth = (id: Print) => `/tahoe/prints/${id}-depth.webp`;
/** The depth that stays put on the sheet while the rest slides past it, 0 far to 1 near. */
export const PIVOT = .72;

const MOST = 9;
const SCENES: Record<Print, number> = { 'ai-teammate': 0, dervo: 1, psyche: 2, trace: 3 };

export type View = {
  /** The canvas, in device pixels, and the sheet it shows, in CSS pixels. */
  width: number; height: number; across: number; down: number;
  /** The part of the plate that's on the sheet, 0 to 1. */
  crop: readonly [x: number, y: number, w: number, h: number];
  time: number;
  /** Where the light rakes from. */
  rake: readonly [x: number, y: number];
  /** The pointer on the sheet, or something far off it. */
  hand: readonly [x: number, y: number];
  /** How far you've leaned, in plates. The far side of the picture moves by most of it, the pivot by none. */
  lean: readonly [x: number, y: number];
  /** How much of the picture is down, from the back forward, 0 to 1. */
  printed: number;
};

const vertex = `#version 300 es
out vec2 at;
void main() {
  vec2 p = vec2((gl_VertexID << 1) & 2,gl_VertexID & 2);
  at = vec2(p.x,1.-p.y);
  gl_Position = vec4(p*2.-1.,0.,1.);
}`;

// Every ink has its own red value, so red alone says which one a texel is.
const sorting = `#version 300 es
precision highp float;
precision highp int;
uniform sampler2D uSheet;
uniform int uReds[${MOST}];
uniform int uInks;
out vec4 label;
void main() {
  int red = int(texelFetch(uSheet,ivec2(gl_FragCoord.xy),0).r*255.+.5);
  int best = 0, off = 999;
  for (int i=0;i<uInks;i++) {
    int d = abs(red-uReds[i]);
    if (d < off) { off = d; best = i; }
  }
  label = vec4(float(best)/255.,0.,0.,1.);
}`;

const printing = `#version 300 es
precision highp float;
precision highp int;
in vec2 at;
out vec4 pixel;
uniform sampler2D uPlate, uNoise, uDepth;
uniform vec2 uGrid, uSize, uRake, uHand, uLean;
uniform vec4 uCrop;
uniform vec3 uInk[${MOST}];
uniform int uSet[${MOST}];
uniform float uStep, uTime, uPrinted;
uniform int uPulls, uScene, uGround;

// Four fields of value noise for one fetch.
vec4 grain(vec2 p) {
  vec2 i = floor(p), f = p-i;
  return textureLod(uNoise,(i+f*f*(3.-2.*f)+.5)/256.,0.);
}
float noise(vec2 p) { return grain(p).x; }

// Only what would move in the picture moves. Wind in the field, swell in the sea.
vec2 alive(vec2 q) {
  if (uScene == 0) {
    float low = smoothstep(.60,1.02,q.y);
    float gust = sin(uTime*1.25+q.x*6.3)+.55*sin(uTime*2.3+q.x*15.+1.7);
    q.x += .0042*low*low*gust*(.55+.45*sin(uTime*.31+q.x*2.));
  } else if (uScene == 3) {
    float sea = smoothstep(.30,.52,q.y+.32*smoothstep(.45,.75,q.x));
    vec4 a = grain(q*vec2(5.,7.)+vec2(uTime*.23,3.)), b = grain(q*vec2(6.,5.)+vec2(7.,-uTime*.27));
    q += (vec2(a.x,b.y)-.5)*vec2(.0085,.0105)*sea;
  }
  return q;
}

float deep(vec2 q) { return textureLod(uDepth,clamp(q,0.,1.),0.).r; }

// Look into the picture: walk back from the near side until something's in the way.
vec2 into(vec2 q, out float d) {
  const int steps = 12;
  float before = 1.;
  d = 1.;
  for (int i=0;i<=steps;i++) {
    d = 1.-float(i)/float(steps);
    if (deep(q+uLean*(d-${PIVOT.toFixed(2)})) >= d) break;
    before = d;
  }
  // Then halve the gap a few times to find the edge of it.
  for (int i=0;i<4;i++) {
    float mid = (d+before)*.5;
    if (deep(q+uLean*(mid-${PIVOT.toFixed(2)})) >= mid) d = mid; else before = mid;
  }
  return q+uLean*(d-${PIVOT.toFixed(2)});
}

// The share of each ink around a point of the plate, on a cubic B-spline. Halfway between two inks is the cut between
// them, so the line comes out smooth however far the sheet is blown up.
void around(vec2 uv, out float share[${MOST}]) {
  for (int i=0;i<${MOST};i++) share[i] = 0.;
  float s = max(1.,uStep*.9);
  vec2 p = uv*uGrid/s-.5, b = floor(p), f = p-b, g = 1.-f;
  vec2 w[4];
  w[0] = g*g*g/6.;
  w[1] = (4.-6.*f*f+3.*f*f*f)/6.;
  w[2] = (4.-6.*g*g+3.*g*g*g)/6.;
  w[3] = f*f*f/6.;
  for (int y=0;y<4;y++) for (int x=0;x<4;x++) {
    // Above the plate there's only the sheet's own color, so a sky can be as tall as its lettering needs.
    vec2 c = (b+vec2(x-1,y-1)+.5)*s;
    int ink = c.y < 0. ? uGround : int(texelFetch(uPlate,ivec2(clamp(c,vec2(0.),uGrid-1.)),0).r*255.+.5);
    share[ink] += w[x].x*w[y].y;
  }
}

void main() {
  vec2 css = at*uSize;
  float d;
  vec2 q = alive(into(uCrop.xy+at*uCrop.zw,d));

  float share_[${MOST}];
  around(q,share_);

  float span = max(1.,uStep*.9);
  float soft = clamp(.36*uStep/span+.05,.07,.46);
  vec4 bite0 = grain(css*.85), bite1 = grain(css*.85+vec2(91.,37.));
  vec3 color = uInk[0];
  float body = 0.;
  for (int k=1;k<=uPulls;k++) {
    float share = 0.;
    for (int i=0;i<${MOST};i++) if (((uSet[k]>>i)&1) == 1) share += share_[i];
    share += ((k > 4 ? bite1[(k-1)&3] : bite0[(k-1)&3])-.5)*.085;
    float ink = smoothstep(.5-soft,.5+soft,share);
    vec3 tint = uInk[k];
    if (uScene == 2 && k >= uPulls-1 && q.y > .34) {
      // Lamps gutter, and turn up for a hand held near them.
      float flame = noise(q*vec2(31.,22.)+vec2(uTime*.55,-uTime*.4));
      float near = exp(-dot(css-uHand,css-uHand)/9800.);
      tint *= .88+.20*flame+.24*near;
    }
    // Back to front, with a ragged edge where the ink is still going down.
    ink *= smoothstep(-.03,.03,uPrinted*1.36-.10-d*.78-float(k)*.035-(bite1.w-.5)*.16);
    color = mix(color,tint,ink);
    body += ink;
    // Fog comes in behind the near trees: after the hills go down, before the pines do. It's cut like everything else.
    if (uScene == 1 && k == 2) {
      vec2 p = q*vec2(3.1,8.6)+vec2(-uTime*.030,q.x*1.6);
      float bank = noise(p)*.58+noise(p*2.3+4.7)*.29+noise(p*5.1+62.1)*.13;
      float low = smoothstep(.22,.42,q.y)*(1.-smoothstep(.66,.90,q.y));
      float fog = smoothstep(.570,.580,bank-.30*(1.-low));
      color = mix(color,uInk[0],fog*.55);
    }
  }

  // Ink has a thickness. Low light finds the edge of every layer.
  vec2 ridge = vec2(dFdx(body),-dFdy(body));
  color += clamp(dot(ridge,uRake),-1.2,1.2)*.052;

  // Cotton paper: a fine tooth, ink that went on a shade uneven, and the odd spot it missed.
  vec4 near = grain(css*1.2), far = grain(css*2.9+17.), wide = grain(css*.013+4.), mid = grain(css*.055);
  color *= 1.+(near.x*.6+far.x*.4-.5)*.075+(wide.x*.6+mid.x*.4-.5)*.055;
  float missed = smoothstep(.79,.93,grain(css*.47+vec2(31.,7.)).y)*smoothstep(.52,.82,near.z);
  color = mix(color,uInk[0]*1.05,missed*.30*min(1.,body));

  color += (texelFetch(uNoise,ivec2(gl_FragCoord.xy)&255,0).w-.5)/255.;
  pixel = vec4(color,1.);
}`;

const rgb = (ink: string) => [1, 3, 5].map(i => parseInt(ink.slice(i, i + 2), 16));

function build(gl: WebGL2RenderingContext, fragment: string) {
  const program = gl.createProgram();
  if (!program) return;
  for (const [type, source] of [[gl.VERTEX_SHADER, vertex], [gl.FRAGMENT_SHADER, fragment]] as const) {
    const shader = gl.createShader(type);
    if (!shader) return;
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    gl.attachShader(program, shader);
    gl.deleteShader(shader);
  }
  gl.linkProgram(program);
  if (gl.getProgramParameter(program, gl.LINK_STATUS)) return program;
  console.warn('Tahoe press', gl.getProgramInfoLog(program));
  gl.deleteProgram(program);
}

function createPress() {
  const canvas = document.createElement('canvas');
  const gl = canvas.getContext('webgl2', { alpha: false, antialias: false, depth: false });
  if (!gl) return;
  const sort = build(gl, sorting), print = build(gl, printing);
  if (!sort || !print) return;
  const at = (program: WebGLProgram, names: string[]) =>
    Object.fromEntries(names.map(name => [name, gl.getUniformLocation(program, name)]));
  const s = at(sort, ['uSheet', 'uReds', 'uInks']);
  const u = at(print, ['uPlate', 'uGrid', 'uSize', 'uRake', 'uHand', 'uCrop', 'uInk', 'uSet', 'uStep', 'uTime', 'uPulls', 'uScene', 'uNoise', 'uGround', 'uDepth', 'uLean', 'uPrinted']);
  // The same paper every visit.
  let seed = 7;
  const speckle = Uint8Array.from({ length: 256 * 256 * 4 }, () => (seed = Math.imul(seed ^ seed >>> 15, 0x2c1b3c6d) + 0x9e3779b9 | 0) >>> 24);
  const noise = gl.createTexture();
  gl.activeTexture(gl.TEXTURE1);
  gl.bindTexture(gl.TEXTURE_2D, noise);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 256, 256, 0, gl.RGBA, gl.UNSIGNED_BYTE, speckle);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
  gl.activeTexture(gl.TEXTURE0);
  const plates = new Map<Print, { map: WebGLTexture; far: WebGLTexture; w: number; h: number }>();
  const loading = new Map<Print, Promise<void>>();
  let lost = false;
  canvas.addEventListener('webglcontextlost', () => { lost = true; });

  function texture() {
    const map = gl!.createTexture()!;
    gl!.bindTexture(gl!.TEXTURE_2D, map);
    for (const [key, value] of [[gl!.TEXTURE_MIN_FILTER, gl!.NEAREST], [gl!.TEXTURE_MAG_FILTER, gl!.NEAREST],
      [gl!.TEXTURE_WRAP_S, gl!.CLAMP_TO_EDGE], [gl!.TEXTURE_WRAP_T, gl!.CLAMP_TO_EDGE]] as const) gl!.texParameteri(gl!.TEXTURE_2D, key, value);
    return map;
  }

  /** Sorts a print into a map of its inks, one byte a texel, and lets the picture go. */
  async function load(id: Print) {
    const [sheet, away] = await Promise.all([plate(id), depth(id)].map(async src => {
      const response = await fetch(src);
      if (!response.ok) throw new Error(`No plate at ${src}`);
      return createImageBitmap(await response.blob(), { colorSpaceConversion: 'none', premultiplyAlpha: 'none' });
    }));
    try {
      if (lost || !gl) throw new Error('The press is gone');
      const { width: w, height: h } = sheet;
      const inks = prints[id].inks;
      const source = texture();
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, sheet);
      const map = texture();
      gl.texStorage2D(gl.TEXTURE_2D, 1, gl.R8, w, h);
      const frame = gl.createFramebuffer();
      gl.bindFramebuffer(gl.FRAMEBUFFER, frame);
      gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, map, 0);
      gl.viewport(0, 0, w, h);
      gl.useProgram(sort!);
      gl.bindTexture(gl.TEXTURE_2D, source);
      gl.uniform1i(s.uSheet, 0);
      const reds = new Int32Array(MOST).fill(9999);
      inks.forEach((ink, i) => { reds[i] = rgb(ink)[0]; });
      gl.uniform1iv(s.uReds, reds);
      gl.uniform1i(s.uInks, inks.length);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      gl.deleteFramebuffer(frame);
      gl.deleteTexture(source);
      const far = texture();
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.R8, gl.RED, gl.UNSIGNED_BYTE, away);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
      plates.set(id, { map, far, w, h });
    } finally { sheet.close(); away.close(); }
  }

  const colors = new Float32Array(MOST * 3), sets = new Int32Array(MOST);
  return {
    load(id: Print) {
      if (!loading.has(id)) loading.set(id, load(id).catch(error => { loading.delete(id); throw error; }));
      return loading.get(id)!;
    },
    /** Prints onto a sheet's canvas. False once the context is gone, and the sheet shows its picture instead. */
    draw(to: CanvasRenderingContext2D, id: Print, view: View) {
      const p = plates.get(id);
      if (!p || lost || gl.isContextLost()) return false;
      const { width: w, height: h } = view;
      if (canvas.width < w || canvas.height < h) {
        canvas.width = Math.max(canvas.width, w);
        canvas.height = Math.max(canvas.height, h);
      }
      const { ground, inks, pulls } = prints[id];
      colors.set(rgb(inks[ground]).map(v => v / 255), 0);
      pulls.forEach(([ink, over], i) => {
        colors.set(rgb(inks[ink]).map(v => v / 255), (i + 1) * 3);
        sets[i + 1] = over.reduce((bits, label) => bits | 1 << label, 0);
      });
      // From the top of the buffer, so a smaller sheet can use a bigger one's.
      gl.viewport(0, canvas.height - h, w, h);
      gl.useProgram(print);
      gl.activeTexture(gl.TEXTURE2);
      gl.bindTexture(gl.TEXTURE_2D, p.far);
      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, p.map);
      gl.uniform1i(u.uPlate, 0);
      gl.uniform1i(u.uDepth, 2);
      gl.uniform2f(u.uLean, view.lean[0], view.lean[1]);
      gl.uniform1f(u.uPrinted, view.printed);
      gl.uniform1i(u.uNoise, 1);
      gl.uniform1i(u.uGround, ground);
      gl.uniform2f(u.uGrid, p.w, p.h);
      gl.uniform2f(u.uSize, view.across, view.down);
      gl.uniform2f(u.uRake, view.rake[0], view.rake[1]);
      gl.uniform2f(u.uHand, view.hand[0], view.hand[1]);
      gl.uniform4f(u.uCrop, ...view.crop);
      gl.uniform3fv(u.uInk, colors);
      gl.uniform1iv(u.uSet, sets);
      gl.uniform1f(u.uStep, view.crop[2] * p.w / w);
      gl.uniform1f(u.uTime, view.time);
      gl.uniform1i(u.uPulls, pulls.length);
      gl.uniform1i(u.uScene, SCENES[id]);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
      to.drawImage(canvas, 0, 0, w, h, 0, 0, w, h);
      return true;
    },
    dispose() {
      lost = true;
      gl.getExtension('WEBGL_lose_context')?.loseContext();
    },
  };
}

export type Press = NonNullable<ReturnType<typeof createPress>>;
let press: Press | undefined, hands = 0, closing = 0;

/** The one press, started by the first sheet that needs it and shut down after the last one goes. */
export function takePress() {
  clearTimeout(closing);
  press ??= createPress();
  if (press) hands++;
  return press;
}
export function leavePress() {
  if (--hands > 0) return;
  // Strict Mode and a trip to a project page both let go for a moment.
  closing = window.setTimeout(() => {
    press?.dispose();
    press = undefined;
  }, 1500);
}
