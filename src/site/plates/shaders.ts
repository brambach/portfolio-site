/* One fragment shader paints the whole print: the sky's graded inks, the sun and moon, stars and cloud,
   then the plates, each re-inked for the hour through the lookup tables in /plates/inks.png, then the
   light on the water and the lamps on the far shore. Coordinates run from the top left, like the page. */

export const VERT = `#version 300 es
in vec2 p; void main(){ gl_Position = vec4(p, 0., 1.); }`;

export const FRAG = `#version 300 es
precision highp float;
out vec4 o;
uniform vec2 uRes;            // canvas in device pixels
uniform float uPx;            // device pixels per CSS pixel
uniform float uT;             // seconds, for the slow things
uniform vec3 uTop, uLow, uGlow, uDisc;
uniform vec4 uSun, uMoon;     // x, y in the 0..1 view, radius in view heights, how visible
uniform float uDusk, uNight, uHorizon, uReveal, uStill;
uniform sampler2D uFar, uFarAux, uRoad, uCar, uPine, uInks;
uniform vec4 uFarRect, uRoadRect, uCarRect, uPineRect;   // x, y, w, h of each plate in the 0..1 view
uniform vec3 uLamps[10];      // x, y on the far plate, and how lit
uniform float uHot;           // which lamp is being pointed at, or -1
uniform float uWind;          // how hard the pine is leaning into it right now

float hash(vec2 v){ v = fract(v * vec2(.1031, .1030)); v += dot(v, v.yx + 33.33); return fract((v.x + v.y) * v.x); }
float vnoise(vec2 v){ vec2 i = floor(v), f = fract(v); f = f*f*(3.-2.*f);
  return mix(mix(hash(i), hash(i+vec2(1,0)), f.x), mix(hash(i+vec2(0,1)), hash(i+vec2(1,1)), f.x), f.y); }
float fbm(vec2 v){ float a = .5, s = 0.; for(int i=0;i<4;i++){ s += a*vnoise(v); v = v*2.03 + 7.1; a *= .5; } return s; }

// A day colour through one of the two baked tables (0 sunset, 1 night): 32 blue slices side by side.
vec3 table(vec3 c, float which){
  const float N = 32.;
  c = clamp(c, 0., 1.);
  float b = c.b * (N - 1.), b0 = floor(b), b1 = min(b0 + 1., N - 1.);
  vec2 rg = (c.rg * (N - 1.) + .5) / N;
  vec2 a = vec2((b0 + rg.x) / N, (which + rg.y) / 2.), d = vec2((b1 + rg.x) / N, (which + rg.y) / 2.);
  return mix(texture(uInks, a).rgb, texture(uInks, d).rgb, b - b0);
}
// near: 0 for the far shore, 1 for the plates closest to the eye, which take the evening more gently
// and the night more deeply. keep: how much of its own paint a plate holds on to (the car).
vec3 reink(vec3 day, float keep, float near){
  vec3 dusk = table(day, 0.), night = table(day, 1.);
  vec3 c = mix(mix(day, dusk, uDusk * mix(1., .62, near)), night, uNight);
  c *= mix(vec3(1.), vec3(1.07, .97, .86), uDusk * (1. - uNight) * near);
  float l = dot(c, vec3(.299, .587, .114));
  c = mix(c, vec3(l * .74, l * .9, l * 1.16) + vec3(0., .004, .024), uNight * mix(.3, .62, near));
  c *= 1. - uNight * .16 * near;
  return mix(c, mix(day, day * vec3(.4, .5, .64), uNight * .82), keep);
}

float disc(vec2 uv, vec4 body, float soft){
  vec2 d = (uv - body.xy) * vec2(uRes.x / uRes.y, 1.);
  return 1. - smoothstep(body.z - soft, body.z + soft, length(d));
}

void main(){
  vec2 px = gl_FragCoord.xy; px.y = uRes.y - px.y;
  vec2 uv = px / uRes;
  float aspect = uRes.x / uRes.y;
  float aa = 1.2 / uRes.y;

  // The sky: one graded impression from the horizon up, a second one glowing on the sun's side.
  float up = clamp((uHorizon - uv.y) / max(uHorizon, .001), 0., 1.);
  vec3 sky = mix(uLow, uTop, pow(smoothstep(0., .92, up), .82));
  vec4 lit = uSun.w > uMoon.w ? uSun : uMoon;
  float side = exp(-pow((uv.x - lit.x) * aspect / .62, 2.)) * exp(-pow((uv.y - uHorizon) / .2, 2.));
  sky = mix(sky, uGlow, side * (uSun.w > uMoon.w ? .78 : .3) * clamp(1.4 - abs(lit.y - uHorizon) * 2.2, 0., 1.));

  // Stars come out brightest first. Each sits on a loose grid so they never clump.
  vec2 cell = px / (uPx * 46.);
  vec2 id = floor(cell);
  float mag = hash(id * 1.7 + 3.);
  vec2 at = vec2(hash(id + 11.), hash(id + 27.)) * .7 + .15;
  float star = 1. - smoothstep(.0, mix(.018, .05, mag * mag * mag), length(fract(cell) - at));
  float twinkle = .82 + .18 * sin(uT * (.6 + mag * 1.3) + mag * 40.) * (1. - uStill);
  float out_ = smoothstep(1. - mag * .9, 1.05 - mag * .9, uNight * 1.02) * step(.58, mag);
  sky += vec3(1., .96, .86) * star * out_ * twinkle * (.35 + .65 * mag) * smoothstep(.02, .32, up);

  // Thin cloud, drawn the way the print draws it: a few long strokes low in the sky, drifting.
  vec2 cp = vec2(uv.x * aspect * 1.25 + uT * .0032, (uHorizon - uv.y) * 15.);
  float band = smoothstep(.35, 1.3, cp.y) * (1. - smoothstep(1.7, 3.3, cp.y));
  float cloud = smoothstep(.56, .66, fbm(vec2(cp.x, cp.y * 1.7) + 4.)) * band;
  vec3 cloudInk = mix(mix(vec3(1.), uGlow, .55 + .45 * uDusk), uTop * 1.55 + .03, uNight);
  sky = mix(sky, cloudInk, cloud * mix(.5, .34, uNight));

  // Sun and moon, flat as printed discs. The moon keeps a little of its face.
  float s = disc(uv, uSun, aa) * uSun.w;
  sky = mix(sky, uDisc, s);
  float m = disc(uv, uMoon, aa) * uMoon.w;
  vec2 mp = (uv - uMoon.xy) * vec2(aspect, 1.) / max(uMoon.z, .0001);
  float face = smoothstep(.42, .62, fbm(mp * 2.3 + 9.)) * .16 + smoothstep(.5, 1., length(mp)) * .06;
  float halo = exp(-pow(length((uv - uMoon.xy) * vec2(aspect, 1.)) / (uMoon.z * 3.4), 2.)) * uMoon.w;
  sky += vec3(.5, .56, .7) * halo * .16 * (1. - m);
  sky = mix(sky, vec3(.98, .93, .78) * (1. - face), m);

  // Paper. The plates carry their own grain; the sky needs the sheet's.
  float grain = vnoise(px / uPx * 1.9) * .6 + vnoise(px / uPx * vec2(.22, 1.3) + 40.) * .4;
  sky *= 1. + (grain - .5) * mix(.05, .1, uNight);

  vec3 col = sky;

  // The far shore: the range, the ridges and the lake, re-inked for the hour.
  vec2 lp = (uv - uFarRect.xy) / uFarRect.zw;
  lp.y -= (1. - uReveal) * .02;
  if (lp.x > 0. && lp.x < 1. && lp.y > 0. && lp.y < 1.) {
    vec4 land = texture(uFar, lp);
    float water = texture(uFarAux, lp).r;
    // The art's lake has broad pale reaches where it catches the sky. Left alone, the evening and night inks
    // read those as light on the water. That light is drawn here, under wherever the sun or moon actually is,
    // so the palest water is pressed back toward the rest before it's inked.
    float glare = dot(land.rgb, vec3(.333));
    land.rgb = mix(land.rgb, land.rgb * (.55 / max(glare, .55)), water * .9);
    vec3 ink = reink(land.rgb, 0., 0.);
    // The lake takes some of whatever the sky is doing, and goes to deep blue at night rather than violet.
    float wl = dot(ink, vec3(.299, .587, .114));
    ink = mix(ink, uLow * (.3 + wl), water * .12 * (1. - uNight));
    // Toward evening the water keeps its blue while the sky warms, which is most of what makes a sunset here.
    ink = mix(ink, vec3(.16, .33, .6) * (.52 + wl * 1.25), water * uDusk * (1. - uNight) * .6);
    ink = mix(ink, vec3(.05, .1, .26) * (.55 + wl * 2.1), water * uNight * .62);
    float shore = .52;

    // After sunset the snow holds the last light a little longer than the sky does.
    float snow = smoothstep(.62, .9, dot(land.rgb, vec3(.33))) * (1. - water);
    ink += vec3(.2, .06, .02) * snow * uDusk * (1. - uNight) * smoothstep(.0, .5, 1. - uSun.w);

    // Light on the water under whichever of the two is up: short strokes that come and go.
    vec4 body = uSun.w > .02 ? uSun : uMoon;
    float bx = (body.x - uFarRect.x) / uFarRect.z;
    float depth = clamp((lp.y - shore) / .34, 0., 1.);
    float row = floor(lp.y * 330.);
    float rh = hash(vec2(row, 3.));
    float width = mix(.008, .06, depth) * mix(.6, 1.4, rh);
    float along = (lp.x - bx + (rh - .5) * width * .8) / width;
    float dash = smoothstep(1., .35, abs(along)) * smoothstep(.42, .5, fract(lp.x * mix(260., 120., depth) + rh * 9.)) * (1. - smoothstep(.8, 1., depth));
    float beat = .5 + .5 * sin(uT * (.5 + rh * 1.1) + rh * 30.);
    float low = uSun.w > .02 ? (1. - smoothstep(.12, .6, uHorizon - uSun.y)) * uSun.w : uMoon.w * uNight * .9;
    vec3 gleam = uSun.w > .02 ? mix(vec3(1., .95, .8), uDisc, .7) : vec3(.93, .93, .84);
    ink = mix(ink, gleam, water * dash * low * mix(.45 + .55 * beat, .85, uStill) * step(.34, hash(vec2(row, 8.))) * .92);

    // Lamps on the far shore, lit one after another as the night comes on, each with its line on the water.
    for (int i = 0; i < 10; i++) {
      vec3 L = uLamps[i];
      if (L.z <= .001) continue;
      vec2 d = (lp - L.xy) * uFarRect.zw * uRes / uPx;      // CSS px from the lamp
      float hot = float(i) == uHot ? 1. : 0.;
      float core = 1. - smoothstep(.5 + hot * .6, 1.5 + hot * 1.4, length(d));
      float bloom = exp(-dot(d, d) / (20. + hot * 150.)) * (.45 + hot * .45);
      float below = d.y > 1.5 ? exp(-d.y / (10. + hot * 60.)) * exp(-d.x * d.x / (1.2 + hot * 2.4))
        * step(.34, fract(d.y * .23 + float(i) * .37 - uT * .1 * (1. - uStill))) : 0.;
      float fl = .9 + .1 * sin(uT * 1.7 + float(i) * 2.4) * (1. - uStill);
      ink += vec3(1., .78, .46) * (core + bloom) * L.z * fl + vec3(1., .74, .42) * below * water * L.z * .85;
    }
    col = mix(col, ink, land.a * smoothstep(.1, .55, uReveal));
  }

  // The road.
  vec2 rp = (uv - uRoadRect.xy) / uRoadRect.zw;
  rp.y -= (1. - uReveal) * .035;
  vec2 cp2 = (uv - uCarRect.xy) / uCarRect.zw;
  if (rp.x > 0. && rp.x < 1. && rp.y > 0. && rp.y < 1.) {
    vec4 road = texture(uRoad, rp);
    vec3 ink = reink(road.rgb, 0., .8);
    // The 911's lamps on the tarmac once it's dark: a warm reach ahead, a red wash behind.
    vec2 c = (cp2 - vec2(.5)) * vec2(uCarRect.z * aspect / uCarRect.w, 1.);
    float ahead = exp(-pow((c.x - 1.05) / .62, 2.) - pow((c.y + .12) / .2, 2.));
    float behind = exp(-pow((c.x + .25) / .5, 2.) - pow((c.y - .62) / .16, 2.));
    ink += (vec3(1., .82, .5) * ahead * .5 + vec3(.9, .12, .06) * behind * .32) * uNight * road.a;
    // And its shadow, wherever the light is.
    float shade = exp(-pow((c.x - .03) / .52, 2.) - pow((c.y - .43) / .12, 2.));
    ink *= 1. - shade * mix(.5, .3, uNight);
    col = mix(col, ink, road.a * smoothstep(.3, .75, uReveal));
  }

  // The 911. It keeps its own paint.
  if (cp2.x > 0. && cp2.x < 1. && cp2.y > 0. && cp2.y < 1.) {
    vec4 car = texture(uCar, cp2);
    vec3 ink = reink(car.rgb, .8, .8);
    float lamp = smoothstep(.2, .45, car.r - max(car.g, car.b)) ;
    ink += vec3(1., .2, .08) * lamp * uNight * .9;
    col = mix(col, ink, car.a * smoothstep(.3, .75, uReveal));
  }

  // The pine, nearest of all. It gives a little in the wind, most at the tips.
  vec2 pp = (uv - uPineRect.xy) / uPineRect.zw;
  pp.y -= (1. - uReveal) * .05;
  float tip = pow(clamp(1. - pp.y / .72, 0., 1.), 1.6);
  pp.x += (sin(uT * .9 + pp.y * 4.) * .0035 + sin(uT * 2.3 + pp.x * 9. + pp.y * 13.) * .0012) * tip * uWind * (1. - uStill);
  if (pp.x > 0. && pp.x < 1. && pp.y > 0. && pp.y < 1.) {
    vec4 pine = texture(uPine, pp);
    col = mix(col, reink(pine.rgb, 0., 1.), pine.a * smoothstep(.45, .9, uReveal));
  }
  o = vec4(col, 1.);
}`;
