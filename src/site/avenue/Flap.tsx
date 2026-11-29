import { useEffect, useRef, useState } from 'react';
import { reduced, testing } from './feel';

/* A number on a split-flap board. Each digit sits on its own tile, cut across the middle, and when the board comes into
   view the tiles riffle through a few digits and land on the real one, left to right, the way an old station board
   settles. Commas, plus signs and units are printed on the board, not on tiles. The real number is always in the page
   for screen readers (the caller puts it there); this part is only the picture of it. Under reduced motion the tiles
   show the number and never move. */

const DIGITS = '0123456789';

function Tile({ to, go, delay }: { to: string; go: boolean; delay: number }) {
  const still = reduced() || testing();
  const [cur, setCur] = useState(still ? to : ' ');
  const [prev, setPrev] = useState(' ');
  const [n, setN] = useState(0);
  const last = useRef(cur);

  useEffect(() => {
    if (!go || still) return;
    let k = 0, timer = 0;
    const flips = 5 + Math.round(delay / 70);
    const step = () => {
      k++;
      const next = k >= flips ? to : DIGITS[(Number(to) + k * 3 + 7) % 10];
      setPrev(last.current);
      setCur(next);
      last.current = next;
      setN(v => v + 1);
      if (k < flips) timer = window.setTimeout(step, 74);
    };
    timer = window.setTimeout(step, delay);
    return () => clearTimeout(timer);
  }, [go, to, delay, still]);

  return <span className="fl">
    <span className="fl-h fl-top"><span>{cur}</span></span>
    <span className="fl-h fl-bot"><span>{n ? prev : cur}</span></span>
    {n > 0 && <span key={`a${n}`} className="fl-h fl-top fl-fall"><span>{prev}</span></span>}
    {n > 0 && <span key={`b${n}`} className="fl-h fl-bot fl-land"><span>{cur}</span></span>}
  </span>;
}

export default function Flap({ value, go, delay = 0 }: { value: string; go: boolean; delay?: number }) {
  let d = 0;
  return <span className="flap" aria-hidden="true">
    {[...value].map((ch, i) => /\d/.test(ch)
      ? <Tile key={i} to={ch} go={go} delay={delay + (d++) * 90} />
      : <span key={i} className="fl-sep">{ch}</span>)}
  </span>;
}
