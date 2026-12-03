import { DITHER_LEVELS, MAX_PARTICLES } from './config';

/* Two passes.

   SCENE draws the lakeside once per dot into a small texture, one texel per dot: sky, far shore, lake, the hill, the
   willow and its swing, the light through the branches, and whatever is in the air. It's all maths (value noise and
   a few shapes), so there are no pictures to load.

   DOTS draws the screen: every dot takes its texel's colour, grows with its brightness, glows a little into its
   neighbours, and arrives on a wave during the load-in. */

export const VERT = `
attribute vec2 aPos;
void main() { gl_Position = vec4(aPos, 0.0, 1.0); }
`;

const COMMON = `
precision highp float;
float h21(vec2 p) {
  vec3 q = fract(vec3(p.xyx) * vec3(0.1031, 0.1030, 0.0973));
  q += dot(q, q.yzx + 33.33);
  return fract((q.x + q.y) * q.z);
}
float vnoise(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  vec2 u = f * f * (3.0 - 2.0 * f);
  return mix(mix(h21(i), h21(i + vec2(1.0, 0.0)), u.x), mix(h21(i + vec2(0.0, 1.0)), h21(i + vec2(1.0, 1.0)), u.x), u.y);
}
float sq(float x) { return x * x; }
float fbm(vec2 p) {
  float s = 0.0, a = 0.5;
  for (int i = 0; i < 4; i++) { s += a * vnoise(p); p = p * 2.03 + vec2(17.1, 3.7); a *= 0.5; }
  return s;
}
`;

export const SCENE = `${COMMON}
#define MAXP ${MAX_PARTICLES}
uniform vec2 uGrid;
uniform float uAspect;
uniform float uTime;
uniform vec4 uTree;      // trunk x, foot y, size, far waterline
uniform vec2 uSun;
uniform vec4 uCrown;     // crown centre, half width, half height
uniform vec3 uPivot;     // where the swing hangs, rope length
uniform float uSwing;    // the swing's angle, radians
uniform vec2 uWind;      // the breeze's phase and strength
uniform vec4 uDress;     // leaf cover, blossom, snow falling, snow on the ground
uniform float uRays;
uniform vec3 uSkyTop, uSkyMid, uSkyLow, uFar, uWater, uLeafA, uLeafB, uGrassA, uGrassB, uLight, uBark, uAccent;
uniform vec4 uP[MAXP];   // x, y, radius, kind + alpha
uniform vec4 uFish;      // x, y, angle, alpha
uniform vec4 uBird;      // x, y, wing, alpha
uniform vec4 uRip[4];    // x, y, age, strength

float PX;                // one dot, in scene units

float ground(float x) {
  float w = 0.42 * uTree.z + 0.2;
  float d = (x - uTree.x) / w;
  return 0.11 + (uTree.y - 0.11) * exp(-d * d) + 0.006 * vnoise(vec2(x * 9.0, 0.5));
}

vec3 sky(vec2 p) {
  float hz = uTree.w;
  float sy = clamp((p.y - hz) / (1.0 - hz), 0.0, 1.0);
  vec3 c = mix(uSkyLow * 0.82, uSkyMid, smoothstep(0.0, 0.5, sy));
  c = mix(c, uSkyTop, smoothstep(0.32, 1.0, sy));
  vec2 d = (p - uSun) * vec2(1.0, 1.15);
  float r = length(d);
  c += uLight * (0.5 * exp(-r * r * 160.0) + 0.1 * exp(-r * 5.0));
  float cl = fbm(vec2(p.x * 1.5 + uTime * 0.006, p.y * 6.0 - uTime * 0.002));
  float band = smoothstep(hz + 0.05, hz + 0.32, p.y) * (1.0 - smoothstep(0.82, 1.0, p.y));
  c = mix(c, mix(uSkyMid, uLight, 0.35), smoothstep(0.56, 0.8, cl) * band * 0.28);
  return c;
}

float farShore(float x) {
  return uTree.w + 0.012 + 0.045 * fbm(vec2(x * 2.6 + 3.0, 1.7)) + 0.016 * vnoise(vec2(x * 36.0, 4.1));
}

vec3 shoreColor(vec2 p, float top) {
  float k = clamp((top - p.y) / 0.06, 0.0, 1.0);
  vec3 c = mix(uFar * 1.15, uFar * 0.75, k);
  c = mix(c, sky(p), 0.22);
  c += uLight * 0.12 * exp(-abs(p.x - uSun.x) * 3.0) * (1.0 - k);
  return c;
}

vec3 water(vec2 p, vec2 cell) {
  float hz = uTree.w;
  float dep = clamp((hz - p.y) / max(0.05, hz - 0.1), 0.0, 1.0);
  float wob = vnoise(vec2(p.x * 6.0, p.y * 60.0 / (0.15 + dep) - uTime * 0.35));
  float rx = p.x + (wob - 0.5) * 0.014 * dep;
  float ry = hz + (hz - p.y) * 1.7 + (wob - 0.5) * 0.012;
  vec3 r = sky(vec2(rx, ry));
  float st = farShore(rx);
  if (ry < st) r = uFar * 0.7;
  vec3 c = mix(r * 0.85, uWater, 0.5 + 0.25 * dep);
  c *= 0.92 - 0.42 * dep;
  float lines = smoothstep(0.62, 0.9, vnoise(vec2(p.x * 5.0 + uTime * 0.05, p.y * 100.0 / (0.2 + dep))));
  c += mix(uSkyMid, uLight, 0.5) * lines * 0.07;
  // The sun's path on the water, and the sparkles that twinkle along it.
  float gx = abs(p.x - uSun.x) / ((0.035 + 0.16 * dep) * clamp(uAspect / 1.4, 0.55, 1.0));
  float glit = exp(-gx * gx);
  float h = h21(cell * 1.37 + 0.5), h2 = h21(cell + 19.1);
  float tw = pow(max(0.0, sin(uTime * (1.1 + h * 2.4) + h * 37.0)), 16.0);
  float sp = step(h2, 0.02 + 0.14 * glit) * tw;
  c += uLight * (glit * 0.12 + sp * 1.3 * (0.3 + glit));
  for (int i = 0; i < 4; i++) {
    vec4 R = uRip[i];
    if (R.w <= 0.0) continue;
    float d = length((p - R.xy) * vec2(1.0, 3.2));
    float rad = R.z * 0.055;
    float ring = exp(-sq((d - rad) / max(PX * 0.9, 0.004))) * R.w * exp(-R.z * 0.8);
    c += mix(uLight, vec3(1.0), 0.3) * ring * 0.55;
  }
  return c;
}

float sdSeg(vec2 p, vec2 a, vec2 b, out float t) {
  vec2 pa = p - a, ba = b - a;
  t = clamp(dot(pa, ba) / dot(ba, ba), 0.0, 1.0);
  return length(pa - ba * t);
}

// A shape's coverage of this dot, from a distance to its edge: soft over about a dot so nothing has a hard line.
float cover(float d) { return 1.0 - smoothstep(-PX * 0.5, PX * 0.7, d); }

vec4 limb(vec2 p, vec2 a, vec2 b, float w0, float w1) {
  float t;
  float d = sdSeg(p, a, b, t) - mix(w0, w1, t);
  return vec4(uBark * (0.7 + 0.35 * vnoise(p * 140.0)), cover(d));
}

vec3 over(vec3 c, vec4 o) { return mix(c, o.rgb, o.a); }

vec3 willow(vec2 p, vec3 c, vec2 cell) {
  float tx = uTree.x, s = uTree.z, base = uTree.y;
  float fork = base + 0.36 * s;
  // The trunk: a slight lean, flared at the roots, lit from the sun's side.
  float ty = (p.y - base) / (fork - base);
  if (ty > -0.06 && ty < 1.1) {
    float cx = tx + 0.018 * s * sin(ty * 3.0) + 0.012 * s * ty;
    float w = s * (0.03 - 0.012 * ty) + 0.035 * s * exp(-max(ty, 0.0) * 8.0);
    float dx = p.x - cx;
    float a = cover(abs(dx) - w) * smoothstep(-0.06, 0.0, ty);
    float lit = smoothstep(-w, w * 1.3, dx);
    float bark = vnoise(vec2(dx * 130.0, p.y * 28.0));
    c = mix(c, uBark * (0.5 + 0.8 * lit) * (0.8 + 0.35 * bark), a);
  }
  vec2 fk = vec2(tx + 0.03 * s, fork);
  c = over(c, limb(p, fk, vec2(uPivot.x + 0.02 * s, uPivot.y), 0.012 * s, 0.005 * s));
  c = over(c, limb(p, fk, vec2(tx - 0.2 * s, fork + 0.13 * s), 0.013 * s, 0.004 * s));
  c = over(c, limb(p, fk, vec2(tx + 0.07 * s, fork + 0.23 * s), 0.012 * s, 0.004 * s));
  c = over(c, limb(p, fk, vec2(tx - 0.07 * s, fork + 0.25 * s), 0.01 * s, 0.003 * s));
  c = over(c, limb(p, vec2(tx + 0.12 * s, fork + 0.05 * s), vec2(tx + 0.2 * s, fork + 0.2 * s), 0.007 * s, 0.003 * s));

  float leaf = uDress.x;
  vec2 cc = uCrown.xy, cr = uCrown.zw;
  // The crown: a dome with a ragged edge.
  vec2 q = (p - cc) / cr;
  float n = fbm(p * vec2(8.0, 10.0) / s + 3.0);
  float dome = 1.0 - length(q * vec2(1.0, q.y > 0.0 ? 1.0 : 1.6)) + (n - 0.5) * 0.75;
  // The curtains: strands hanging from the crown, swaying more the further they hang. Each strand takes the breeze
  // at its own phase, so the willow never moves in lockstep.
  float hang = max(0.0, cc.y + 0.04 * s - p.y);
  float reach = hang / (0.45 * s);
  float sway = sin(uWind.x + p.x * 7.0 / s) * 0.6 + (vnoise(vec2(p.x * 3.0 / s, uWind.x * 0.25)) - 0.5) * 1.2;
  float fx = p.x - sway * uWind.y * 0.075 * s * pow(reach, 1.6);
  float ex = (fx - cc.x) / (cr.x * 1.1);
  float tip = cc.y - 0.42 * s * (0.5 + 0.5 * vnoise(vec2(fx * 26.0 / s, 1.0))) * (0.7 + 0.3 * abs(ex));
  tip = max(tip, ground(fx) + 0.015);
  float inside = (1.0 - smoothstep(0.82, 1.0, abs(ex))) * smoothstep(tip - 0.02 * s, tip + 0.05 * s, p.y) * step(p.y, cc.y + 0.02 * s);
  float strand = vnoise(vec2(fx * 58.0 / s, p.y * 3.2 / s));
  float strand2 = vnoise(vec2(fx * 37.0 / s + 7.0, p.y * 2.2 / s));
  float thr = mix(0.86, 0.4, leaf);
  float fronds = smoothstep(thr - 0.12, thr + 0.1, max(strand, strand2 * 0.95) + 0.12 * (1.0 - reach)) * inside;
  float crownA = smoothstep(0.0, 0.12, dome) * smoothstep(thr - 0.3, thr - 0.08, vnoise(p * vec2(50.0, 30.0) / s) * 0.6 + n * 0.6);
  float a = max(crownA, fronds);
  // Bare twigs show through as the leaves go.
  float twig = (1.0 - smoothstep(0.0, 0.05, abs(strand - 0.5))) * inside * (1.0 - leaf) * 0.75;
  c = mix(c, mix(uBark, uLeafB, 0.5) * 1.15, twig);
  if (a > 0.001) {
    float lit = clamp(0.45 + (p.x - cc.x) / cr.x * 0.35 + (p.y - cc.y) / cr.y * 0.22, 0.0, 1.0);
    float inner = smoothstep(0.0, 0.6, dome) * 0.25;
    vec3 lc = mix(uLeafB, uLeafA, smoothstep(0.3, 0.75, vnoise(p * 40.0 / s + 1.3)) * 0.8 + lit * 0.3);
    lc *= 0.5 + 0.75 * lit - inner;
    float bloom = step(h21(cell * 0.71 + 3.0), 0.16 * uDress.y) * a;
    lc = mix(lc, uAccent, bloom);
    float frost = uDress.w * smoothstep(-0.1, 0.5, q.y) * crownA;
    lc = mix(lc, vec3(0.93, 0.92, 1.0), frost * 0.85);
    c = mix(c, lc, a);
  }
  return c;
}

vec3 swing(vec2 p, vec3 c) {
  float s = uTree.z;
  vec2 d = p - uPivot.xy;
  float cs = cos(uSwing), sn = sin(uSwing);
  vec2 l = vec2(cs * d.x + sn * d.y, -sn * d.x + cs * d.y);
  float L = uPivot.z;
  float sep = 0.024 * s;
  float ropes = min(abs(l.x - sep), abs(l.x + sep));
  float ra = cover(ropes - 0.0018) * step(-L, l.y) * step(l.y, 0.0) * 0.85;
  c = mix(c, mix(uLight, uBark, 0.35) * 0.8, ra);
  float seat = max(abs(l.x) - 0.036 * s, abs(l.y + L) - 0.0055);
  float sa = cover(seat);
  vec3 wood = mix(vec3(0.42, 0.26, 0.2), uLight * 0.9, smoothstep(-0.006, 0.006, l.y + L));
  return mix(c, wood, sa);
}

vec3 grass(vec2 p, vec3 c, float g) {
  float sway = sin(uWind.x * 1.3 + p.x * 20.0) * uWind.y * 0.004;
  float blades = vnoise(vec2((p.x + sway * (g - p.y) * 30.0) * 170.0, p.y * 7.0));
  float edge = g + 0.012 * (blades - 0.3);
  float a = cover(p.y - edge);
  if (a <= 0.0) return c;
  float depth = clamp((g - p.y) / max(0.05, g), 0.0, 1.0);
  vec3 gc = mix(uGrassB, uGrassA, blades * 0.7 + (1.0 - depth) * 0.4);
  gc *= 0.82 - 0.55 * depth;
  gc += uLight * 0.16 * smoothstep(0.02, 0.0, g - p.y);
  // The willow's shade on the hill, falling away from the sun.
  float sh = exp(-sq((p.x - uTree.x + 0.12 * uTree.z) / (0.36 * uTree.z))) * smoothstep(0.0, 0.08, g - p.y + 0.03);
  gc *= 1.0 - 0.3 * sh;
  // Snow: a soft white layer that settles from the top of the grass down.
  float snow = uDress.w;
  float lay = smoothstep(snow * 0.35, snow * 0.35 - 0.06, g - p.y + blades * 0.02) * step(0.01, snow);
  vec3 sc = mix(vec3(0.74, 0.72, 0.92), vec3(0.97, 0.96, 1.0), 1.0 - depth * 0.8) * (0.9 + 0.1 * blades);
  gc = mix(gc, sc, max(lay, snow * 0.65) * smoothstep(0.0, 0.2, snow));
  return mix(c, gc, a);
}

vec3 rays(vec2 p, vec3 c, float shade, float g) {
  // Shafts of light falling at a slant from above right, through the crown and down onto the water and the hill.
  // They drift sideways and breathe, and show most in the gaps between the leaves.
  vec2 dir = normalize(vec2(-0.42, -1.0));
  vec2 nrm = vec2(-dir.y, dir.x);
  vec2 d = (p - uCrown.xy - vec2(0.06 * uTree.z, 0.0)) / uTree.z;
  float perp = dot(d, nrm);
  float along = dot(d, dir);
  float breathe = 0.75 + 0.25 * sin(uTime * 0.31) * sin(uTime * 0.17 + 1.0);
  float shafts = pow(vnoise(vec2(perp * 16.0 + uTime * 0.04, uTime * 0.025)), 3.0) * 2.2;
  shafts *= 0.55 + 0.45 * vnoise(vec2(perp * 5.0 - uTime * 0.02, 3.0));
  float span = smoothstep(-0.3, 0.0, along) * (1.0 - smoothstep(0.3, 0.75, along));
  float width = 1.0 - smoothstep(0.75, 1.3, abs(perp) / (uCrown.z / uTree.z));
  float onGrass = mix(0.4, 1.0, step(g, p.y));
  return c + uLight * shafts * span * width * breathe * onGrass * uRays * (0.42 - 0.2 * shade);
}

vec3 critters(vec2 p, vec3 c) {
  if (uFish.w > 0.0) {
    vec2 d = p - uFish.xy;
    float cs = cos(uFish.z), sn = sin(uFish.z);
    vec2 l = vec2(cs * d.x + sn * d.y, -sn * d.x + cs * d.y);
    float body = length(l / vec2(0.016, 0.006)) - 1.0;
    float tail = max(abs(l.y) - (-l.x - 0.012) * 0.7, l.x + 0.012);
    tail = max(tail, -l.x - 0.024);
    float a = max(cover(body * 0.006), cover(tail)) * uFish.w;
    c = mix(c, mix(uLight, vec3(0.85, 0.85, 1.0), 0.5), a);
  }
  if (uBird.w > 0.0) {
    vec2 d = p - uBird.xy;
    float t;
    float wing = 0.005 + uBird.z * 0.008;
    float w1 = sdSeg(d, vec2(0.0), vec2(-0.016, wing), t);
    float w2 = sdSeg(d, vec2(0.0), vec2(0.016, wing), t);
    float a = cover(min(w1, w2) - 0.0015) * uBird.w;
    c = mix(c, uSkyTop * 0.55, a);
  }
  return c;
}

vec3 particles(vec2 p, vec3 c) {
  for (int i = 0; i < MAXP; i++) {
    vec4 P = uP[i];
    if (P.w < 1.0) continue;
    float kind = floor(P.w);
    float a = fract(P.w) / 0.999;
    vec2 d = p - P.xy;
    float r = max(P.z, PX * 0.45);
    vec3 pc;
    if (kind < 1.5) pc = vec3(1.0, 0.78, 0.88);                       // petal
    else if (kind < 2.5) pc = vec3(1.0, 0.9, 0.7);                    // pollen
    else if (kind < 3.5) {                                            // firefly
      pc = vec3(1.0, 0.95, 0.55);
      c += pc * exp(-dot(d, d) / (r * r * 9.0)) * a * 0.55;
    } else if (kind < 4.5) {                                          // butterfly
      pc = vec3(1.0, 0.62, 0.3);
      d.x /= 0.25 + 0.75 * abs(sin(uTime * 13.0 + float(i)));
    }
    else if (kind < 5.5) pc = vec3(1.0, 0.7, 0.29);                   // leaves
    else if (kind < 6.5) pc = vec3(0.88, 0.38, 0.23);
    else pc = vec3(0.95, 0.8, 0.36);
    c = mix(c, pc, cover(length(d) - r) * a);
  }
  return c;
}

vec3 snowfall(vec2 p, vec3 c) {
  float fall = uDress.z;
  if (fall <= 0.0) return c;
  float cov = 0.0;
  for (int k = 0; k < 3; k++) {
    float fk = float(k);
    float sc = 16.0 + fk * 9.0;
    vec2 q = p * sc;
    q.y += uTime * (0.045 + 0.02 * fk) * sc;
    q.x += sin(uTime * 0.4 + q.y * 0.25 + fk) * 0.35 + uTime * 0.03 * uWind.y * sc;
    vec2 id = floor(q), f = fract(q) - 0.5;
    float h = h21(id + fk * 31.0);
    if (h < 0.13) {
      vec2 o = vec2(h21(id + 7.0) - 0.5, h21(id + 3.0) - 0.5) * 0.6;
      float r = 0.0022 + 0.0012 * (2.0 - fk);
      cov = max(cov, cover(length(f - o) / sc - r) * (0.55 + 0.2 * (2.0 - fk)));
    }
  }
  return mix(c, vec3(0.97, 0.96, 1.0), cov * fall);
}

float bayer2(vec2 a) { a = floor(a); return fract(dot(a, vec2(0.5, a.y * 0.75))); }
float bayer4(vec2 a) { return bayer2(0.5 * a) * 0.25 + bayer2(a); }

void main() {
  vec2 cell = floor(gl_FragCoord.xy);
  vec2 uv = (cell + 0.5) / uGrid;
  vec2 p = vec2((uv.x - 0.5) * uAspect, uv.y);
  PX = 1.0 / uGrid.y;
  float hz = uTree.w;
  vec3 c = sky(p);
  float st = farShore(p.x);
  if (p.y < st && p.y >= hz) c = shoreColor(p, st);
  float g = ground(p.x);
  if (p.y < hz) c = water(p, cell);
  c = critters(p, c);
  c = grass(p, c, g);
  vec3 before = c;
  c = willow(p, c, cell);
  float shade = clamp(length(c - before) * 2.0, 0.0, 1.0);
  c = swing(p, c);
  c = rays(p, c, shade, g);
  c = particles(p, c);
  c = snowfall(p, c);
  // A soft vignette so the corners sink into the backdrop.
  vec2 v = (uv - 0.5) * vec2(1.0, 1.1);
  c *= 1.0 - 0.55 * pow(dot(v, v) * 1.6, 1.4);
  // Ordered dither, so gradients fall into a fine pattern of dots instead of bands.
  float L = ${DITHER_LEVELS.toFixed(1)};
  c = floor(max(c, 0.0) * L + bayer4(cell)) / L;
  gl_FragColor = vec4(c, 1.0);
}
`;

export const DOTS = `${COMMON}
uniform sampler2D uScene;
uniform vec2 uGrid;
uniform float uPitch;    // device pixels per dot
uniform float uIntro;    // seconds since the load-in began
uniform vec2 uFrom;      // where the load-in wave starts, in grid uv
uniform vec3 uBack;
uniform vec2 uRadius;    // smallest and largest dot, as a fraction of the pitch
uniform vec3 uLook;      // bloom, exposure, wave sweep seconds
uniform vec2 uIn;        // wave delay, each dot's arrival seconds

void main() {
  vec2 fc = gl_FragCoord.xy;
  vec2 cell = floor(fc / uPitch);
  vec2 uv = (cell + 0.5) / uGrid;
  vec3 c = texture2D(uScene, uv).rgb * uLook.y;
  // The wave: every dot waits its turn by its distance from the light, plus a little of its own, then rises.
  float aspect = uGrid.x / uGrid.y;
  float far = length((uv - uFrom) * vec2(aspect, 1.0)) / length(vec2(max(uFrom.x, 1.0 - uFrom.x) * aspect, max(uFrom.y, 1.0 - uFrom.y)));
  float wait = uIn.x + far * uLook.z + h21(cell) * 0.18;
  float k = clamp((uIntro - wait) / uIn.y, 0.0, 1.0);
  k = 1.0 - pow(1.0 - k, 3.0);
  float lum = dot(c, vec3(0.299, 0.587, 0.114));
  float r = mix(uRadius.x, uRadius.y, sqrt(clamp(lum * 1.2, 0.0, 1.0))) * (0.55 + 0.45 * k);
  vec2 local = fc - (cell + 0.5) * uPitch;
  float d = length(local) / uPitch;
  float aa = 0.8 / uPitch;
  float dotA = (1.0 - smoothstep(r - aa, r + aa, d)) * k;
  float halo = exp(-d * d * 10.0) * 0.22 * k;
  // The glow: the scene around this dot, softly, from eight samples a dot and a half and three dots out.
  vec2 o1 = 1.5 / uGrid, o2 = 3.2 / uGrid;
  vec3 g = texture2D(uScene, uv + vec2(o1.x, o1.y)).rgb + texture2D(uScene, uv + vec2(-o1.x, o1.y)).rgb
         + texture2D(uScene, uv + vec2(o1.x, -o1.y)).rgb + texture2D(uScene, uv + vec2(-o1.x, -o1.y)).rgb;
  vec3 g2 = texture2D(uScene, uv + vec2(o2.x, 0.0)).rgb + texture2D(uScene, uv - vec2(o2.x, 0.0)).rgb
          + texture2D(uScene, uv + vec2(0.0, o2.y)).rgb + texture2D(uScene, uv - vec2(0.0, o2.y)).rgb;
  vec3 glow = (g * 0.16 + g2 * 0.09) * uLook.x * smoothstep(0.0, 1.0, k);
  float led = 0.9 + 0.1 * h21(cell + 5.0);
  vec3 col = uBack + glow + c * led * (dotA + halo);
  gl_FragColor = vec4(col, 1.0);
}
`;
