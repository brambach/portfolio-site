import { useEffect, useRef, useState, type KeyboardEvent } from 'react';
import { Motion } from '../spring';
import { tick } from '../tick';
import { Again, beat } from './kit';
import './demos.css';

/* Psyche, playable: one real choice from the game's history explorer, walked back through the minds that caused it.
   In year 16 Rhys, a farmer, told Nell the whole story instead of the short version. Each step back lights the cause
   on its mind's lane, draws the line it travelled along, and moves the cursor back in time, to a core belief Rhys
   formed 21 years earlier. The words, names and order are from the real panel (public/projects/psyche/history.jpg);
   where a cause sits on the timeline is drawn from that picture, not measured. */

const MINDS = ['Rhys', 'Vik', 'Wren', 'Oren', 'Rafe'];
/** The timeline, in years: from six years before the story to the summer of year 16. */
const T0 = -5.6, T1 = 17.2;
const TICKS: [number, string][] = [[-5, 'before'], [4, 'year 4'], [8, 'year 8'], [12, 'year 12'], [16, 'year 16']];

type Mark = { lane: number; t: number };
type Step = { kind: string; text: string; sub?: string; quote?: string; at: Mark; via?: Mark[]; shape: 'diamond' | 'dot' | 'square' };

const STEPS: Step[] = [
  { kind: 'Choice · Rhys · year 16, summer', text: 'Tell the whole story', sub: 'Over “Give the short version”, 0.15 ahead. He stopped and thought it through.', quote: '“Honestly, I don’t remember much of it.”', at: { lane: 0, t: 16.6 }, shape: 'diamond' },
  { kind: 'Feeling · Rhys', text: 'Reproach', sub: 'What he was feeling.', at: { lane: 0, t: 14.2 }, shape: 'dot' },
  { kind: 'Belief · something Wren told him', text: '“Oren overheard Rafe telling Sorrel: Finn has been good to Colm”', sub: 'Rafe said it, Oren overheard it, and Wren passed it on.', at: { lane: 0, t: -0.2 }, via: [{ lane: 4, t: -2.1 }, { lane: 3, t: -1.6 }, { lane: 2, t: -0.8 }], shape: 'dot' },
  { kind: 'Belief · something Vik told him', text: '“Finn has been good to Colm”', at: { lane: 0, t: -2.9 }, via: [{ lane: 1, t: -3.5 }], shape: 'dot' },
  { kind: 'Core belief · Rhys · 21 years earlier', text: '“When food runs short, people look after their own”', sub: 'Formed six years before the story began. About 18% of this choice.', at: { lane: 0, t: -5.2 }, shape: 'square' },
];

const x = (t: number) => ((t - T0) / (T1 - T0)) * 100;
/** A cause's path from mind to mind, as a curve between lanes, in the plot's own pixels. */
function path(from: Mark, to: Mark, w: number, h: number) {
  const lh = h / MINDS.length;
  const x1 = (x(from.t) / 100) * w, y1 = (from.lane + 0.5) * lh, x2 = (x(to.t) / 100) * w, y2 = (to.lane + 0.5) * lh, my = (y1 + y2) / 2;
  return `M${x1.toFixed(1)} ${y1.toFixed(1)} C${x1.toFixed(1)} ${my.toFixed(1)} ${x2.toFixed(1)} ${my.toFixed(1)} ${x2.toFixed(1)} ${y2.toFixed(1)}`;
}

export default function Psyche() {
  const [k, setK] = useState(0);
  const cursor = useRef<HTMLElement>(null), plot = useRef<HTMLDivElement>(null), motion = useRef<Motion | null>(null);
  // The lines are drawn at the plot's real size, so a curve keeps its shape and its stroke at any width.
  const [size, setSize] = useState({ w: 600, h: 200 });
  useEffect(() => {
    const el = plot.current;
    if (!el || typeof ResizeObserver !== 'function') return;
    const ro = new ResizeObserver(() => { if (el.clientWidth) setSize({ w: el.clientWidth, h: el.clientHeight }); });
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  useEffect(() => {
    const el = cursor.current;
    if (!el) return;
    motion.current = new Motion(x(STEPS[0].at.t), 'settle', v => { el.style.left = `${v.toFixed(3)}%`; });
    el.style.left = `${x(STEPS[0].at.t)}%`;
    return () => motion.current?.stop();
  }, []);
  useEffect(() => { motion.current?.to(x(STEPS[k].at.t)); }, [k]);

  const go = (j: number) => {
    const n = Math.max(0, Math.min(STEPS.length - 1, j));
    if (n === k) return;
    tick(n > k ? 'tick' : 'soft');
    if (n > k) beat('psyche', 'step');
    setK(n);
  };
  const keys = (e: KeyboardEvent) => {
    if (e.key === 'ArrowLeft') { e.preventDefault(); go(k + 1); }
    else if (e.key === 'ArrowRight') { e.preventDefault(); go(k - 1); }
  };
  const s = STEPS[k];

  return <div className="dm ps">
    <div className="ps-head">
      <p className="dm-label">Choice · Rhys, farmer · year 16, summer</p>
      <p className="ps-q">Why did Rhys tell Nell what happened?</p>
    </div>

    <div className="ps-graph" role="group" aria-label="The causes on each mind's timeline" onKeyDown={keys}>
      <ol className="ps-lanes">{MINDS.map(m => <li key={m}><span>{m}</span></li>)}</ol>
      <div className="ps-plot" ref={plot}>
        <i className="ps-life" style={{ left: `${x(STEPS[4].at.t)}%`, right: `${100 - x(STEPS[0].at.t)}%` }} aria-hidden="true" />
        <svg className="ps-arcs" viewBox={`0 0 ${size.w} ${size.h}`} aria-hidden="true">
          {STEPS.map((st, j) => st.via && [...st.via, st.at].slice(1).map((to, i) => {
            const from = st.via![i];
            return <path key={`${j}-${i}`} d={path(from, to, size.w, size.h)} pathLength={1} className={j <= k ? 'on' : undefined} style={{ ['--d' as string]: `${i * 110}ms` }} />;
          }))}
        </svg>
        <i className="ps-cursor" ref={cursor} aria-hidden="true" />
        {STEPS.map((st, j) => <span key={j}>
          {st.via?.map((m, i) => <i key={i} className={`ps-via${j <= k ? ' on' : ''}`} style={{ left: `${x(m.t)}%`, top: `${(m.lane + 0.5) * (100 / MINDS.length)}%`, ['--d' as string]: `${i * 110}ms` }} aria-hidden="true" />)}
          <button type="button" className={`ps-node ${st.shape}${j <= k ? ' on' : ''}${j === k ? ' now' : ''}`} style={{ left: `${x(st.at.t)}%`, top: `${(st.at.lane + 0.5) * (100 / MINDS.length)}%` }} aria-label={`${j + 1} of ${STEPS.length}: ${st.kind}, ${st.text}`} aria-current={j === k ? 'step' : undefined} onClick={() => go(j)}>
            <i />{j <= k && <b>{j + 1}</b>}
          </button>
        </span>)}
      </div>
      <ol className="ps-ticks" aria-hidden="true">{TICKS.map(([t, l]) => <li key={t} style={{ left: `${x(t)}%` }}>{l}</li>)}</ol>
    </div>

    <div className="ps-foot">
      <div className="ps-card" aria-live="polite">
        <div key={k} className="ps-card-in">
          <p className="dm-label">{s.kind}</p>
          <p className="ps-t">{s.text}</p>
          {s.sub && <p className="ps-s">{s.sub}</p>}
          {s.quote && <p className="ps-quote">{s.quote}</p>}
        </div>
      </div>
      <div className="ps-ctl">
        <p className="ps-count dm-num" aria-hidden="true">{k + 1}<span> / {STEPS.length}</span></p>
        <button type="button" className="dm-chip dm-chip-sq" aria-label="Forward in time" disabled={k === 0} onClick={() => go(k - 1)}><Chev dir="r" /></button>
        {k < STEPS.length - 1
          ? <button type="button" className="dm-chip dm-chip-ink" onClick={() => go(k + 1)}><Chev dir="l" />Walk it back</button>
          : <button type="button" className="dm-chip" onClick={() => go(0)}><Again />From the top</button>}
      </div>
    </div>
    <p className="ps-sum dm-label">58 causes upstream · the oldest 21 years earlier</p>
  </div>;
}

const Chev = ({ dir }: { dir: 'l' | 'r' }) => <svg className="dm-chev" viewBox="0 0 20 20" aria-hidden="true"><path d={dir === 'l' ? 'M12 4.5L6.5 10l5.5 5.5' : 'M8 4.5l5.5 5.5L8 15.5'} /></svg>;
