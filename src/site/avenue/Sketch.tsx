import type { CSSProperties, ReactElement } from 'react';

/* A small ink drawing for each project in the More work list, standing in for a screenshot too small to read. Each one
   shows what the project does, and acts it out when it plays: on a computer while the row is under the pointer or has
   focus, and on a phone once, when the row comes into view. At rest it's a finished drawing of the before; playing, it
   moves to the after, and going back it returns quicker than it came. Everything is lines in the page's ink. */

const d = (s: number): CSSProperties => ({ ['--d' as string]: `${s}s` });

/** easeprint's curve, the site's own --ease, plotted from (22, 84) to (140, 14). */
const EASE = [22, 84, 22 + 0.16 * 118, 14, 22 + 0.3 * 118, 14, 140, 14];

/** The share of easeprint's curve drawn at each moment while its dot runs it, as a CSS easing: the dot crosses at a
 *  steady pace and climbs on the curve itself, so the line behind it has to grow by arc length to stay under it. */
const TRACE = (() => {
  const at = (u: number, a: number, b: number, c: number, e: number) => { const m = 1 - u; return m * m * m * a + 3 * m * m * u * b + 3 * m * u * u * c + u * u * u * e; };
  const N = 600, xs = [EASE[0]], ss = [0];
  let s = 0, px = EASE[0], py = EASE[1];
  for (let k = 1; k <= N; k++) {
    const u = k / N, x = at(u, EASE[0], EASE[2], EASE[4], EASE[6]), y = at(u, EASE[1], EASE[3], EASE[5], EASE[7]);
    s += Math.hypot(x - px, y - py);
    px = x; py = y;
    xs.push(x); ss.push(s);
  }
  const out: string[] = [];
  let j = 0;
  for (let i = 0; i <= 40; i++) {
    const x = EASE[0] + ((EASE[6] - EASE[0]) * i) / 40;
    while (j < N - 1 && xs[j + 1] < x) j++;
    const f = Math.min(1, Math.max(0, (x - xs[j]) / (xs[j + 1] - xs[j] || 1)));
    out.push(i === 40 ? '1' : String(Math.round(((ss[j] + f * (ss[j + 1] - ss[j])) / s) * 10000) / 10000));
  }
  return `linear(${out.join(', ')})`;
})();

/** A path drawn on as it plays. */
const Draw = ({ p, at = 0, className = '' }: { p: string; at?: number; className?: string }) =>
  <path d={p} pathLength={1} className={`dr ${className}`} style={d(at)} />;

/** A dot that pops in as it plays. */
const Pop = ({ x, y, r = 3, at = 0 }: { x: number; y: number; r?: number; at?: number }) =>
  <circle cx={x} cy={y} r={r} className="pop" style={d(at)} />;

function receipts() {
  const rows = [34, 48, 62], ends = [100, 94, 98];
  let teeth = '';
  for (let k = 0; k < 12; k++) teeth += `l-5 ${k % 2 ? -4 : 4}`;
  return <>
    <path d={`M50 8H110V84${teeth}Z`} />
    <path d="M60 20H88" className="b" />
    {rows.map((y, i) => <g key={y}>
      <circle cx={63} cy={y} r={4.5} className="f" />
      <path d={`M72 ${y}H${ends[i]}`} className="f" />
      <Draw p={`M60.6 ${y + 0.2}l1.8 2 4-4.6`} at={0.08 + i * 0.16} />
    </g>)}
    <Draw p="M60 74H100" at={0.62} className="b" />
  </>;
}

function tastepack() {
  const lines = [[107, 133], [107, 126], [107, 131], [107, 122], [107, 129]];
  return <>
    <g className="f"><rect x={18} y={24} width={46} height={32} rx={2.5} /><rect x={23} y={30} width={46} height={32} rx={2.5} className="pp" /></g>
    <g className="tp-card">
      <rect x={28} y={36} width={46} height={32} rx={2.5} className="pp" />
      <path d="M33 42H49" /><path d="M33 61l9-9 6 5 5-4 12 8" className="f" />
    </g>
    <path d="M84 52H94M90 48l4 4-4 4" className="f" />
    <rect x={100} y={20} width={40} height={58} rx={2.5} />
    {lines.map(([a, b], i) => <Draw key={i} p={`M${a} ${32 + i * 9}H${b}`} at={0.28 + i * 0.09} />)}
  </>;
}

function easeprint() {
  const [x0, y0, x1, y1, x2, y2, x3, y3] = EASE;
  const curve = `M${x0} ${y0}C${x1} ${y1} ${x2} ${y2} ${x3} ${y3}`;
  return <>
    <path d={`M${x0} 10V${y0}H144`} className="f" />
    {[1, 2, 3, 4].map(k => <path key={k} d={`M${x0 + k * 29.5} ${y0}v3`} className="f" />)}
    <path d={curve} className="gh" />
    <path d={curve} pathLength={1} className="dr ep-trace" />
    <g className="ep-arms"><path d={`M${x0} ${y0}L${x1} ${y1}M${x3} ${y3}L${x2} ${y2}`} /><circle cx={x1} cy={y1} r={2.4} className="pp" /><circle cx={x2} cy={y2} r={2.4} className="pp" /></g>
    <g className="ep-x"><g className="ep-y"><circle cx={x0} cy={y0} r={3.6} className="ink" /></g></g>
  </>;
}

function dryline() {
  const ridge = 'M8 84L30 54L42 62L64 28L80 44L96 34L116 58L128 50L152 84';
  const trails: [string, number, number][] = [['M20 84C26 76 28 70 33 62', 33, 62], ['M50 84C52 70 60 52 63 38', 63, 38], ['M88 84C90 70 94 54 96 42', 96, 42], ['M126 84C124 74 128 64 128 58', 128, 58]];
  return <>
    <defs><clipPath id="sk-dry"><path d={`${ridge}Z`} /></clipPath></defs>
    <g clipPath="url(#sk-dry)"><path d="M4 46H156" className="dl-snow" /></g>
    <path d={ridge} />
    <path d="M6 88H154" className="f" />
    {trails.map(([p, x, y], i) => <g key={p}>
      <path d={p} className="dot" />
      <Draw p={p} at={0.06 + i * 0.14} />
      <circle cx={x} cy={y} r={2.6} className="pp" />
      <Pop x={x} y={y} r={2.6} at={0.3 + i * 0.14} />
    </g>)}
  </>;
}

function comehome() {
  // The trail keeps to the streets: four sightings, corner to corner, and home.
  const trail = 'M28 80H60V52H92V24H114';
  const stops = [[60, 80, 0.225], [60, 52, 0.42], [92, 52, 0.65], [92, 24, 0.845]];
  return <>
    <g className="f">
      {[28, 60, 92, 124].map(x => <path key={x} d={`M${x} 8V92`} />)}
      {[24, 52, 80].map(y => <path key={y} d={`M8 ${y}H152`} />)}
      <path d="M8 70L72 8" />
    </g>
    <Draw p={trail} className="ch-trail" />
    <circle cx={28} cy={80} r={3.2} className="ink" />
    {stops.map(([x, y, f]) => <Pop key={`${x}${y}`} x={x} y={y} r={3} at={0.12 + f * 0.9} />)}
    <path d="M116 31V22L124 15L132 22V31Z" className="ch-home" style={d(1)} />
  </>;
}

function arro() {
  const days = [0, 1, 2, 3, 4, 5, 6].map(i => 32 + i * 16);
  return <>
    <path d="M32 42Q80 6 128 42" className="dot" />
    <Draw p="M32 42Q80 6 128 42" at={0.62} />
    {days.map((x, i) => <g key={x}>
      <circle cx={x} cy={58} r={5.5} />
      <Pop x={x} y={58} r={3.4} at={0.06 + i * 0.07} />
    </g>)}
    <Draw p="M128 49.5a8.5 8.5 0 1 1 0 17a8.5 8.5 0 1 1 0-17" at={0.62} />
    <path d="M24 78H136" className="f" />
  </>;
}

const DRAW: Record<string, () => ReactElement> = { receipts, tastepack, easeprint, dryline, comehome, arro };

export default function Sketch({ id, play }: { id: string; play: boolean }) {
  const art = DRAW[id];
  if (!art) return null;
  return <svg viewBox="0 0 160 100" className={play ? `sk sk-${id} on` : `sk sk-${id}`} aria-hidden="true" focusable="false"
    style={id === 'easeprint' ? { ['--trace' as string]: TRACE } : undefined}>{art()}</svg>;
}
