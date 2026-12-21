import {
  AdditiveBlending, BufferGeometry, DoubleSide, Float32BufferAttribute, Mesh, PerspectiveCamera,
  PlaneGeometry, Scene, ShaderMaterial, SphereGeometry, WebGLRenderer,
} from 'three';
import { clamp, lerp } from '../../avenue/feel';

const globe = `
varying vec2 st;
varying vec3 direction;
void main() {
  st=uv;
  direction=normalize(normalMatrix*normal);
  gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
}`;
const spectrum = `
uniform float uFlight,uSpeed;
vec3 tint(){
  vec3 flame=mix(vec3(1.,.54,.055),vec3(1.,.26,.135),smoothstep(.14,.67,uFlight));
  return mix(flame,vec3(.68,.86,1.),smoothstep(.78,.99,uFlight));
}`;
const finish = spectrum + `
varying vec2 st;
varying vec3 direction;
void main(){
  vec2 tile=st*vec2(26.,14.);
  tile.x+=.5*mod(floor(tile.y),2.);
  vec2 pit=fract(tile)-.5;
  float cut=1.-smoothstep(.28,.48,length(pit));
  vec3 n=normalize(direction+vec3(pit*cut*.58,0.));
  vec3 l=normalize(vec3(.65-uFlight,1.,.48));
  vec3 h=normalize(l+vec3(0.,0.,1.));
  float sky=smoothstep(.79,1.,uFlight);
  vec3 rim=mix(vec3(.53,.237,.05),vec3(.14,.25,.44),sky);
  vec3 shell=mix(tint(),vec3(1.),.51);
  float diffuse=clamp(.38+.69*dot(l,n),0.,1.);
  vec3 color=mix(rim,shell,diffuse)+.68*pow(max(0.,dot(n,h)),24.);
  color+=.26*pow(1.-max(0.,n.z),4.);
  gl_FragColor=vec4(color,1.);
}`;
const tracer = spectrum + `
varying vec2 st;
void main(){
  float s=1.-st.y;
  float r=abs(st.x-.5)*2.;
  float core=exp(-320.*r*r);
  float filament=exp(-54.*r*r);
  float corona=exp(-5.8*r*r);
  float decay=exp(-1.22*s)*(1.-smoothstep(.42,1.,s));
  float density=.94*core+.58*filament+.31*corona;
  vec3 c=mix(tint(),vec3(1.,.99,.91),core*.96);
  float alpha=min(1.,density*decay*(.81+.32*uSpeed));
  gl_FragColor=vec4(c*alpha,alpha);
}`;
const halo = spectrum + `
varying vec2 st;
void main(){
  vec2 p=(st-.5)*2.;
  float bloom=exp(-8.*dot(p,p))*(.3+.29*uSpeed);
  gl_FragColor=vec4(tint()*bloom,bloom);
}`;
const spray = `
varying vec2 st;
uniform float uAge;
void main(){
  vec2 p=st*2.-1.;
  float t=clamp(uAge,0.,1.);
  float rise=clamp(t*1.55,0.,1.);
  float height=4.*rise*(1.-rise);
  float r=length(vec2(p.x,3.65*p.y));
  float ring=r-.91*sqrt(t);
  float caustic=exp(-abs(ring)*106.)+.48*exp(-abs(ring+.087)*126.);
  float spread=.052+.24*rise;
  float profile=abs(p.x+.009*sin(p.y*13.))/(spread*(.8+max(0.,p.y)*1.6));
  float lip=exp(-pow(6.*abs(profile-.88),2.));
  float jet=exp(-profile*profile*9.);
  float bead=sin(p.x*125.+t*8.)*.11+sin(p.x*264.-t*5.)*.08;
  float crest=height*(.32+.24*lip+.2*jet+bead);
  float sheet=exp(-profile*profile*.94);
  float foam=.62+.38*sin(178.*p.x/(1.+p.y)+p.y*9.);
  float crown=(.62*jet+.96*lip+.67*sheet*foam)
    *smoothstep(-.028,.025,p.y)*(1.-smoothstep(crest-.09,crest,p.y));
  float mist=0.;
  for(int i=0;i<21;i++){
    float k=float(i);
    float speed=.48+.41*fract(k*.383);
    vec2 drop=vec2((mod(k,2.)-.5)*(.09+fract(k*.411)*1.12)*rise,
      max(0.,4.*rise*(speed-rise)));
    vec2 d=(p-drop)*vec2(134.,72.);
    mist+=exp(-dot(d,d))*height;
  }
  float flash=exp(-16.*t-27.*r*r);
  float light=(.87*caustic+crown+mist+flash)*(1.-t);
  gl_FragColor=vec4(vec3(.77,.91,1.)*light,light);
}`;

export type Track = {
  start:number;
  station:number;
  scroll:number;
  pointAt:(s:number, out:Float64Array, offset:number) => void;
};
const segments = 64;
const distance = 2600;
export function createFlight(canvas: HTMLCanvasElement) {
  const context = canvas.getContext('webgl2',{alpha:true,antialias:true,depth:false});
  if (!context) return;
  const renderer = new WebGLRenderer({canvas,context,alpha:true,antialias:true});
  renderer.setClearColor(0,0);
  const scene = new Scene();
  const camera = new PerspectiveCamera(50,1,1,distance*2);
  camera.position.z = distance;
  const uniforms = {uFlight:{value:0},uSpeed:{value:0},uAge:{value:1}};
  function mesh(geometry:BufferGeometry, fragmentShader:string, additive = true) {
    const material = new ShaderMaterial({
      uniforms,vertexShader:globe,fragmentShader,depthTest:false,depthWrite:false,
      transparent:true,
      ...(additive ? {blending:AdditiveBlending,premultipliedAlpha:true,side:DoubleSide} : {}),
    });
    material.forceSinglePass = true;
    const object = new Mesh(geometry,material);
    object.frustumCulled = false;
    scene.add(object);
    return object;
  }
  const sphere = mesh(new SphereGeometry(1,32,20),finish,false);
  sphere.renderOrder = 2;
  const glow = mesh(new PlaneGeometry(),halo);
  const crown = mesh(new PlaneGeometry(),spray);
  const strip = new PlaneGeometry(1,1,1,segments);
  const vertices = new Float32BufferAttribute((segments+1)*6,3);
  strip.setAttribute('position',vertices);
  const ribbon = mesh(strip,tracer);
  let w = 0, h = 0, last = 0, live = false;
  let prevX = 0, prevY = 0, previous = 0;
  const samples = new Float64Array((segments+1)*2);
  renderer.compile(scene,camera);

  function draw(width:number, height:number, now:number, x:number, y:number, flight:number, age:number, launched:boolean, track?:Track) {
    const flying = launched && flight < 1;
    const hit = age >= 0 && age < 1;
    if (!flying && !hit) {
      if (live) canvas.style.opacity = '0';
      live = false;
      return;
    }
    if (width !== w || height !== h) {
      w = width;
      h = height;
      renderer.setPixelRatio(Math.min(devicePixelRatio,1.5,Math.sqrt(1_900_000/(w*h))));
      renderer.setSize(w,h,false);
      camera.aspect = w/h;
      camera.fov = 360/Math.PI*Math.atan(h/(2*distance));
      camera.updateProjectionMatrix();
      live = false;
    }
    const dt = clamp((now-last)*.001,.001,.05);
    last = now;
    const station = track?.station ?? 0;
    if (!hit && live && flight === uniforms.uFlight.value && uniforms.uSpeed.value < .001 &&
      prevX === x && prevY === y && station === previous) return;
    if (!live) {
      canvas.style.opacity = '1';
      uniforms.uSpeed.value = 0;
    }
    const speed = live && track && previous ? clamp(Math.abs(station-previous)/(dt*1850)) : 0;
    const drift = uniforms.uSpeed.value = lerp(uniforms.uSpeed.value,speed,1-Math.exp(-dt*13));
    uniforms.uFlight.value = flight;
    uniforms.uAge.value = age;
    prevX = x;
    prevY = y;
    previous = station;
    live = true;
    sphere.visible = glow.visible = flying;
    ribbon.visible = flying && !!track && station > track.start;
    crown.visible = hit;
    const radius = Math.min(11.5,w*.021)*(1-.34*flight);
    sphere.scale.setScalar(radius);
    sphere.position.set(x-w*.5,h*.5-y,0);
    sphere.rotation.set(-flight*38,flight*104,.6);
    glow.position.copy(sphere.position);
    glow.scale.setScalar(radius*10);
    crown.position.copy(sphere.position);
    crown.scale.set(Math.min(w*.54,310),Math.min(w*.31,182),1);

    if (track && ribbon.visible) {
      // Sample earlier stations of this same shot, including on rewind.
      // Velocity affects the length of the exposure, never its direction.
      // Limit the early exposure while the heading and golfer are pinned.
      const distanceFlown = station-track.start;
      const exposure = Math.min(h*.43,488,h*(w<900 ? .06 : .12)+distanceFlown*.24);
      const span = Math.min(distanceFlown,exposure*(1+.16*drift));
      for (let i=0;i<=segments;i++) track.pointAt(station-span*(i/segments),samples,2*i);
      for (let i=0;i<=segments;i++) {
        const a = 2*Math.max(0,i-1), b = 2*Math.min(i+1,segments);
        const dx = samples[b]-samples[a], dy = samples[b+1]-samples[a+1];
        const u = i/segments;
        const half = radius*1.82*(1-u*u)/Math.max(.0001,Math.hypot(dx,dy));
        const px = samples[2*i]-w*.5, py = h*.5+track.scroll-samples[2*i+1];
        // In Y-up space (dy, dx) is normal to (dx, -dy). Keep both
        // edges at the lens's CSS pixel plane, just like the ball center.
        vertices.setXYZ(i*2,px-dy*half,py-dx*half,0);
        vertices.setXYZ(i*2+1,px+dy*half,py+dx*half,0);
      }
      vertices.needsUpdate = true;
    }
    renderer.render(scene,camera);
  }
  return {
    draw,
    dispose() {
      canvas.style.opacity = '0';
      for (const obj of [sphere,glow,ribbon,crown]) {
        obj.geometry.dispose();
        obj.material.dispose();
      }
      renderer.dispose();
    },
  };
}
