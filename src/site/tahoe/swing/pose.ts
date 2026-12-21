import { clamp, lerp } from '../../avenue/feel';
import take from './take.json';

// CMU Graphics Lab, golf 64_01, 120 Hz. NSF EIA-0196217.
// https://mocap.cs.cmu.edu/search.php?subjectnumber=64
// Each row begins with the sample index, then marker centres in mm, Y up.
// Retain every sample around contact, every fourth in the slow portions.
export type V = [number, number, number];
export const up: V = [0,1,0];
export const add = (a:V, b:V, scale=1):V => [a[0]+scale*b[0],a[1]+scale*b[1],a[2]+scale*b[2]];
export const sub = (a:V, b:V):V => add(a,b,-1);
export const mix = (a:V, b:V, t=.5):V => add(a,sub(b,a),t);
export const cross = ([x,y,z]:V,[a,b,c]:V):V => [y*c-z*b,z*a-x*c,x*b-y*a];
export const unit = (a:V):V => {
  const m = Math.hypot(...a) || 1;
  return [a[0]/m,a[1]/m,a[2]/m];
};

export const impact = .62;
// Stretch the release in time so the strike can be inspected on a trackpad.
const timing = [[0,126],[.19,184],[.36,255],[.47,307],[.54,323],[impact,332.42],[.7,342],[.79,357],[.91,383],[1,414]];
export function sample(t:number) {
  const i = Math.max(1,timing.findIndex(k=>k[0]>=clamp(t)));
  const [a,from] = timing[i-1], [b,to] = timing[i];
  return lerp(from,to,clamp((t-a)/(b-a)));
}

export function motion(frame: number) {
  const i = Math.max(1,take.findIndex(k => k[0] >= clamp(frame,126,414)));
  const a = take[i-1], b = take[i];
  const t = clamp((frame-a[0])/(b[0]-a[0]));
  const points:V[] = [];
  for(let j=1;j<a.length;j+=3) points.push([
    lerp(a[j],b[j],t),lerp(a[j+1],b[j+1],t),lerp(a[j+2],b[j+2],t)
  ]);
  const [front,back,temple,r,l,re,le,rh,lh,hipR,hipL,rk,lk,ra,la,rHeel,lHeel,rToe,lToe,shaft,tip] = points;
  const direction = unit(sub(tip,shaft));
  const hands = mix(rh,lh);
  const grip = add(shaft,direction,-Math.hypot(...sub(hands,shaft)));
  const headSide = unit(sub(front,temple));
  const headFront = unit(sub(front,back));
  const headUp = unit(cross(headFront,headSide));
  const head = add(mix(front,back),headUp,-48);
  const shoulder = mix(r,l);
  const hips = add(mix(hipL,hipR),up,-53);
  return {
    frame, head, headUp, headSide, headFront, grip, tip, direction, shoulder, hips,
    legs: [
      {hip:add(hipR,up,-62),knee:add(rk,[45,0,-15]),ankle:add(ra,[41,0,0]),heel:rHeel,toe:rToe},
      {hip:add(hipL,up,-62),knee:add(lk,[-45,0,-15]),ankle:add(la,[-41,0,0]),heel:lHeel,toe:lToe}
    ],
    arms: [
      {shoulder:add(r,up,-42),elbow:mix(re,shoulder,.046),hand:add(grip,direction,48)},
      {shoulder:add(l,up,-42),elbow:mix(le,shoulder,.046),hand:add(grip,direction,-48)}
    ]
  };
}
export type Swing = ReturnType<typeof motion>;

export function camera(angle: number) {
  const c = Math.cos(angle), s = Math.sin(angle);
  // Orthographic projection keeps the club and body on a common scale.
  return ([x,y,z]:V):V => {
    const depth = z*c - x*s;
    return [374+.184*(x*c+z*s),477-.184*y+.02*depth,depth+.109*y];
  };
}

export function phase(t: number) {
  if (t < .02) return 'Address';
  if (t < .34) return 'Backswing';
  if (t < .39) return 'At the top';
  if (t < .6) return 'Downswing';
  if (t < .65) return 'Impact';
  if (t < .94) return 'Follow-through';
  return 'Finish';
}
