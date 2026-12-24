import {
  Camera, CanvasTexture, HalfFloatType, Mesh, LinearFilter, PlaneGeometry, Scene, ShaderMaterial,
  Vector2, Vector4, WebGLRenderer, WebGLRenderTarget,
} from 'three';
import { H, W } from './landscape';

const vertexShader = `
varying vec2 st;
void main(){
  st=uv;
  gl_Position=vec4(position.xy,0.,1.);
}`;

const common = `
varying vec2 st;
uniform sampler2D field;
uniform float time;
const vec2 texel=1./vec2(256.,128.);
vec2 heightAt(vec2 p){return texture2D(field,p).rb;}
`;

// RG and BA hold the current and previous heights of the wake and the strike.
// Keep them separate so a splash never amplifies an overlapping pointer wake.
// At 120 Hz, sqrt(.38) is below the five-point stencil CFL limit of 1/sqrt(2).
const stepShader = common + `
uniform vec4 impulse;
void main(){
  vec4 state=texture2D(field,st);
  vec2 lap=heightAt(st+vec2(texel.x,0.))+heightAt(st-vec2(texel.x,0.))
           +heightAt(st+vec2(0.,texel.y))+heightAt(st-vec2(0.,texel.y))-4.*state.rb;
  vec2 edge=min(st,1.-st);
  float beach=1.-smoothstep(0.,.082,min(edge.x,edge.y));
  vec2 damping=vec2(.016,.012)+.34*beach;
  vec2 h=state.rb+(1.-damping)*(state.rb-state.ga)+.38*lap;
  h.x+=.000075*sin(st.x*112.+time*2.8)*sin(st.y*75.-time*4.9+st.x*39.);
  if(impulse.z!=0.){
    vec2 d=(st-impulse.xy)*vec2(2.,1.)/impulse.w;
    float r=length(d);
    float gaussian=exp(-dot(d,d));
    if(abs(impulse.z)>.5){
      float trough=exp(-7.*(r-1.2)*(r-1.2));
      float ridge=exp(-8.*(r-2.05)*(r-2.05));
      h.y+=1.26*impulse.z*(gaussian-.52*trough+.115*ridge);
    }else{
      h.x+=impulse.z*gaussian*(1.-dot(d,d));
    }
  }
  h=clamp(h*(1.-beach*.035),-3.,3.);
  gl_FragColor=vec4(h.x,state.r,h.y,state.b);
}`;

const optics = common + `
uniform sampler2D water, printMap;
uniform float night, column;
uniform vec2 plate;
float hash(vec2 p){
  vec3 q=fract(p.xyx*vec3(.1031,.1030,.0973));
  q+=dot(q,q.yzx+33.33);
  return fract((q.x+q.y)*q.z);
}
float value(vec2 p){
  vec2 i=floor(p),f=p-i;
  f*=f*(3.-2.*f);
  return mix(mix(hash(i),hash(i+vec2(1.,0.)),f.x),mix(hash(i+vec2(0.,1.)),hash(i+1.),f.x),f.y);
}
void main(){
  // Compress distance at the opposite shore. Impulses invert this same map.
  float d=1.-st.y;
  vec2 p=vec2(st.x,1.-d*(1.77-.77*d));
  vec2 dx=heightAt(p+vec2(texel.x,0.))-heightAt(p-vec2(texel.x,0.));
  vec2 dy=heightAt(p+vec2(0.,texel.y))-heightAt(p-vec2(0.,texel.y));
  vec2 wake=vec2(dx.x,dy.x), impact=vec2(dx.y,dy.y);
  float wind=sin(d*303.+st.x*42.+time*2.)+sin(st.x*103.-d*196.+time*3.1);
  vec2 breeze=vec2(.001,.003)*wind;
  vec2 slope=.48*wake+impact+breeze;
  vec2 bend=.27*wake+impact+breeze;
  vec3 n=normalize(vec3(-slope*vec2(1.25,2.7),1.));
  vec2 uv=clamp(st+bend*vec2(.097,.157),0.,1.);
  vec3 base=texture2D(water,uv).rgb;
  // Mirror the opposite ridge in lake coordinates before refracting it.
  vec2 reflection=vec2(st.x,1.-(622.-d*plate.y*.72)/plate.x);
  vec3 sky=texture2D(printMap,clamp(reflection+bend*.27,0.,1.)).rgb;
  vec3 eye=normalize(vec3((.5-st.x)*.57,-1.,.17+.46*d));
  float fresnel=.021+.979*pow(1.-clamp(dot(n,eye),0.,1.),5.);
  vec3 key=normalize(vec3((column-st.x)*1.8,1.,.25));
  vec3 halfVec=normalize(eye+key);
  vec2 tilt=(n-halfVec).xy;
  float gloss=exp(-dot(tilt*vec2(21.,85.),tilt));
  float energy=smoothstep(.002,.065,length(slope));
  vec3 metal=mix(vec3(1.,.80,.42),vec3(.70,.88,1.),night);
  vec3 color=mix(base,sky,(.18+.52*energy)*fresnel);
  color+=metal*gloss*(.17+fresnel)*(.16+.84*energy);
  color+=metal*energy*(.055+.36*max(0.,n.y)+.09*abs(n.x));
  // The painted path of light, laid back on the moving water in the same broken dashes.
  float across=abs(st.x-column)/(.024+.050*d);
  float along=log(.03+d)*34.;
  vec2 dash=vec2((st.x-column)*mix(46.,26.,d)+bend.x*3.,along-time*.32);
  float bar=.65*value(dash+vec2(2.*value(dash*.37),0.))+.35*value(dash*vec2(2.1,2.4)+5.);
  float path=exp(-across*across)*(.16+1.34*bar)*smoothstep(1.,.35,d);
  vec3 lit=mix(vec3(1.,.83,.55),vec3(.93,.90,.78),night);
  color=mix(color,lit,.34*smoothstep(.34,.40,path)+.40*smoothstep(.60,.66,path));
  gl_FragColor=vec4(color,1.);
}`;

export function createWater(print: HTMLCanvasElement, lake: HTMLCanvasElement, night: boolean) {
  if (!window.WebGL2RenderingContext) return;
  const canvas = document.createElement('canvas');
  const context = canvas.getContext('webgl2',{antialias:false,depth:false,alpha:false});
  if (!context || !context.getExtension('EXT_color_buffer_float')) return;
  const renderer = new WebGLRenderer({canvas,context});
  renderer.setClearColor(0,0);
  renderer.setSize(lake.width,lake.height,false);
  const target = () => new WebGLRenderTarget(256,128,{
    type:HalfFloatType,depthBuffer:false,magFilter:LinearFilter,minFilter:LinearFilter,
  });
  let current = target(), next = target();
  const geometry = new PlaneGeometry(2,2);
  const surface = new CanvasTexture(lake), image = new CanvasTexture(print);
  const uniforms = {
    field:{value:current.texture}, impulse:{value:new Vector4(0,0,0,1)},
    water:{value:surface}, printMap:{value:image}, time:{value:0},
    column:{value:.72}, night:{value:Number(night)}, plate:{value:new Vector2(H,lake.height)},
  };
  const material = (fragmentShader:string) => new ShaderMaterial({
    vertexShader,fragmentShader,uniforms,depthTest:false,depthWrite:false,
  });
  const step = material(stepShader), shade = material(optics);
  const quad = new Mesh(geometry,step);
  quad.frustumCulled = false;
  const scene = new Scene(), camera = new Camera();
  scene.add(quad);
  function dispose() {
    current.dispose();
    next.dispose();
    geometry.dispose();
    step.dispose();
    shade.dispose();
    surface.dispose();
    image.dispose();
    renderer.dispose();
    renderer.forceContextLoss();
  }
  for (const buffer of [current,next]) {
    renderer.setRenderTarget(buffer);
    if (context.checkFramebufferStatus(context.FRAMEBUFFER) !== context.FRAMEBUFFER_COMPLETE) {
      dispose();
      return;
    }
    renderer.clear();
  }
  renderer.setRenderTarget(null);
  const pulse = uniforms.impulse.value;
  function inject(u:number, v:number, strength:number, radius:number) {
    if (Math.abs(strength) >= Math.abs(pulse.z)) pulse.set(u,1-v*(1.77-.77*v),strength,radius);
  }
  let previous = 0, elapsed = 0;
  function render(t:number, column:number) {
    if (context!.isContextLost()) return lake;
    elapsed = Math.min(.05,elapsed+Math.max(0,t-previous));
    previous = t;
    quad.material = step;
    while (elapsed >= 1/120) {
      uniforms.time.value = t-elapsed;
      renderer.setRenderTarget(next);
      renderer.render(scene,camera);
      const swap = current;
      current = next;
      next = swap;
      uniforms.field.value = current.texture;
      pulse.z = 0;
      elapsed -= 1/120;
    }
    uniforms.column.value = column/W;
    quad.material = shade;
    renderer.setRenderTarget(null);
    renderer.render(scene,camera);
    return canvas;
  }
  // Upload both textures and compile the passes before the moon enters view.
  render(1/120,W*.7);
  return { render,inject,dispose };
}
