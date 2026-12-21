import { useLayoutEffect, useRef, type RefObject } from 'react';
import { nudge } from '../avenue/feel';
import { pineMask } from './lake/landscape';

export type DrawLight = (frame: {
  now: number; width: number; vh: number; scroll: number; progress: number;
  marks: number[]; vel: number; mx: number; my: number;
}) => void;

const vertex = `#version 300 es
out vec2 uv;
void main() {
  vec2 p = vec2((gl_VertexID << 1) & 2,gl_VertexID & 2);
  gl_Position = vec4(p*2.-1.,0.,1.);
  uv = vec2(p.x,1.-p.y);
}`;

const fragment = `#version 300 es
precision highp float;
in vec2 uv;
out vec4 pixel;
uniform vec2 uSize, uPointer, uDusk;
uniform vec3 uChapters;
uniform float uTime, uTravel, uScroll, uVelocity;
uniform sampler2D uPine;

float hash(vec2 p) {
  vec3 q = fract(p.xyx * vec3(.1031,.1030,.0973));
  q += dot(q,q.yzx + 33.33);
  return fract((q.x+q.y)*q.z);
}

// The height and both partial derivatives of a mineral grain.
vec3 relief(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  vec2 s = f*f*(3.-2.*f);
  float a = hash(i), b = hash(i+vec2(1,0));
  float c = hash(i+vec2(0,1)), d = hash(i+1.);
  float k = a-b-c+d;
  return vec3(a + dot(vec2(b-a,c-a),s) + k*s.x*s.y,
    6.*f*(1.-f)*(vec2(b-a,c-a)+k*s.yx));
}

float fbm(vec2 p) {
  float value = 0.;
  float weight = .55;
  for (int i=0;i<4;i++) {
    value += weight*relief(p).x;
    p = mat2(1.61,1.19,-1.19,1.61)*p+5.32;
    weight *= .48;
  }
  return value;
}

// Project the needles cut from the actual overlook. The distant silhouette
// travels less, and a wider penumbra softens the gaps between its branches.
float pine(vec2 p, float depth, float wind) {
  p.x += (.025 + .048*p.y)*wind + .009*sin(p.y*19.+wind*3.);
  p.y += wind*.027*(1.-p.x);
  vec2 taper = smoothstep(vec2(0.),vec2(.04),p) * (1.-smoothstep(vec2(.89,.68),vec2(1.,.92),p));
  return textureLod(uPine,p,depth).a * taper.x*taper.y;
}

float windowLight(vec2 p) {
  vec2 glass = p + .012*uPointer;
  float across = glass.x + .40*glass.y;
  float sill = glass.y - .13*glass.x;
  float bars = smoothstep(.009,.055,abs(across-.38)) * smoothstep(.012,.048,abs(across-1.22));
  float frame = smoothstep(-.17,.15,sill)*(1.-smoothstep(.72,1.04,sill));
  float gust = .52*sin(uTime*.68)+.24*sin(uTime*1.3+.27)+.19*sin(.29*uTime);
  float aspect = clamp(uSize.x/uSize.y,.68,1.9);
  vec2 q = (p-.5)*vec2(aspect,1.)+.5;
  vec2 warp = vec2(fbm(q*3.8+gust*.018),fbm(q.yx*4.6-2.3));
  float leaves = fbm(7.3*q+warp*1.32+vec2(gust*.08,gust*.12));
  float outer = smoothstep(.21,.85,length(q-.5));
  float shade = smoothstep(.30,.64,leaves)*outer;
  vec2 near = vec2(p.x*aspect,q.y) + uPointer*.018 + warp*.017;
  vec2 far = vec2((1.-p.x)*aspect,q.y) + uPointer*.006 + warp*.041;
  vec2 tips = vec2(.51-1.07*near.x+.12*(near.y-.5),.13+.60*near.y+.10*near.x);
  vec2 branches = vec2(.57-.96*far.x+.18*far.y,.09+.52*far.y+.09*far.x);
  float a = pine(tips,1.15+1.42*near.y,gust);
  float b = pine(branches,2.75+1.1*far.y,-gust*.55);
  return (.54+.46*bars*frame)*(1.-.60*a)*(1.-.67*b)*(1.-.44*shade);
}

// GGX distribution with Smith masking and Schlick Fresnel. The facets of
// the blind emboss are smoother than the surrounding travertine.
float ggx(vec3 n, vec3 v, vec3 l, float roughness) {
  vec3 h = normalize(v+l);
  float nh = max(0.,dot(n,h)), nv = max(.01,dot(n,v)), nl = max(.01,dot(n,l));
  float a2 = pow(roughness,4.);
  float denom = 1.+(a2-1.)*nh*nh;
  float distribution = a2/(3.141593*denom*denom);
  float visibility = .5/(nl*sqrt(nv*nv*(1.-a2)+a2)+nv*sqrt(nl*nl*(1.-a2)+a2));
  float fresnel = .04+.96*pow(max(0.,1.-dot(v,h)),5.);
  return nl*distribution*visibility*fresnel;
}

// A single scattering approximation. Longer paths through the low sun
// attenuate blue first. Aerosols scatter into the forward lobe.
vec3 atmosphere(float low, float cosine) {
  vec3 betaR = vec3(.058,.135,.331);
  float betaM = .091, g = .72;
  float rayleigh = .75*(1.+cosine*cosine);
  float mie = (1.-g*g)/pow(1.+g*g-2.*g*cosine,1.5);
  vec3 extinction = betaR+betaM;
  vec3 transmission = exp(-extinction*(1.+4.*low));
  vec3 incoming = (1.-transmission)*(betaR*rayleigh+betaM*mie)/extinction;
  return transmission*vec3(1.,.84,.65) + .22*incoming;
}

// Offset contours around a tilted basin with a narrow waist and an inlet
// on its southwest shore. Distances along each facet are in screen pixels.
vec3 engraving(vec2 world, vec3 eye, vec3 ray) {
  vec2 b = world / vec2(415.,665.);
  b.x -= .18*b.y + .16*sin(3.1*b.y-.32) + .075*sin(6.*b.y);
  float inlet = length((b-vec2(-.67,.58))*vec2(.6,1.45));
  float shelf = length(b) + .135*exp(-inlet*8.);
  float altitude = 23.*(shelf + .095*relief(b*3.2).x + .028*relief(b*10.8).x + .009*relief(b*23.).x);
  vec2 slope = vec2(dFdx(altitude),-dFdy(altitude));
  float width = max(.0001,length(slope));
  float distance = (fract(altitude+.5)-.5)/width;
  float bevel = distance * exp(-1.55*distance*distance);
  vec3 normal = normalize(vec3(-1.48*bevel*slope/width,1.));
  float glint = min(1.,ggx(normal,eye,ray,.22)*1.45);
  float edge = exp(-1.6*distance*distance);
  return (vec3(1.,.74,.33)*glint*abs(bevel)*.77 - vec3(.054,.07,.09)*edge
    + bevel*.084)*(1.-smoothstep(.16,.31,width));
}

void main() {
  vec2 point = uv*uSize;
  float room = smoothstep(-.35,.50,(point.y-uChapters.x)/uSize.y);
  float paper = smoothstep(-.57,.41,(point.y-uChapters.y)/uSize.y);
  float afterglow = smoothstep(-.52,.73,(point.y-uChapters.z)/uSize.y);
  float dusk = clamp((point.y-uDusk.x)/max(1.,uDusk.y-uDusk.x),0.,1.);
  vec3 midnight = vec3(8.,25.,48.)/255.;
  if (dusk >= .995) {
    pixel = vec4(midnight,1.);
    return;
  }

  vec2 world = point-.5*uSize + vec2(0.,uTravel*.19);
  vec2 lens = uv + vec2(.065,.20)*((uTravel-uSize.y*1.45)/uSize.y);
  lens.y += .008*uVelocity;
  float key = paper < 1. ? windowLight(lens) : 1.;
  vec3 bed = relief(world*vec2(.014,.048));
  vec3 cavities = relief(world*.217+bed.x);
  vec3 tooth = relief(world*.74);
  float pores = smoothstep(.70,.96,cavities.x);
  vec2 slope = .024*bed.yz + (.031+.087*pores)*cavities.yz + .04*tooth.yz;
  vec3 normal = normalize(vec3(-slope,1.));
  float azimuth = .48 + uScroll*1.55 + .09*uPointer.x;
  vec3 ray = normalize(vec3(cos(azimuth),-sin(azimuth),.85+.12*uPointer.y));
  vec3 eye = normalize(vec3(.5-uv + vec2(0.,uVelocity*.12),1.));
  float diffuse = dot(normal,ray)/ray.z;
  float gloss = min(.54,ggx(normal,eye,ray,.34));
  vec2 cell = floor(gl_FragCoord.xy);
  float dither = (hash(cell)-hash(cell+vec2(19.4,73.1)))/255.;
  float grain = (tooth.x-.5)*.035;
  float striation = (bed.x-.5)*.032 + (cavities.x-.5)*.047 - .056*pores;
  vec3 wall = mix(vec3(.685,.575,.461),vec3(1.,.92,.773),key);
  wall += vec3(1.,.83,.54)*(.31*gloss+.31*key*(diffuse-1.)) + .86*striation;
  vec2 glow = (uv-vec2(.72,.58)-.06*uPointer)*vec2(1.24,.92);
  float sun = exp(-3.5*dot(glow,glow));
  wall += vec3(.051,.034,.019)*sun;
  vec3 sky = atmosphere(clamp(.35+dusk*.65 + (1.-room)*.24,0.,1.),.45+.53*sun);
  vec3 color = mix(vec3(.794,.666,.499)+vec3(.24,.24,.26)*sky,wall,room);

  vec3 cotton = vec3(.955,.925,.86) + vec3(.051,.052,.07)*sun;
  vec2 map = world - vec2(-uSize.x*.16,uSize.y*.92);
  map += vec2(sin(uTime*.14)*2.,uScroll*52.)+uPointer*5.;
  cotton += engraving(map,eye,ray)*(1.-afterglow)*(.56+.44*smoothstep(.18,.5,abs(uv.x-.5)));
  cotton += striation*.24+.010*gloss;
  color = mix(color,cotton,paper);
  color = mix(color,vec3(.988,.867,.731)+.04*sun,.64*afterglow);
  float fade = dusk + .10*dusk*(1.-dusk)*(2.*uv.x-1.);
  color = mix(color,vec3(.956,.70,.55),smoothstep(.0,.4,fade));
  color = mix(color,vec3(.53,.49,.60),smoothstep(.21,.62,fade));
  color = mix(color,vec3(.17,.25,.40),smoothstep(.44,.80,fade));
  color += (.15*sky-.045)*afterglow;
  color = mix(color+grain*(1.-smoothstep(.18,.7,fade))+dither,midnight,smoothstep(.60,.985,fade));
  pixel = vec4(color,1.);
}`;

function mount(canvas: HTMLCanvasElement, light: RefObject<DrawLight | null>) {
  const gl = canvas.getContext('webgl2', { antialias:false, alpha:false, depth:false });
  if (!gl) return;
  const program = gl.createProgram();
  const pine = gl.createTexture();
  function dispose() {
    light.current = null;
    delete canvas.dataset.live;
    gl?.deleteTexture(pine);
    gl?.deleteProgram(program);
  }
  if (!program || !pine) { dispose(); return; }
  for (const [type,source] of [[gl.VERTEX_SHADER,vertex],[gl.FRAGMENT_SHADER,fragment]] as const) {
    const shader = gl.createShader(type);
    if (!shader) { dispose(); return; }
    gl.shaderSource(shader,source);
    gl.compileShader(shader);
    gl.attachShader(program,shader);
    gl.deleteShader(shader);
  }
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program,gl.LINK_STATUS)) {
    console.warn('Tahoe light shader',gl.getProgramInfoLog(program));
    dispose();
    return;
  }
  gl.useProgram(program);
  gl.bindTexture(gl.TEXTURE_2D,pine);
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR);
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);
  gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,1,1,0,gl.RGBA,gl.UNSIGNED_BYTE,new Uint8Array(4));
  const location = (name: string) => gl.getUniformLocation(program,name);
  const size = location('uSize'), pointer = location('uPointer'), time = location('uTime');
  const travel = location('uTravel'), velocity = location('uVelocity'), scroll = location('uScroll');
  const chapters = location('uChapters'), dusk = location('uDusk');

  const draw: DrawLight = ({ now, width, vh, scroll: y, progress, marks, vel, mx, my }) => {
    const scale = Math.min(devicePixelRatio,1.5,Math.sqrt(1_650_000/(width*vh)));
    const w = Math.round(width*scale), h = Math.round(vh*scale);
    if (canvas.width !== w || canvas.height !== h) {
      canvas.width = w;
      canvas.height = h;
      gl.viewport(0,0,w,h);
    }
    gl.uniform2f(size,width,vh);
    gl.uniform2f(pointer,mx,my);
    gl.uniform1f(time,now*.001);
    gl.uniform1f(travel,y);
    gl.uniform1f(scroll,progress);
    gl.uniform1f(velocity,vel);
    gl.uniform3f(chapters,marks[0],marks[1],marks[2]);
    gl.uniform2f(dusk,marks[3],marks[4]);
    gl.drawArrays(gl.TRIANGLES,0,3);
    if (!canvas.hasAttribute('data-live')) canvas.dataset.live = '';
  };
  light.current = draw;
  const image = document.querySelector<HTMLImageElement>('.th-print img');
  image?.decode().then(() => {
    if (light.current !== draw) return;
    gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,pineMask(image));
    gl.generateMipmap(gl.TEXTURE_2D);
  }).catch(() => { /* The projected window still lights the stone. */ });
  nudge();
  return dispose;
}

export default function ScrollLight({light}: {light: RefObject<DrawLight | null>}) {
  const canvas = useRef<HTMLCanvasElement>(null);
  useLayoutEffect(() => {
    if (!window.WebGL2RenderingContext || !window.matchMedia) return;
    const element = canvas.current!;
    const motion = matchMedia('(prefers-reduced-motion: reduce)');
    let dispose: (() => void) | undefined;
    function start() {
      dispose?.();
      dispose = motion.matches ? undefined : mount(element,light);
    }
    function lost(event: Event) {
      event.preventDefault();
      dispose?.();
      dispose = undefined;
    }
    start();
    motion.addEventListener('change',start);
    element.addEventListener('webglcontextlost',lost);
    element.addEventListener('webglcontextrestored',start);
    return () => {
      dispose?.();
      motion.removeEventListener('change',start);
      element.removeEventListener('webglcontextlost',lost);
      element.removeEventListener('webglcontextrestored',start);
    };
  }, [light]);
  return <canvas ref={canvas} className="th-light" aria-hidden="true" />;
}
