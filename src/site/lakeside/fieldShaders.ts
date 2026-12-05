import { DITHER_LEVELS } from './config';
import { COMMON, SCENE_LIB } from './shaders';

/* The field: the whole home page as one panel of dots (field.ts). Three passes.

   FIELD draws the page once per dot into a small texture, a band of rows a little taller than the screen. A dot works
   out where it sits on the page and draws what's there: the lakeside at the top (the hero's box), the night air down
   the middle with the season drifting through it, and the lake again at the bottom (the footer's box). The lakeside
   fades into the air in the shader, so there is no edge anywhere for an eye to catch. The rgb is the dot's colour and
   the alpha is how much of it is lit, so a dot under the words keeps its size and only dims. The page's rules are
   rows of these same dots, lit.

   GLOW blurs that texture a little, once per dot, for the light that spills into the neighbours.

   DOTS draws the screen from the two: every pixel finds its dot, and the dot grows with its brightness. */

export const AIR_MAX = 36;
export const QUIET_MAX = 24;
export const LINE_MAX = 28;

export const FIELD = `${SCENE_LIB}
#define AIRP ${AIR_MAX}
#define NQ ${QUIET_MAX}
#define NL ${LINE_MAX}
uniform float uRow0;      // the page row of this texture's first row
uniform float uPitch;     // css px from one dot to the next
uniform float uW;         // the page's width, css px
uniform float uVh;        // the screen's height, css px
uniform float uScroll;    // how far the page is scrolled, css px
uniform float uDepth;     // 1 with motion, 0 under reduced motion: how far things in the air sit behind the page
uniform vec4 uBox;        // this draw's lakeside: its box's top and height on the page (css px), which (1 hero, 2 footer, mirrored), and 0 for air only
uniform float uSleep;     // the hero, as the page leaves it: 0 awake, 1 dimmed to rest
uniform float uDusk;      // the footer's lake: how far into the night
uniform vec3 uAirSky, uAirMid, uAirLight, uAirAcc;
uniform float uAirNight;  // stars in the air
uniform float uAirT;      // the air's own clock
uniform vec4 uA[AIRP];    // the air's particles: x, y (page css px), radius (css px), kind + alpha
uniform vec4 uQ[NQ];      // where the words are: x0, y0, x1, y1 (page css px)
uniform float uQd[NQ];    // and how far the dots under them dim
uniform vec4 uL[NL];      // the page's rules: x0, y0, x1, y1 (page css px), one row or one column of dots
uniform vec4 uLk[NL];     // a rule's light, how far it has swept in (0 to 1), and how lit by a hover or focus
uniform vec3 uLineCol, uGlowCol;
uniform vec4 uPtr;        // the pointer on the page (css px), how much light it carries
uniform vec4 uTap[3];     // taps: where (css px), how long ago, and whether there is one
uniform vec4 uBf;         // the butterfly: where (page css px), how much light it gives, how far the light reaches (css px)
uniform vec3 uBfCol;      // and the colour of that light

float coverPx(float d) { return 1.0 - smoothstep(-uPitch * 0.5, uPitch * 0.7, d); }

// The stars in the air: one in some of the cells of a coarse grid that sits far behind the page.
float airStars(vec2 q) {
  vec2 sp = vec2(q.x, q.y - uScroll * 0.55 * uDepth);
  float cs = uPitch * 4.0;
  vec2 base = floor(sp / cs - 0.5);
  float s = 0.0;
  for (int k = 0; k < 4; k++) {
    vec2 id = base + vec2(mod(float(k), 2.0), floor(float(k) / 2.0));
    float h = h21(id + 13.7);
    if (h > 0.07) continue;
    vec2 at = (id + 0.15 + 0.7 * vec2(h21(id + 3.1), h21(id + 8.4))) * cs;
    float tw = 0.55 + 0.45 * sin(uAirT * (0.35 + h * 20.0) + h * 300.0);
    s = max(s, coverPx(length(sp - at) - uPitch * 0.15) * tw * (0.5 + h * 7.0));
  }
  return s;
}

// The night air between the hero and the footer: the panel unlit, a slow mist in the season's sky, a few stars at
// night, and whatever the season has in the air.
vec3 air(vec2 q) {
  vec3 c = uAirSky * 0.2 + vec3(0.006, 0.004, 0.012);
  vec2 m = vec2(q.x / uVh, (q.y - uScroll * 0.4 * uDepth) / uVh);
  float n = fbm(m * vec2(1.3, 2.1) + vec2(uAirT * 0.011, -uAirT * 0.005));
  float n2 = vnoise(m * 5.0 - vec2(uAirT * 0.02, 0.0));
  c += mix(uAirSky, uAirMid, 0.5) * smoothstep(0.4, 0.88, n) * (0.085 + 0.035 * n2);
  c += vec3(0.9, 0.9, 1.0) * airStars(q) * (0.1 + 0.32 * uAirNight);
  for (int i = 0; i < AIRP; i++) {
    vec4 P = uA[i];
    if (P.w < 1.0) continue;
    vec2 d = q - P.xy;
    float r = max(P.z, uPitch * 0.4);
    if (abs(d.x) > r * 5.0 + uPitch * 2.0 || abs(d.y) > r * 5.0 + uPitch * 2.0) continue;
    float kind = floor(P.w);
    float a = fract(P.w) / 0.999;
    float dd = length(d);
    vec3 pc;
    if (kind < 1.5) pc = vec3(1.0, 0.76, 0.87);                       // petal
    else if (kind < 3.5) {                                            // firefly
      pc = vec3(1.0, 0.95, 0.56);
      c += pc * exp(-dd * dd / (r * r * 7.0)) * a * 0.5;
    }
    else if (kind < 5.5) pc = vec3(1.0, 0.7, 0.29);                   // leaves
    else if (kind < 6.5) pc = vec3(0.9, 0.4, 0.24);
    else if (kind < 7.5) pc = vec3(0.95, 0.8, 0.36);
    else pc = vec3(0.92, 0.92, 1.0);                                  // snow
    c = mix(c, pc, coverPx(dd - r) * a);
  }
  return c;
}

void main() {
  vec2 tc = floor(gl_FragCoord.xy);
  float row = uRow0 + tc.y;
  vec2 cell = vec2(tc.x, row);
  vec2 q = (cell + 0.5) * uPitch;
  vec3 c = vec3(0.0);
  float light = 1.0, w = 0.0, lit = 1.0;
  float H = uBox.y, v = 1.0 - (q.y - uBox.x) / H, u = q.x / uW;
  if (uBox.w > 0.0) {
    if (uBox.z < 1.5) {
      // The hero: the lakeside fills its box, and a dusk rises from the foot of it so the words read. Below the box
      // it is already almost dark, and it gives way to the air over a few rows.
      w = smoothstep(-0.07, 0.0, v);
      float s = clamp(v / 0.66, 0.0, 1.0);
      lit = s < 0.36 ? mix(0.06, 0.22, s / 0.36) : s < 0.72 ? mix(0.22, 0.66, (s - 0.36) / 0.36) : mix(0.66, 1.0, (s - 0.72) / 0.28);
      lit *= 1.0 - 0.65 * uSleep;
    } else {
      // The footer: the sky of the lake comes up out of the air over most of a screen, so the lake arrives the way a
      // shore comes out of the dark, and it settles toward the bottom under the name.
      w = 1.0 - smoothstep(1.0, 1.0 + 0.75 * uVh / H, v);
      lit = mix(0.24, 1.0, smoothstep(0.0, 0.3, v));
    }
  }
  // The air, wherever a lake doesn't cover it all.
  if (w < 1.0) c = air(q);
  if (w > 0.0) {
    PX = uPitch / H;
    ROWS = H / uPitch;
    // The footer's lake is the hero's seen from across the water: the willow on the right, the moon over the words.
    vec2 p = vec2((u - 0.5) * uAspect * (uBox.z > 1.5 ? -1.0 : 1.0), v);
    vec3 s = lakeside(p, cell);
    // The vignette of the box, held at the box's edge where the lakeside runs on past it.
    vec2 vv = (vec2(u, clamp(v, 0.0, 1.0)) - 0.5) * vec2(1.0, 1.1);
    s *= 1.0 - 0.55 * pow(dot(vv, vv) * 1.6, 1.4);
    c = mix(c, s, w);
    light = mix(1.0, lit, w);
  }
  // The pointer carries a little light, and a tap sends a ring of it out through the dots, anywhere on the page.
  float lift = 0.0;
  if (uPtr.z > 0.0) { vec2 dp = (q - uPtr.xy) / uVh; lift = exp(-dot(dp, dp) / 0.012) * uPtr.z; }
  for (int i = 0; i < 3; i++) {
    vec4 T = uTap[i];
    if (T.w <= 0.0) continue;
    float d = length(q - T.xy) / uVh;
    lift += exp(-sq((d - T.z * 0.5) / 0.03)) * exp(-T.z * 1.5) * 1.4;
  }
  c = c * (1.0 + lift * 0.85) + mix(vec3(1.0, 0.86, 0.66), uGlowCol, 0.5) * lift * 0.06;
  // The butterfly lights the dots around it in its own colour: the willow, the water, a rule it rests on.
  if (uBf.z > 0.0) { vec2 db = q - uBf.xy; c += uBfCol * uBf.z * exp(-dot(db, db) / (uBf.w * uBf.w)) * 0.55; }
  // Quiet under the words: the dots there keep their size and dim, so nothing that drifts by can take the contrast.
  float quiet = 0.0;
  for (int i = 0; i < NQ; i++) {
    float k = uQd[i];
    if (k <= 0.0) continue;
    vec4 R = uQ[i];
    vec2 e = max(R.xy - q, q - R.zw);
    float sd = length(max(e, 0.0)) + min(max(e.x, e.y), 0.0);
    quiet = max(quiet, k * (1.0 - smoothstep(0.0, 60.0, sd)));
  }
  light *= 1.0 - quiet;
  // The page's rules, lit in the same dots. Each one sweeps in from its start the first time it's seen, and lights
  // up in the season's light under a hover.
  float line = 0.0, hot = 0.0;
  for (int i = 0; i < NL; i++) {
    vec4 K = uLk[i];
    if (K.x <= 0.0) continue;
    vec4 R = uL[i];
    if (q.x < R.x - uPitch * 0.5 || q.x >= R.z + uPitch * 0.5 || q.y < R.y - uPitch * 0.5 || q.y >= R.w + uPitch * 0.5) continue;
    float along = R.z - R.x > R.w - R.y ? (q.x - R.x) / max(1.0, R.z - R.x) : (q.y - R.y) / max(1.0, R.w - R.y);
    float on = 1.0 - smoothstep(K.y - 0.06, K.y, along);
    float k = on * mix(K.x, 1.0, K.z);
    if (k > line) { line = k; hot = K.z; }
  }
  if (line > 0.0) {
    c = mix(c, mix(uLineCol * 0.36, uGlowCol * 0.95, hot), min(1.0, line * 1.6));
    light = max(light, line);
  }
  // Each dot's own small difference in brightness, like the LEDs of a real panel (once per dot, here, not per pixel).
  c *= 0.9 + 0.1 * h21(cell + 5.0);
  float L = ${DITHER_LEVELS.toFixed(1)};
  c = floor(max(c, 0.0) * L + bayer4(cell)) / L;
  gl_FragColor = vec4(c, light);
}
`;

/** The light each dot spills into its neighbours, once per dot. */
export const GLOW = `${COMMON}
uniform sampler2D uScene;
uniform vec2 uTex;
uniform float uBloom;
vec3 at(vec2 uv) { vec4 s = texture2D(uScene, uv); return s.rgb * s.a; }
void main() {
  vec2 uv = gl_FragCoord.xy / uTex;
  vec2 o1 = 1.5 / uTex, o2 = 3.2 / uTex;
  vec3 g = at(uv + vec2(o1.x, o1.y)) + at(uv + vec2(-o1.x, o1.y)) + at(uv + vec2(o1.x, -o1.y)) + at(uv + vec2(-o1.x, -o1.y));
  vec3 g2 = at(uv + vec2(o2.x, 0.0)) + at(uv - vec2(o2.x, 0.0)) + at(uv + vec2(0.0, o2.y)) + at(uv - vec2(0.0, o2.y));
  gl_FragColor = vec4((g * 0.16 + g2 * 0.09) * uBloom, 1.0);
}
`;

/** How far (in hero widths from the sun) the load-in wave travels before the rest of the page simply comes in. */
export const WAVE_FAR = 1.2;

export const FIELD_DOTS = `${COMMON}
#define WAVE_FAR ${WAVE_FAR.toFixed(2)}
uniform sampler2D uScene, uGlow;
uniform vec2 uTex;       // dots across, rows in the band
uniform float uPitch;    // device px per dot
uniform float uOff;      // how far the band's first row starts below the canvas's top edge, device px
uniform float uCanvasH;  // device px
uniform float uRow0;     // the page row of the band's first row
uniform float uHeroH;    // the hero's height, device px, for the load-in wave
uniform float uIntro;
uniform vec2 uFrom;      // where the wave starts, in the hero's uv
uniform vec3 uBack;
uniform vec2 uRadius;
uniform vec3 uLook;      // exposure, wave sweep seconds, unused
uniform vec2 uIn;        // wave delay, each dot's arrival seconds
uniform float uWave;     // 1 while the load-in wave is still crossing some part of the page, then 0

void main() {
  vec2 fc = vec2(gl_FragCoord.x, uCanvasH - gl_FragCoord.y);
  float col = floor(fc.x / uPitch);
  float yr = fc.y - uOff;
  float j = floor(yr / uPitch);
  vec2 local = vec2(fc.x - (col + 0.5) * uPitch, yr - (j + 0.5) * uPitch);
  vec2 tuv = vec2((col + 0.5) / uTex.x, (j + 0.5) / uTex.y);
  vec4 s = texture2D(uScene, tuv);
  vec3 c = s.rgb * uLook.x;
  float light = s.a;
  vec3 glow = texture2D(uGlow, tuv).rgb;
  // The wave of the load-in, out from the sun across the hero. Once it's over this is skipped (the same for every
  // pixel, so it costs nothing to ask).
  float k = 1.0;
  if (uWave > 0.5) {
    float W = uTex.x * uPitch;
    vec2 hv = vec2((col + 0.5) * uPitch / W, 1.0 - (uRow0 + j + 0.5) * uPitch / uHeroH);
    float aspect = W / uHeroH;
    // Below the hero the wave doesn't keep travelling: the rest of the page is lit just after the hero's far corner,
    // so someone who scrolls straight down never meets dark ground.
    float far = min(WAVE_FAR, length((hv - uFrom) * vec2(aspect, 1.0)) / length(vec2(max(uFrom.x, 1.0 - uFrom.x) * aspect, max(uFrom.y, 1.0 - uFrom.y))));
    float wait = uIn.x + far * uLook.y + h21(vec2(col, uRow0 + j)) * 0.18;
    k = clamp((uIntro - wait) / uIn.y, 0.0, 1.0);
    k = 1.0 - (1.0 - k) * (1.0 - k) * (1.0 - k);
  }
  float lum = dot(c, vec3(0.299, 0.587, 0.114));
  float r = mix(uRadius.x, uRadius.y, sqrt(clamp(lum * 1.2, 0.0, 1.0))) * (0.55 + 0.45 * k);
  float d = length(local) / uPitch;
  float aa = 0.8 / uPitch;
  float dotA = (1.0 - smoothstep(r - aa, r + aa, d)) * k;
  float halo = exp(-d * d * 10.0) * 0.22 * k;
  vec3 col3 = uBack + glow * smoothstep(0.0, 1.0, k) + c * (dotA + halo) * light;
  gl_FragColor = vec4(col3, 1.0);
}
`;
