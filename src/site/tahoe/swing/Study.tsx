import { useMemo } from 'react';
import { clamp, soft } from '../../avenue/feel';
import Golfer from './Golfer';
import { impact, sample, camera, motion, mix, type V } from './pose';

const trace = Array.from({length:145},(_,i)=>motion(126+i*2));
const strike = motion(sample(impact));
const point = ([x,y]:V) => x.toFixed(1)+','+y.toFixed(1);
const tee: V = [strike.tip[0]+65,110,strike.tip[2]];

function Turf({flight,x,y}: {flight:number;x:number;y:number}) {
  if (!flight || flight>=.55) return null;
  const t = flight/.55;
  return <g transform={`translate(${x} ${y})`} opacity={1-soft(t)}>
    {Array.from({length:23},(_,i)=>{
      const spread = 97*Math.sin(i*3.6)+85;
      const speed = 54+79*(.5+.5*Math.cos(i*14));
      return <path key={i} d="M0 0l-2 4 10 -1Z" fill={['#fb782e','#fff5c5','#3b6a46'][i%3]}
        transform={`translate(${spread*t} ${-4*speed*t*(1-t)}) rotate(${i*16+t*440})`}/>;
    })}
  </g>;
}
export default function Study({time,orbit=0}: {time:number; orbit?:number}) {
  const frame = sample(time);
  const p = useMemo(()=>motion(frame),[frame]);
  const angle = orbit + .45*soft((time-.67)/.33) - .42*soft((.58-time)/.4);
  const project = camera(angle);
  const [x,ground] = project(tee);
  const y = 472+ground-camera(0)(tee)[1];
  const flight = clamp((time-impact)/(1-impact));
  const distance = 712-x;
  const ball = {x:x+distance*flight, y:y-510*flight+203*flight*flight};
  const recent = [...trace.filter(k=>k.frame > frame-19 && k.frame < frame),p];
  const path = (points: V[])=>points.map(v=>point(project(v))).join(' ');
  const turf = ([a,b,c]:V) => {
    const [u,v] = project([a,0,c]);
    return (u-b*.11).toFixed(1)+','+(v+b*.004).toFixed(1);
  };
  const bones = [[p.head,p.shoulder,p.hips], ...p.arms.map(a=>[p.shoulder,a.shoulder,a.elbow,a.hand]),
    ...p.legs.map(l=>[p.hips,l.hip,l.knee,l.ankle,l.toe])];
  return <div className="th-plates" role="img" aria-label="A 3D illustration of a recorded golf swing">
    <svg viewBox="0 0 760 540" className="th-golf" aria-hidden="true">
      <g stroke="#142d31" opacity=".65" strokeLinecap="round" fill="none">
        {p.legs.map((leg,i)=><polyline key={i} points={[leg.toe,leg.heel,leg.knee,leg.hip].map(turf).join(' ')} strokeWidth="9"/>)}
        <polyline points={[p.hips,p.shoulder,p.head].map(turf).join(' ')} strokeWidth="10"/>
      </g>
      <g fill="none">
        <polyline stroke="#b74c13" strokeWidth="1.9" strokeDasharray="2 6" points={path(trace.slice(61,121).map(v=>v.tip))}/>
        <g className="th-lab" stroke="#50cdbc" strokeWidth="2">
          <polyline points={path(trace.map(v=>v.grip))}/>
          <polyline opacity=".65" strokeDasharray="1 4" points={path(trace.map(v=>v.arms[0].elbow))}/>
        </g>
        <g opacity={1-soft((time-.87)/.12)}>
        {recent.slice(1).map((v,i)=>{
          const fade = (i+1)/recent.length;
          const pre = recent[i];
          return <g key={v.frame} opacity={fade*fade}>
            <polygon points={path([pre.tip,v.tip,mix(v.tip,v.grip,.84),mix(pre.tip,pre.grip,.84)])} fill="#ff943f" opacity=".36"/>
            <polyline points={path([v.grip,v.tip])} stroke="#ffb45f" strokeWidth="1.3" opacity=".67"/>
          </g>;
        })}
        <polyline strokeWidth="4" stroke="#fe7127" points={path(recent.map(v=>v.tip))}/>
        <polyline strokeWidth="1.2" stroke="#fff6a8" points={path(recent.map(v=>mix(v.tip,v.grip,.074)))}/>
        </g>
      </g>
    </svg>
    <Golfer swing={p} angle={angle}/>
    <svg viewBox="0 0 760 540" className="th-golf" aria-hidden="true">
      <g className="th-bones" fill="none" strokeLinejoin="round">
        {bones.map((line,i)=><g key={i}>
          <polyline points={path(line)} stroke="#11263b" strokeWidth="8"/>
          <polyline points={path(line)} stroke="#fff7db" strokeWidth="3"/>
          {line.map((pos,j)=>{
            const [a,b]=project(pos);
            return <circle key={j} cx={a} cy={b} r="6" stroke="#162739" strokeWidth="2.5" fill="#ff8040"/>;
          })}
        </g>)}
      </g>
      <path fill="#183637" d={`M${x-6} ${y+7}h12l-5 11h-2Z`}/>
      <Turf x={x} y={y} flight={flight}/>
      {flight>0 && <g fill="none" stroke="#fff7da" strokeWidth="3">
        <path d={`M${x} ${y}q${distance*.5*flight} ${-255*flight} ${ball.x-x} ${ball.y-y}`}/>
        <path stroke="#ee6928" strokeDasharray="4 5" d={`M${x+4} ${y}q${distance*.5*flight} ${-255*flight} ${ball.x-x} ${ball.y-y}`}/>
      </g>}
      <circle className="th-ball" cx={ball.x} cy={ball.y} r="8" fill="#fb8038"/>
    </svg>
  </div>;
}
