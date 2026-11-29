import { useEffect, useRef, useState } from 'react';
import { reduced, testing } from './feel';

/* A number on a split-flap board. Each digit sits on its own tile, cut across the middle, and when the board comes into
   view the tiles riffle through a few digits and land on the real one, left to right, the way an old station board
   settles. The riffle starts quick and slows into the last few flips, and every flip finishes before the next one
   starts, so a leaf is never cut off halfway down. Commas, plus signs and units are printed on the board, not on
   tiles. The real number is always in the page for screen readers (the caller puts it there); this part is only the
   picture of it. Under reduced motion the tiles show the number and never move. */

const DIGITS = '0123456789';

function Tile({ to, go, delay }: { to: string; go: boolean; delay: number }) {
  const still = reduced() || testing();
  const [cur, setCur] = useState(still ? to : ' ');
  const [prev, setPrev] = useState(' ');
  const [n, setN] = useState(0);
  const [dur, setDur] = useState(0);
  const last = useRef(cur);

  useEffect(() => {
    if (!go || still) return;
    let k = 0, timer = 0;
    const flips = 6 + Math.round(delay / 110);
    // The wait after flip k: about 50ms while it riffles, slowing to over 200ms by the end.
    const gap = (k: number) => 50 + 175 * Math.pow(k / flips, 2.4);
    const step = () => {
      k++;
      const done = k >= flips, next = done ? to : DIGITS[(Number(to) + k * 3 + 7) % 10];
      setPrev(last.current);
      setCur(next);
      last.current = next;
      // The last leaf falls a little slower and settles, the others take just under their turn.
      setDur(done ? 340 : gap(k) * 0.9);
      setN(v => v + 1);
      if (!done) timer = window.setTimeout(step, gap(k));
    };
    timer = window.setTimeout(step, delay);
    return () => clearTimeout(timer);
  }, [go, to, delay, still]);

  const time = n ? { ['--ff' as string]: `${Math.round(dur * 0.4)}ms`, ['--fl' as string]: `${Math.round(dur * 0.6)}ms` } : undefined;
  return <span className="fl" style={time}>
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
