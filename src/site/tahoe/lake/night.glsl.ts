import { STEEP } from './tiles';

export const NIGHT_RINGS = 22;

export const vertex = `#version 300 es
out vec2 at;
void main() {
  vec2 p = vec2((gl_VertexID << 1) & 2,gl_VertexID & 2);
  at = vec2(p.x,1.-p.y);
  gl_Position = vec4(p*2.-1.,0.,1.);
}`;

/* The hero's water (shore.glsl.ts) after dark, seen from the road above the lake instead of the edge of it. Same wind,
   same waves, same way of keeping the roughness a far pixel can't show. There's no bottom to see out here, so what it's
   made of is what it mirrors: the range, the lights of the towns under it, and the moon.

   Positions are the night plate's own pixels, 1586 by 992. On the water, x and z are metres from the eye. */
export const fragment = `#version 300 es
precision highp float;
in vec2 at;
out vec4 pixel;
uniform sampler2D uWaves, uRange, uIsland;
uniform vec4 uStrip;            // where this strip of lake is on the plate: left, top, width, height
uniform vec3 uPoint;            // plate pixels to the near point's own: scale, then offset
uniform vec2 uMoon;
uniform float uTime, uPixel;
uniform vec4 uRing[${NIGHT_RINGS}];
uniform int uRings;

const float horizon = 622., middle = 793., lens = 1140., eye = 5.2;

float hash(vec2 p) {
  vec3 q = fract(p.xyx*vec3(.1031,.1030,.0973));
  q += dot(q,q.yzx+33.33);
  return fract((q.x+q.y)*q.z);
}
float noise(vec2 p) {
  vec2 i = floor(p), f = p-i;
  f *= f*(3.-2.*f);
  return mix(mix(hash(i),hash(i+vec2(1.,0.)),f.x),mix(hash(i+vec2(0.,1.)),hash(i+1.),f.x),f.y);
}

// The night the plate is painted in, by height above the water, and the moon's light in it.
vec3 sky(vec2 q) {
  float up = (horizon-q.y)/horizon;
  vec3 color = mix(vec3(.125,.285,.525),vec3(.030,.125,.320),smoothstep(.20,.46,up));
  color = mix(color,vec3(.010,.080,.235),smoothstep(.42,.95,up));
  vec2 far = (q-uMoon)/vec2(330.,210.);
  return color+vec3(.17,.25,.32)*exp(-dot(far,far)*2.2);
}

// What a ray leaving the water sees. A rough patch sees a tall smear of it, so town lights come down as streaks.
vec3 mirror(vec2 q, float rough) {
  vec3 color = sky(q);
  float blur = clamp(log2(1.+rough*420.),0.,4.);
  vec4 land = vec4(0.);
  vec3 lights = vec3(0.);
  for (int i=0;i<5;i++) {
    float s = (float(i)-2.)*.5;
    vec2 uv = vec2(q.x/1586.,(q.y+s*(5.+rough*210.)-440.)/210.);
    vec4 t = textureLod(uRange,vec2(clamp(uv.x,.002,.998),clamp(uv.y,.0,.86)),blur*.8)*step(0.,uv.y);
    land += t*.2;
    // Only the lamps are warmer than they are blue.
    lights += vec3(1.,.70,.34)*max(0.,t.r-t.b*1.02)*step(.70,uv.y);
  }
  color = color*(1.-land.a)+land.rgb*vec3(.78,.90,.94);
  return color+lights*2.3;
}

// The near point's waterline, in its own pixels. The spit on the end of it sits higher than the point does.
float waterline(float x) { return mix(746.-.010*x,707.5,smoothstep(520.,585.,x)); }

void main() {
  vec2 q = uStrip.xy+at*uStrip.zw;
  float down = max(.35,q.y-horizon);
  vec3 view = vec3((q.x-middle)/lens,-down/lens,1.);
  vec2 p = view.xz*eye/-view.y;
  float away = p.y;
  view = normalize(view);

  // Cat's paws: the breeze roughs some of the lake up and leaves the rest like glass.
  float gust = noise(p*vec2(.016,.021)+vec2(uTime*.018,-uTime*.030))*.64+noise(p*vec2(.055,.066)-vec2(uTime*.036,uTime*.044))*.36;
  float wind = mix(.26,1.16,smoothstep(.32,.70,gust));
  vec2 slope = vec2(0.);
  float rough = 0.;
  vec3 set[4] = vec3[4](vec3(.0091,.0128,.60),vec3(.031,.040,.90),vec3(.108,.098,.84),vec3(.33,.29,.50));
  vec2 blow[4] = vec2[4](vec2(.003,-.008),vec2(-.010,-.020),vec2(.024,-.040),vec2(-.042,-.088));
  for (int i=0;i<4;i++) {
    float turn = float(i)*.47-.5, c = cos(turn), s = sin(turn);
    mat2 spin = mat2(c,-s,s,c);
    vec4 t = texture(uWaves,spin*p*set[i].xy+blow[i]*uTime);
    float tall = ${STEEP.toFixed(1)}*.050*set[i].z*wind;
    vec2 w = (t.rg*2.-1.)*tall;
    slope += w*spin;
    rough += max(0.,(t.b+t.a)*tall*tall-dot(w,w));
  }

  // Rings from a hand or a stone, the same packet of short waves the hero's are.
  float crest = 0., trough = 0.;
  for (int i=0;i<${NIGHT_RINGS};i++) {
    if (i >= uRings) break;
    vec4 ring = uRing[i];
    // Sized by how far off it is, so it opens at the same pace anywhere on the lake, and drawn rounder than it would
    // look from this low, so you can tell it's a ring.
    float size = max(1.,ring.y/13.);
    vec2 to = (p-ring.xy)*vec2(1.,.42)/size;
    float r = length(to), front = .12+.80*ring.z, width = .10+.105*ring.z;
    float ahead = (r-front)/width;
    if (abs(ahead) > 3.2) continue;
    float packet = exp(-ahead*ahead)*ring.w*exp(-.62*ring.z)/(.5+.55*r);
    float swing = sin((r-front)*(23.-5.5*min(ring.z,2.)));
    slope += to/max(r,.02)*packet*swing*.62;
    // Fine lines, the way the plate would cut them. They thin as the ring opens.
    crest += packet*smoothstep(.52,.96,swing);
    trough += packet*smoothstep(.45,.95,-swing);
  }

  vec3 n = normalize(vec3(-slope.x,1.,-slope.y));
  float facing = clamp(dot(-view,n),0.,1.);
  float fresnel = .02+.98*pow(1.-facing,5.);
  fresnel = mix(fresnel,min(fresnel,.72),smoothstep(0.,.016,rough));

  vec3 back = reflect(view,n);
  back.y = abs(back.y)+sqrt(rough)*.42;
  vec2 seen = vec2(middle+lens*back.x/max(.2,back.z),horizon-lens*back.y/max(.2,back.z));
  vec3 image = mirror(seen,sqrt(rough));

  // Deep water, a shade greener where the light gets into the back of a wave.
  vec3 body = mix(vec3(.020,.105,.235),vec3(.045,.190,.385),smoothstep(16.,210.,away));
  body += vec3(.006,.050,.070)*smoothstep(-.02,.16,slope.y);
  vec3 color = mix(body,image,clamp(fresnel*1.10+.10,0.,1.));

  // The moon's path. Glints on real waves close in, then their roughness spreads it, then flat dashes of ink.
  float risen = smoothstep(horizon-120.,horizon-196.,uMoon.y);
  vec3 moon = normalize(vec3((uMoon.x-middle)/lens,(horizon-uMoon.y)/lens,1.));
  vec3 half_ = normalize(moon-view);
  vec2 want = -half_.xz/half_.y-slope*vec2(.80,.94);
  float spread = rough+.0021+.0012*smoothstep(20.,240.,away);
  float path = exp(-.5*(want.x*want.x*.78+want.y*want.y*.24)/spread)*risen;
  vec2 dash = vec2((q.x-uMoon.x)*mix(.017,.034,smoothstep(190.,16.,down)),log(away)*44.-uTime*.40);
  float bar = noise(dash+vec2(noise(dash*.31)*3.,0.))*.68+noise(dash*vec2(2.3,2.1)+7.)*.32;
  float cut = path*(.30+1.20*bar);
  color += vec3(.10,.17,.25)*path*.55;
  color = mix(color,vec3(.45,.60,.78),smoothstep(.27,.35,cut)*.55);
  color = mix(color,vec3(.83,.86,.82),smoothstep(.48,.56,cut)*.90);
  color = mix(color,vec3(1.,.985,.90),smoothstep(.80,.88,cut));

  // Loose glints off the path, each one a facet that turns to the moon for a moment.
  vec2 cell = vec2(q.x*.085,log(away)*58.), id = floor(cell);
  float spark = hash(id), beat = sin(uTime*(1.1+spark*2.3)+spark*61.);
  vec2 off = (fract(cell)-.5)*vec2(1.,1.9);
  float wide = exp(-pow((q.x-uMoon.x)/(150.+down*1.5),2.));
  color += vec3(.72,.83,.95)*step(.90-.16*wide,spark)*smoothstep(.55,1.,beat)*exp(-dot(off,off)*vec2(17.).x)*(.16+.70*wide)*risen;
  // The side of each ring that faces the moon is lit, and the other side is in its own shade.
  // The wind waves they run over break the line up. In the moon's path they're cream like the rest of it.
  crest *= .30+1.05*smoothstep(.22,.72,noise(vec2(q.x*.075,log(away)*52.)+slope*6.));
  color += mix(vec3(.40,.53,.69),vec3(.95,.93,.82),clamp(path*1.6,0.,1.))*min(crest,.75)*.92;
  color *= 1.-.42*min(trough,.8);

  // Under the near point the lake is the point, upside down and pulled about.
  vec2 near = q*uPoint.x+uPoint.yz;
  float line = waterline(near.x), under = near.y-line;
  if (near.x < 838. && under > -6.) {
    vec2 uv = vec2(near.x+slope.x*150.,line-max(0.,under)*.92+slope.y*120.);
    float soft = 1.+under*.035;
    vec4 land = vec4(0.);
    for (int i=0;i<3;i++) land += textureLod(uIsland,vec2(uv.x/840.,(uv.y-590.+float(i-1)*soft*2.4)/166.),clamp(soft*.8,0.,3.))/3.;
    float hold = smoothstep(104.,8.,under)*smoothstep(838.,800.,near.x)*(.86-.34*smoothstep(0.,.02,rough));
    // In the notch where the spit leaves the point there's no telling whose reflection it is.
    hold *= 1.-exp(-pow((near.x-552.)/46.,2.));
    color = mix(color,land.rgb/max(.02,land.a)*vec3(.62,.72,.92),land.a*hold);
    // Where it meets the land: a dark wet edge, then a thread of light on the wash.
    float met = 1.-exp(-pow((near.x-552.)/40.,2.));
    color *= 1.-.45*met*exp(-max(0.,under)*.32);
    color += met*vec3(.30,.42,.55)*exp(-pow((under-3.4-2.2*noise(vec2(near.x*.06,uTime*.35)))*.75,2.))*.30;
  }

  // Night air off the far shore, and the line where the water stops.
  color = mix(color,vec3(.115,.255,.470),.62*exp(-down*.060));
  color += vec3(.32,.46,.62)*.34*exp(-pow((down-2.2)*.7,2.));

  // The plate's own tooth.
  vec2 css = gl_FragCoord.xy*uPixel;
  color *= 1.+(noise(css*.9)-.5)*.070+(noise(css*vec2(.10,.42))-.5)*.040;
  color += (hash(gl_FragCoord.xy)-.5)/255.;
  pixel = vec4(color,1.);
}`;
