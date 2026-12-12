import { useRef, useState, type PointerEvent } from 'react';
import { clamp, reduced } from '../avenue/feel';
import { tick } from '../avenue/tick';
import './pastimes.css';

const objects = [
  ['shoe','Dawn miles','A bet with myself became a family ritual.'],
  ['racket','Tennis','Clay courts whenever I can get them.'],
  ['cup','Coffee','Coffee first. Then the rest of the day.'],
  ['goggles','Snowboarding','A little snowboarding when winter rolls around.'],
];

function ObjectNote({item}: {item:string[]}) {
  const [id,name,note] = item;
  const [open,toggle] = useState(false);
  const start = useRef<{x:number;y:number} | null>(null);
  const lift = useRef<HTMLSpanElement>(null);
  const move = (e:PointerEvent) => {
    const from = start.current;
    if (!from || !e.isPrimary) return;
    const dx = clamp(e.clientX-from.x,-140,140), dy = clamp(e.clientY-from.y,-100,100);
    lift.current!.style.transform = 'translate('+dx+'px,'+dy+'px) rotate('+dx*.09+'deg) scale(1.09)';
  };
  const drop = () => {
    if (!start.current) return;
    start.current = null;
    const el = lift.current!;
    el.style.transition = 'transform .68s cubic-bezier(.26,1.53,.38,1)';
    el.style.transform = '';
  };
  return <button type="button" data-arrive="" className="th-object" data-item={id} aria-expanded={open}
    aria-label={open ? name + '. ' + note : name} aria-controls={'note-'+id}
    onPointerDown={e=>{
      if (e.button !== 0 || !e.isPrimary || reduced()) return;
      e.currentTarget.setPointerCapture(e.pointerId);
      start.current = {x:e.clientX,y:e.clientY};
      lift.current!.style.transition = 'none';
    }} onPointerMove={move} onLostPointerCapture={drop} onPointerCancel={drop}
    onClick={()=>{tick(open?'soft':'open');toggle(!open)}}>
    <span className="th-table" aria-hidden="true">
      <span ref={lift} className="th-lift">
        <span className="th-gear"/>
        {id === 'racket' && <span className="th-tennis-ball"/>}
        {id === 'cup' && <svg viewBox="0 0 100 100" className="th-steam">
          {[34,45,56].map((x,i)=><path key={x} d={'M'+x+' 27q-6 -8 0 -13t0 -14'} style={{animationDelay:i*.31+'s'}} pathLength="1"/>)}
        </svg>}
        {id === 'goggles' && Array.from({length:16},(_,i)=>
          <i key={i} style={{left:(i*37%95)+'%',animationDelay:(i*17%16)*.055+'s'}}/>)}
      </span>
    </span>
    <span className="th-notes">
      {!open && <span>{name}</span>}
      <span id={'note-'+id} hidden={!open}>{note}</span>
    </span>
  </button>;
}

export default function Pastimes() {
  return <section className="th-pastimes" aria-labelledby="th-off">
    <h3 data-arrive="" id="th-off">Off the <em>clock</em></h3>
    <div className="th-desk">{objects.map(item=><ObjectNote key={item[0]} item={item}/>)}</div>
  </section>;
}
