import { useEffect, useState } from 'react';
import { reduced, testing } from '../avenue/feel';

/* A number lit on a panel of dots, five by seven a figure, the same dots the lake is drawn in. When it comes into view
   each figure flickers through a few others and settles on its own, left to right, like a sign warming up. The real
   number is in the page for screen readers (the caller puts it there); this is only the picture of it. Under reduced
   motion it's lit from the start. */

const FONT: Record<string, string[]> = {
  '0': ['.###.', '#...#', '#...#', '#...#', '#...#', '#...#', '.###.'],
  '1': ['..#..', '.##..', '..#..', '..#..', '..#..', '..#..', '.###.'],
  '2': ['.###.', '#...#', '....#', '...#.', '..#..', '.#...', '#####'],
  '3': ['#####', '...#.', '..#..', '...#.', '....#', '#...#', '.###.'],
  '4': ['...#.', '..##.', '.#.#.', '#..#.', '#####', '...#.', '...#.'],
  '5': ['#####', '#....', '####.', '....#', '....#', '#...#', '.###.'],
  '6': ['..##.', '.#...', '#....', '####.', '#...#', '#...#', '.###.'],
  '7': ['#####', '....#', '...#.', '..#..', '.#...', '.#...', '.#...'],
  '8': ['.###.', '#...#', '#...#', '.###.', '#...#', '#...#', '.###.'],
  '9': ['.###.', '#...#', '#...#', '.####', '....#', '...#.', '.##..'],
  ',': ['..', '..', '..', '..', '..', '.#', '#.'],
  '+': ['.....', '..#..', '..#..', '#####', '..#..', '..#..', '.....'],
  ' ': ['..', '..', '..', '..', '..', '..', '..'],
};

const width = (ch: string) => (FONT[ch] ?? FONT[' '])[0].length;

export default function DotDigits({ value, go, delay = 0 }: { value: string; go: boolean; delay?: number }) {
  const still = reduced() || testing();
  const [shown, setShown] = useState(() => (still ? value : value.replace(/\d/g, ' ')));

  useEffect(() => {
    if (still) { setShown(value); return; }
    if (!go) return;
    const t0 = performance.now() + delay;
    let raf = 0, last = 0;
    const digits = [...value].map((ch, i) => ({ ch, at: /\d/.test(ch) ? 380 + i * 70 : 0 }));
    const step = (now: number) => {
      const t = now - t0;
      if (t >= 0 && now - last > 55) {
        last = now;
        setShown(digits.map(d => (!d.at || t >= d.at ? d.ch : String(Math.floor(Math.random() * 10)))).join(''));
      }
      if (t < digits[digits.length - 1].at + 400 || t < 0) raf = requestAnimationFrame(step);
      else setShown(value);
    };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, [go, value, delay, still]);

  // Every figure's place is fixed by the real number, so the width never changes while it flickers.
  let x = 0;
  const places = [...value].map(ch => { const at = x; x += width(ch) + 1; return at; });
  const W = x - 1;
  return <svg className="wd-digits" viewBox={`0 0 ${W} 7`} style={{ ['--w' as string]: W }} aria-hidden="true" focusable="false">
    {[...value].flatMap((real, i) => {
      const g = FONT[shown[i]] ?? FONT[real] ?? FONT[' '];
      const cols = width(real);
      const cells = [];
      for (let y = 0; y < 7; y++) for (let c = 0; c < cols; c++) {
        const on = (g[y]?.[c] ?? '.') === '#';
        cells.push(<circle key={`${i}-${c}-${y}`} className={on ? 'on' : undefined} cx={places[i] + c + 0.5} cy={y + 0.5} r={0.34} />);
      }
      return cells;
    })}
  </svg>;
}
