import { BED, STEEP } from './tiles';

export const MOST_RINGS = 14;

export const vertex = `#version 300 es
out vec2 at;
void main() {
  vec2 p = vec2((gl_VertexID << 1) & 2,gl_VertexID & 2);
  at = vec2(p.x,1.-p.y);
  gl_Position = vec4(p*2.-1.,0.,1.);
}`;

/* Everything is measured in plate heights: x runs right, y runs down, and the plate is 1 tall. On the water, x and z are
   metres from the eye, which stands at the edge of the lake. */
export const fragment = `#version 300 es
precision highp float;
in vec2 at;
out vec4 pixel;
uniform sampler2D uWaves, uLight, uBed, uSierra, uGranite;
uniform vec4 uCrop;
uniform vec2 uSun, uPine;
uniform float uTime, uHorizon, uShore, uCentre, uEye, uLens, uRight, uRange, uTree, uPixel, uDusk;
uniform vec4 uRing[${MOST_RINGS}];
uniform int uRings;

const vec3 paper = vec3(250.,247.,239.)/255.;
const vec3 cream = vec3(1.,.925,.785);
const vec3 apricot = vec3(.992,.80,.615);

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

// Four bilinear taps for a sharp cubic. The painted layers are smaller than a retina screen.
vec4 crisp(sampler2D map, vec2 uv) {
  vec2 size = vec2(textureSize(map,0)), p = uv*size-.5, f = fract(p);
  p -= f;
  vec2 f2 = f*f, f3 = f2*f;
  vec2 w0 = -.4*f3+.8*f2-.4*f, w1 = 1.6*f3-2.6*f2+1., w2 = -1.6*f3+2.2*f2+.4*f, w3 = .4*f3-.4*f2;
  vec2 w12 = w1+w2, a = (p-.5)/size, b = (p+.5+w2/w12)/size, c = (p+2.5)/size;
  vec4 sum = textureLod(map,b,0.)*w12.x*w12.y+textureLod(map,vec2(b.x,a.y),0.)*w12.x*w0.y
    +textureLod(map,vec2(a.x,b.y),0.)*w0.x*w12.y+textureLod(map,vec2(c.x,b.y),0.)*w3.x*w12.y+textureLod(map,vec2(b.x,c.y),0.)*w12.x*w3.y;
  float weight = w12.x*w12.y+w12.x*w0.y+w0.x*w12.y+w3.x*w12.y+w12.x*w3.y;
  return clamp(sum/weight,0.,1.);
}

vec2 onRange(vec2 q) { return vec2(1.+(q.x-uRight)*uRange/2048.,(184.+(q.y-uHorizon)*uRange)/194.); }
vec2 onRock(vec2 q) { return vec2(1.+(q.x-uPine.x)*uTree/346.,1.+(q.y-uPine.y)*uTree/872.); }

// How red the sun has got. It goes by its own height over the ridge, so it's an ember by the time it touches.
float ember() { return max(uDusk,1.-smoothstep(.58,1.08,(uHorizon-uSun.y)*uRange/184.)); }

vec3 sky(vec2 q) {
  float up = (uHorizon-q.y)/uHorizon;
  vec3 color = mix(apricot,cream,smoothstep(-.02,.62,up));
  vec2 far = (q-uSun)*vec2(.8,1.25);
  color += vec3(.03,-.035,-.13)*exp(-dot(far,far)*7.);
  // The last of the light: rose along the ridge, a cooler peach over your head.
  vec3 late = mix(vec3(.965,.545,.42),vec3(.945,.79,.735),smoothstep(-.02,.62,up));
  late += vec3(.05,.07,-.03)*exp(-dot(far,far)*5.);
  color = mix(color,late,uDusk*.78);
  // Air lit by the sun: a low wide band of it along the ridge, then a warmer ring closer in. Both redden as it goes.
  float low = ember();
  vec2 d = q-uSun, band = d*vec2(1.75,3.5);
  color = mix(color,mix(vec3(1.,.745,.515),vec3(1.,.555,.385),low),exp(-dot(band,band))*(.40+.30*low));
  float r = length(d*vec2(.90,1.));
  return mix(color,mix(vec3(1.,.690,.395),vec3(1.,.480,.270),low),exp(-r*9.5)*.62);
}

const float disc = .0335;

// The glare round the sun, tight then loose. It's behind the disc and brightest at its edge, so the edge has no line.
vec3 glare(vec3 color, float r, float low) {
  float t = max(0.,r-disc);
  color = mix(color,mix(vec3(1.,.700,.360),vec3(1.,.470,.235),low),exp(-t*17.)*.62);
  return mix(color,mix(vec3(1.,.835,.500),vec3(1.,.630,.310),low),exp(-t*58.)*.96);
}

// White hot in the middle, gold, then orange toward the limb, where you're looking through more of the air.
vec3 sun(vec3 color, vec2 q) {
  // Low down the air bends it a little flat.
  float low = ember();
  vec2 d = (q-uSun)*vec2(1.,1.+.09*low);
  float r = length(d);
  color = glare(color,r,low);
  r /= disc;
  vec3 limb = mix(vec3(1.,.845,.510),vec3(1.,.600,.270),low);
  vec3 gold = mix(vec3(1.,.925,.670),vec3(1.,.735,.390),low);
  vec3 core = mix(vec3(1.,.995,.930),vec3(1.,.900,.640),low);
  vec3 body = mix(core,gold,smoothstep(.30,.80,r));
  body = mix(body,limb,smoothstep(.66,1.,r));
  return mix(color,body,1.-smoothstep(.93-uPixel/disc,1.05+uPixel/disc,r));
}

// What a ray leaving the water sees. Low ones see the range, higher ones the sky over your own head, which is blue.
vec3 overhead(vec2 q, float blur) {
  float up = max(0.,uHorizon-q.y);
  vec3 color = mix(sky(vec2(q.x,max(q.y,.02))),vec3(.50,.70,.83),smoothstep(.16,.95,up));
  vec2 uv = onRange(q);
  vec4 land = textureLod(uSierra,vec2(clamp(uv.x,.002,.998),uv.y),blur)*step(0.,uv.y)*step(uv.y,.955);
  return color*(1.-land.a)+land.rgb*vec3(.86,.92,1.);
}

// Metres of water over the bottom, by metres from the edge.
float deep(float out_) {
  float a = max(0.,out_);
  return .13*a+.030*a*a/(1.+.045*a);
}

// Two swells that never quite agree, so the edge of the lake never comes in the same way twice.
float edge(float x) {
  return uEye*uLens/(uShore-uHorizon)+.55*(noise(vec2(x*.42,3.))-.5)+.16*(noise(vec2(x*1.9,8.))-.5)
    +.13*sin(uTime*.62+x*.55+2.*noise(vec2(x*.3,1.)))+.08*sin(uTime*.41-x*.31+1.3);
}

vec3 bottom(vec2 p, float depth, float blur, out float rock) {
  vec4 map = textureGrad(uBed,p/${BED.across.toFixed(1)},dFdx(p)*blur,dFdy(p)*blur);
  rock = smoothstep(.015,.05,map.r);
  vec2 tilt = map.gb*2.-1.;
  vec3 n = vec3(-tilt.x,sqrt(max(.02,1.-dot(tilt,tilt))),-tilt.y);
  float lit = dot(n,normalize(vec3(.40,.72,.56)));
  // Three flat inks and a speckle, the way the granite on the bank is printed.
  float grain = noise(p*71.)*.55+noise(p*163.)*.45;
  float speck = noise(p*38.+map.a*40.);
  float seam = abs(noise(p*vec2(1.7,2.6)+map.a*9.+noise(p*6.)*.35)-.5);
  float tone = lit+(grain-.5)*.30+(map.a-.5)*.10;
  vec3 stone = mix(vec3(.10,.15,.33),vec3(.36,.38,.55),smoothstep(.16,.24,tone));
  stone = mix(stone,vec3(.72,.67,.72),smoothstep(.52,.60,tone));
  stone = mix(stone,vec3(1.,.86,.66),smoothstep(.84,.90,tone));
  stone *= 1.-.50*smoothstep(.70,.78,speck)*smoothstep(.2,.5,lit);
  stone *= 1.-.55*smoothstep(.030,.012,seam);
  float ripple = noise(vec2(p.x*1.2+noise(p*.8)*2.,p.y*9.));
  vec3 sand = mix(vec3(.94,.88,.76),vec3(1.,.965,.88),ripple*.6+grain*.4);
  // Each stone sits in a little of its own shade.
  float under = textureLod(uBed,(p+vec2(.10,-.13))/${BED.across.toFixed(1)},4.).r;
  sand *= 1.-.55*smoothstep(.03,.34,under);
  return mix(sand,stone,rock);
}

vec3 lake(vec2 q) {
  float down = max(.0006,q.y-uHorizon);
  vec3 view = vec3((q.x-uCentre)/uLens,-down/uLens,1.);
  vec2 p = view.xz*uEye/-view.y;
  float away = p.y;
  view = normalize(view);

  float out_ = away-edge(p.x);
  float cover = smoothstep(-.012,.02,out_), shallow = smoothstep(0.,5.,out_);

  // Cat's paws: the breeze roughs some of the lake up and leaves the rest like glass.
  float gust = noise(p*vec2(.035,.055)+vec2(uTime*.021,-uTime*.034))*.65+noise(p*vec2(.12,.16)-vec2(uTime*.04,uTime*.05))*.35;
  float wind = mix(.20,1.18,smoothstep(.34,.72,gust))*mix(.42,1.,shallow);
  vec2 slope = vec2(0.);
  float rough = 0.;
  vec3 set[4] = vec3[4](vec3(.017,.031,.62),vec3(.064,.083,.88),vec3(.23,.205,.80),vec3(.71,.63,.42));
  vec2 blow[4] = vec2[4](vec2(.004,-.011),vec2(-.013,-.026),vec2(.031,-.052),vec2(-.05,-.11));
  for (int i=0;i<4;i++) {
    float turn = float(i)*.47-.5, c = cos(turn), s = sin(turn);
    mat2 spin = mat2(c,-s,s,c);
    vec4 t = texture(uWaves,spin*p*set[i].xy+blow[i]*uTime);
    vec2 w = (t.rg*2.-1.)*${STEEP.toFixed(1)}*.052*set[i].z*wind;
    float power = (t.b+t.a)*pow(${STEEP.toFixed(1)}*.052*set[i].z*wind,2.);
    slope += w*spin;
    rough += max(0.,power-dot(w,w));
  }

  // Rings from anything that touches the water. A packet of short waves running out ahead of longer ones.
  float touched = 0.;
  for (int i=0;i<${MOST_RINGS};i++) {
    if (i >= uRings) break;
    vec4 ring = uRing[i];
    vec2 to = p-ring.xy;
    float r = length(to), front = .16+.92*ring.z, width = .13+.17*ring.z;
    float ahead = (r-front)/width;
    if (abs(ahead) > 3.2) continue;
    float packet = exp(-ahead*ahead)*ring.w*exp(-.62*ring.z)/(.5+.55*r);
    // Rings too fine for this distance fade before they alias.
    packet *= 1.-smoothstep(.12,.34,away*away/(uEye*uLens)*uPixel*2.);
    slope += to/max(r,.02)*packet*sin((r-front)*(15.-3.*min(ring.z,2.)));
    touched += packet;
  }

  vec3 n = normalize(vec3(-slope.x,1.,-slope.y));
  float facing = clamp(dot(-view,n),0.,1.);
  float fresnel = .02+.98*pow(1.-facing,5.);
  fresnel = mix(fresnel,min(fresnel,.62),smoothstep(0.,.02,rough));

  vec3 back = reflect(view,n);
  back.y = abs(back.y)+sqrt(rough)*.55;
  vec2 seen = vec2(uCentre+uLens*back.x/max(.2,back.z),uHorizon-uLens*back.y/max(.2,back.z));
  float blur = clamp(log2(1.+sqrt(rough)*uLens*uRange*.9),0.,4.6);
  vec3 mirror = overhead(seen,blur);

  // Down through the surface to the bottom, and back up through all that water. Red goes first.
  vec3 bent = refract(view,n,.75);
  float depth = deep(out_);
  vec2 landed = p+bent.xz*depth/-bent.y;
  depth = deep(landed.y-edge(landed.x));
  float rock = 0.;
  vec3 floor_ = vec3(.6);
  float path = depth*(1.+1./-bent.y);
  if (depth < 9.) {
    // Walk down to the first stone in the way.
    float tall = min(${BED.tall.toFixed(2)},depth*.92);
    vec2 slide = bent.xz/-bent.y;
    float low = depth;
    vec2 spot = landed;
    if (depth > .06) {
      for (int i=0;i<9;i++) {
        float h = tall*(1.-float(i)/9.);
        vec2 s = landed-slide*h;
        if (textureLod(uBed,s/${BED.across.toFixed(1)},1.).r*tall >= h) { spot = s; low = depth-h; break; }
      }
    }
    floor_ = bottom(spot,depth,.75,rock);
    path = low*(1.+1./-bent.y);
    path *= 1.-.35*rock;
    vec2 sway = vec2(uTime*.05,-uTime*.07);
    float net = min(texture(uLight,spot*.23+sway).r,texture(uLight,spot*vec2(-.20,.215)+sway.yx+.37).r)*4.;
    floor_ *= .86+smoothstep(.6,2.1,net)*.95*smoothstep(.02,.35,depth)*exp(-depth*.20);
  }
  vec3 clear = exp(-path*vec3(.36,.058,.050));
  vec3 body = mix(vec3(.10,.66,.68),vec3(.03,.245,.53),1.-exp(-depth*.24));
  body = mix(body,vec3(.055,.20,.43),smoothstep(14.,90.,away)*.7);
  vec3 color = floor_*clear+body*(1.-exp(-path*.17));
  color = mix(color,mirror,clamp(fresnel*1.12,0.,1.));

  // The sun's path. Close in it's real glints on real waves. Far out the waves are too small to see, so their
  // roughness spreads it instead.
  vec3 low = normalize(vec3((uSun.x-uCentre)/uLens,(uHorizon-uSun.y)/uLens,1.));
  // How much of it still clears the ridge.
  float lit = mix(.42,1.,smoothstep(.50,.98,(uHorizon-uSun.y)*uRange/184.));
  vec3 half_ = normalize(low-view);
  vec2 want = -half_.xz/half_.y-slope*vec2(.75,.9);
  float spread = rough+.0026+.0012*smoothstep(3.,40.,away);
  float path_ = exp(-.5*(want.x*want.x*.62+want.y*want.y*.26)/spread);
  // Printed as dashes, longer and closer together toward the horizon, like the light on the plate.
  vec2 dash = vec2((q.x-uSun.x)*mix(15.,30.,smoothstep(.30,.02,down)),log(away)*46.-uTime*.42);
  float bar = noise(dash+vec2(noise(dash*.31)*3.,0.))*.7+noise(dash*vec2(2.3,2.1)+7.)*.3;
  float cut = path_*(.34+1.18*bar)*mix(.80,1.,lit);
  float near = smoothstep(.4,3.4,out_);
  // Gold lies in the water either side of the path before any of it breaks into light.
  float sheen = exp(-.5*(want.x*want.x*.17+want.y*want.y*.10)/spread);
  float red = ember();
  vec3 warm = mix(vec3(1.,.735,.360),vec3(1.,.560,.290),red);
  color = mix(color,warm,(.30*sheen+.16*path_)*near*lit);
  color = mix(color,mix(vec3(.995,.740,.400),vec3(.990,.600,.310),red),smoothstep(.30,.36,cut)*.64*near);
  color = mix(color,mix(vec3(1.,.900,.640),vec3(1.,.800,.500),red),smoothstep(.52,.58,cut)*.92*near);
  color = mix(color,mix(vec3(1.,.985,.900),vec3(1.,.935,.740),red),smoothstep(.80,.88,cut)*near);
  // Single waves that catch it for a moment, thick in the path and thinning out to the sides.
  vec2 cell = vec2(p.x/away*78.,log(away)*30.), id = floor(cell), off = (fract(cell)-.5)*vec2(1.,2.1);
  float spark = hash(id), beat = sin(uTime*(1.2+spark*2.6)+spark*53.);
  color += vec3(1.,.90,.62)*step(.93-.22*sheen,spark)*smoothstep(.45,1.,beat)*exp(-dot(off,off)*20.)*(.05+1.1*sheen)*near*lit;
  color += vec3(1.,.93,.80)*clamp(touched,0.,1.)*max(0.,-slope.y)*1.5;

  // The haze off the far shore, and the line where the water stops.
  color = mix(color,vec3(.60,.73,.87),.55*exp(-down*62.));

  float damp = smoothstep(-.62,-.02,out_)*(1.-cover);
  float speck = hash(floor(p*vec2(150.,110.)));
  vec3 sand = mix(paper,vec3(.86,.79,.67),damp*.7)-(speck-.5)*.05*smoothstep(-2.4,-.1,out_);
  sand *= 1.-.16*exp(-pow((out_+.02)*26.,2.));
  color = mix(sand,color,cover);
  color += vec3(1.,.97,.90)*.42*exp(-pow((out_-.035)*34.,2.));
  return color;
}

void main() {
  vec2 q = uCrop.xy+at*uCrop.zw;
  vec3 color;
  if (q.y < uHorizon) {
    color = sky(q);
    // A few flat streaks of cloud either side of the sun, like the plate's.
    vec2 c = (q-uSun)*vec2(1.,1.);
    float streak = noise(vec2(q.x*7.+3.,q.y*92.))*.62+noise(vec2(q.x*23.,q.y*160.))*.38;
    float where = exp(-pow((c.y-.028)/.030,2.))*exp(-pow(c.x/.34,2.));
    // Rose in the body, and lit from below where it comes near the sun.
    vec3 cloud = mix(vec3(.985,.70,.555),vec3(1.,.855,.560),exp(-length(c*vec2(.55,1.))*13.)*.85);
    color = mix(color,cloud,smoothstep(.60,.66,streak*.62+where*.38)*.55*smoothstep(.12,.3,where));
    color = sun(color,q);
  } else color = lake(q);

  vec2 uv = onRange(q);
  if (uv.y > 0. && uv.y < 1. && uv.x > 0.) {
    vec4 land = crisp(uSierra,uv);
    // The foothills lose the sun first and the snow last.
    vec3 ridge = land.rgb*mix(vec3(1.),mix(vec3(.60,.62,.86),vec3(1.05,.80,.80),smoothstep(.55,.10,uv.y)),uDusk*.8);
    // Backlit: the crest nearest the sun takes its color, and the haze in front of it does too.
    vec2 off = (q-uSun)*vec2(1.,1.35);
    ridge += land.a*vec3(1.,.56,.24)*exp(-dot(off,off)*46.)*(.16+.26*uDusk)*smoothstep(.95,.15,uv.y);
    // And a little of the glow hangs in front of it.
    ridge = mix(ridge,land.a*mix(vec3(1.,.740,.480),vec3(1.,.540,.360),uDusk),exp(-dot(off,off)*30.)*.24*land.a);
    color = color*(1.-land.a)+ridge;
  }

  uv = onRock(q);
  if (uv.x > 0. && uv.x < 1.) {
    // The bank's shade on the water, then the bank. The needles move, the trunk hardly does.
    if (q.y > uHorizon && uv.y > .62) {
      vec2 back = vec2(uv.x+.012*sin(q.y*190.+uTime*1.3),1.79-uv.y+.52*(uv.x-.25)*step(.25,uv.x));
      vec4 own = textureLod(uGranite,vec2(back.x,min(back.y,.998)),2.)*step(back.y,1.);
      float near = textureLod(uGranite,vec2(uv.x+.03,min(uv.y-.035,.99)),5.).a;
      color *= 1.-.42*near*smoothstep(1.13,.95,uv.y)*smoothstep(.70,.86,uv.y);
      color = mix(color,own.rgb/max(.01,own.a),own.a*.34*smoothstep(1.12,.96,uv.y));
    }
    if (uv.y > 0. && uv.y < 1.) {
      float up = max(0.,.62-uv.y);
      uv.x += up*up*(.011*sin(uTime*.7)+.005*sin(uTime*1.9+uv.y*9.));
      vec4 bank = crisp(uGranite,uv);
      if (q.y > uHorizon) {
        float reach = uEye*uLens/(q.y-uHorizon);
        bank *= smoothstep(-.62,-.10,reach-edge((q.x-uCentre)/uLens*reach)+.35*(noise(q*vec2(60.,90.))-.5));
      }
      // Light off the water, playing on the stone just above it.
      float play = texture(uLight,vec2(uv.x*.5+uTime*.021,uv.y*.9-uTime*.034)).r*4.;
      bank.rgb += bank.a*vec3(.34,.27,.16)*smoothstep(1.25,2.1,play)*smoothstep(.80,.95,uv.y)*smoothstep(.62,.22,uv.x);
      color = color*(1.-bank.a)+bank.rgb;
    }
  }

  // Dusk comes up from the bottom of the lake, and stops short of the beach.
  color *= mix(vec3(1.),vec3(.82,.83,.97),uDusk*.55*smoothstep(uHorizon-.02,uHorizon+.05,q.y)*smoothstep(uShore,uShore-.22,q.y));

  // Cotton paper under all of it, gone by the time it meets the page.
  vec2 css = gl_FragCoord.xy*uPixel*900.;
  float last = smoothstep(.985,.93,at.y);
  color *= 1.+((noise(css*.9)-.5)*.045+(noise(css*vec2(.10,.42))-.5)*.022)*last;
  color = mix(paper,color,last);
  color += (hash(gl_FragCoord.xy)-.5)/255.;
  pixel = vec4(color,1.);
}`;
