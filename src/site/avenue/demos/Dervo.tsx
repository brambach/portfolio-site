import { useEffect, useRef, useState, type KeyboardEvent, type PointerEvent } from 'react';
import { Motion } from '../spring';
import { tick } from '../tick';
import { instant, useScript, useSeen, beat } from './kit';
import './demos.css';

/* Dervo, playable: one night of one thread in the Mac app, on a scrubber. A request comes in, Home splits it into two
   jobs by the files they touch (they nest under the thread), Claude Code finishes one and hits its usage limit halfway
   through the other, and the thread carries on in Codex from its own record until it ends with an honest report. Drag
   the playhead, or fling it: it carries its speed and settles on the nearest moment. The project and the night are
   examples, like the screens on Dervo's page; what the app does at each step is what it did. */

type State = 'run' | 'done' | 'limit' | 'wait' | 'off';
type Event = { m: number; who: string; job?: string; text: string; jobs?: true; handoff?: true; limit?: true };

/** Minutes after midnight. */
const EVENTS: Event[] = [
  { m: 100, who: 'You', text: 'Add a connector picker to settings, with search' },
  { m: 101, who: 'Home', text: 'Two jobs, split by the files they touch.', jobs: true },
  { m: 118, who: 'Claude Code', job: 'Picker UI', text: 'Done. The picker opens from settings.' },
  { m: 134, who: 'Claude Code', job: 'Connector search', text: 'Hit Claude’s usage limit halfway.', limit: true },
  { m: 135, who: 'Dervo', text: 'Continued in Codex, from the thread’s own record.', handoff: true },
  { m: 151, who: 'Codex', job: 'Connector search', text: 'Report: search works. Didn’t get to test keyboard navigation.' },
];
const M0 = EVENTS[0].m, M1 = EVENTS[EVENTS.length - 1].m;
const pos = (i: number) => (EVENTS[i].m - M0) / (M1 - M0);
const HANDOFF = EVENTS.findIndex(e => e.handoff);
const clock = (m: number) => `${Math.floor(m / 60)}:${String(Math.round(m % 60)).padStart(2, '0')} AM`;
/** The last moment at or before `v` on the scrubber. */
const at = (v: number) => { let i = 0; EVENTS.forEach((_, j) => { if (pos(j) <= v + 0.004) i = j; }); return i; };
const nearest = (v: number) => EVENTS.reduce((b, _, j) => (Math.abs(pos(j) - v) < Math.abs(pos(b) - v) ? j : b), 0);

const thread = (i: number): State => (i === 5 ? 'done' : i === 3 ? 'limit' : 'run');
const picker = (i: number): State => (i < 1 ? 'off' : i < 2 ? 'run' : 'done');
const search = (i: number): State => (i < 1 ? 'off' : i === 3 ? 'limit' : i >= 5 ? 'done' : 'run');

export default function Dervo() {
  const [i, setI] = useState(() => (instant() ? EVENTS.length - 1 : 0));
  const [drag, setDrag] = useState(false);
  const [box, seen] = useSeen<HTMLDivElement>(0.5);
  const track = useRef<HTMLDivElement>(null), handle = useRef<HTMLDivElement>(null), stamp = useRef<HTMLSpanElement>(null);
  const motion = useRef<Motion | null>(null), idx = useRef(i), played = useRef(false);
  const script = useScript();

  useEffect(() => {
    const h = handle.current, s = stamp.current;
    if (!h || !s) return;
    const paint = (v: number) => {
      const c = Math.max(0, Math.min(1, v));
      h.style.left = `${(c * 100).toFixed(3)}%`;
      s.textContent = clock(M0 + c * (M1 - M0));
      const n = at(c);
      if (n !== idx.current) {
        idx.current = n;
        setI(n);
        tick(n === HANDOFF ? 'detent' : 'tick');
        if (n === HANDOFF) beat('dervo', 'glint');
      }
    };
    motion.current = new Motion(pos(idx.current), 'detent', paint);
    paint(pos(idx.current));
    return () => motion.current?.stop();
  }, []);

  /** Plays from where it is to the end, resting a moment on each step. From the end it starts over. */
  const play = () => {
    const m = motion.current;
    if (!m) return;
    let from = idx.current;
    if (from >= EVENTS.length - 1) { m.jump(0); from = 0; }
    const steps: [number, () => void][] = [];
    for (let j = from + 1; j < EVENTS.length; j++) steps.push([j === from + 1 ? 250 : j === HANDOFF + 1 ? 1300 : 1000, () => m.to(pos(j), { spring: 'settle' })]);
    script.play(steps);
  };

  // The first time it's well on screen, the night plays once on its own.
  useEffect(() => {
    if (!seen || played.current || instant()) return;
    played.current = true;
    play();
  }, [seen]);

  const fromX = (clientX: number) => {
    const r = track.current!.getBoundingClientRect();
    return Math.max(0, Math.min(1, (clientX - r.left) / Math.max(1, r.width)));
  };
  const last = useRef<{ v: number; t: number }[]>([]);
  const down = (e: PointerEvent<HTMLDivElement>) => {
    if (e.button !== 0) return;
    script.stop();
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
    setDrag(true);
    const v = fromX(e.clientX);
    last.current = [{ v, t: performance.now() }];
    motion.current?.to(v, { spring: 'snappy' });
  };
  const move = (e: PointerEvent<HTMLDivElement>) => {
    if (!drag) return;
    const v = fromX(e.clientX), t = performance.now();
    last.current = [...last.current.slice(-4), { v, t }];
    motion.current?.jump(v);
  };
  const up = () => {
    if (!drag) return;
    setDrag(false);
    const s = last.current, a = s[0], b = s[s.length - 1];
    const vel = b && a && b.t - a.t > 8 ? ((b.v - a.v) / (b.t - a.t)) * 1000 : 0;
    // Flung, it settles where the speed it was let go with would carry it.
    const goal = nearest(Math.max(0, Math.min(1, (b?.v ?? 0) + vel * 0.14)));
    motion.current?.to(pos(goal), { spring: 'detent', velocity: vel });
  };
  const keys = (e: KeyboardEvent) => {
    const k = e.key === 'ArrowRight' || e.key === 'ArrowUp' ? 1 : e.key === 'ArrowLeft' || e.key === 'ArrowDown' ? -1 : e.key === 'Home' ? -99 : e.key === 'End' ? 99 : 0;
    if (!k) return;
    e.preventDefault();
    script.stop();
    const n = Math.max(0, Math.min(EVENTS.length - 1, idx.current + k));
    motion.current?.to(pos(n), { spring: 'detent' });
  };

  const codex = i >= HANDOFF;
  return <div className="dm dv2" ref={box}>
    <div className="dv2-win">
      <div className="dv2-bar" aria-hidden="true"><i /><i /><i /><span>dervo app</span></div>
      <div className="dv2-body">
        <aside className="dv2-side" aria-label="Threads">
          <p className="dv2-proj"><span className="dv2-logo" aria-hidden="true">d</span><span><b>dervo app</b><small>~/dervo/app</small></span></p>
          <p className="dv2-it">Home</p>
          <p className="dv2-h">Orchestrator</p>
          <p className="dv2-it"><Dot s="wait" />Ideas storage</p>
          <p className="dv2-it sel"><Dot s={thread(i)} />Connector picker</p>
          <p className={`dv2-it sub${i >= 1 ? ' on' : ''}`}><Dot s={picker(i)} />Picker UI</p>
          <p className={`dv2-it sub${i >= 1 ? ' on' : ''}`}><Dot s={search(i)} />Connector search</p>
          <p className="dv2-it"><Dot s="done" />Live board</p>
        </aside>
        <div className="dv2-main">
          <div className="dv2-top">
            <p className="dv2-title">Connector picker</p>
            <p className={`dv2-agent${codex ? ' codex' : ''}`} aria-label={`Running on ${codex ? 'Codex' : 'Claude Code'}`}><i aria-hidden="true" /><span>Claude Code</span><span>Codex</span></p>
          </div>
          <div className={`dv2-jobs${i >= 1 ? ' on' : ''}`} aria-hidden="true"><span><Dot s={picker(i)} />Picker UI</span><span><Dot s={search(i)} />Connector search</span></div>
          <ol className="dv2-log" aria-live="polite">
            {EVENTS.map((e, j) => <li key={j} className={`${j <= i ? 'past' : 'next'}${j === i ? ' now' : ''}${e.handoff ? ' hand' : ''}${e.limit ? ' limit' : ''}`} aria-hidden={j > i}>
              <time>{clock(e.m)}</time>
              <div><p className="who">{e.who}{e.job && <span> · {e.job}</span>}</p><p className="what">{e.text}</p></div>
            </li>)}
          </ol>
          <div className="dv2-scrub">
            <button type="button" className="dv2-play" aria-label="Play the night" onClick={() => { tick('soft'); play(); }}><svg viewBox="0 0 20 20" aria-hidden="true"><path d="M7 5.2v9.6L15 10z" /></svg></button>
            <div className={`dv2-track${drag ? ' drag' : ''}`} ref={track} onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up}>
              <i className="dv2-rail" />
              {EVENTS.map((e, j) => <i key={j} className={`dv2-tick${e.handoff ? ' hand' : ''}${j <= i ? ' on' : ''}`} style={{ left: `${pos(j) * 100}%` }} />)}
              <div className="dv2-handle" ref={handle} role="slider" tabIndex={0} aria-label="Time" aria-valuemin={0} aria-valuemax={EVENTS.length - 1} aria-valuenow={i} aria-valuetext={`${clock(EVENTS[i].m)}, ${EVENTS[i].who}: ${EVENTS[i].text}`} onKeyDown={keys}>
                <span className="dv2-stamp" ref={stamp} aria-hidden="true">{clock(EVENTS[i].m)}</span>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  </div>;
}

function Dot({ s }: { s: State }) {
  return <i className={`dv2-dot ${s}`} aria-hidden="true">{s === 'done' && <svg viewBox="0 0 10 10"><path d="M2.6 5.2l1.6 1.6 3.2-3.4" /></svg>}</i>;
}
