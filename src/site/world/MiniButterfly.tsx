import { useEffect, useState } from 'react';
import { saved, type Specimen } from './specimenStore';
import { miniDots } from './miniArt';
import './mini.css';

/* The visitor's butterfly, small, waiting on another page: beside "All work" on a project page, on the not found page,
   on a photo at the end of the road. Only for someone who has one (it hatched on the home page); everyone else sees
   nothing. Its wings open and close slowly, and hold still under reduced motion. */

export default function MiniButterfly({ className = '' }: { className?: string }) {
  const [s, setS] = useState<Specimen | null>(null);
  useEffect(() => { setS(saved()); }, []);
  if (!s) return null;
  const dots = miniDots(s);
  const wing = (d: (typeof dots)[number], i: number) => <circle key={i} cx={d.x} cy={d.y} r={d.r} fill={d.c} />;
  return <svg className={`wd-mini ${className}`} viewBox="0 0 32 32" aria-hidden="true" focusable="false">
    <g className="wd-mini-r">{dots.slice(0, 8).map(wing)}</g>
    <g className="wd-mini-l">{dots.slice(8, 16).map(wing)}</g>
    {dots.slice(16).map((d, i) => wing(d, i + 16))}
  </svg>;
}
