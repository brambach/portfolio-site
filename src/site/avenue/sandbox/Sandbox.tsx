import { useCallback, useEffect, useLayoutEffect, useRef, useState, type KeyboardEvent, type PointerEvent as RPointerEvent } from 'react';
import { clamp, reduced } from '../feel';
import { Motion, SPRINGS, type Spring } from '../spring';
import { tick } from '../tick';
import { bezier, brief, CURVES, curveCode, curveName, curveStats, RANGE, reach, springAt, springCode, springName, springStats, SPRING_PRESETS, type Bezier, type Out } from './curves';
import './sandbox.css';

/* The motion sandbox, behind "the motion" in the line on the home (Tune.tsx opens it). The site's own four springs and
   the curve it moves almost everything on, to pull on and feel: a graph of the motion over time, a puck on a rail at
   its right edge that runs the motion for real, and next to the rail the spacing of every frame, the way an animator
   checks a move. Change anything and the graph reshapes on a spring, then plays. What it shows can be copied as CSS
   or as a Framer Motion transition, and it's the same spring the page uses (spring.ts).

   Under reduced motion nothing plays by itself; the play button still runs it, because pressing it asks to see it. */

type Mode = 'spring' | 'curve';
type Params = { stiffness: number; damping: number; mass: number; x1: number; y1: number; x2: number; y2: number; ms: number };
const KEYS = ['stiffness', 'damping', 'mass', 'x1', 'y1', 'x2', 'y2', 'ms'] as const;

const START: Params = { ...SPRINGS.detent, x1: 0.16, y1: 1, x2: 0.3, y2: 1, ms: 800 };
const springOf = (p: Params): Spring => ({ stiffness: p.stiffness, damping: p.damping, mass: p.mass });
const ptsOf = (p: Params): Bezier => [p.x1, p.y1, p.x2, p.y2];
const mix = (a: Params, b: Params, t: number) => Object.fromEntries(KEYS.map(k => [k, a[k] + (b[k] - a[k]) * t])) as Params;

/** The values the graph and the knobs show. They follow the real ones on a spring when a preset is picked, so the
 *  curve reshapes instead of jumping, and they jump with a knob that's being dragged, so nothing lags the hand. */
function useShown(init: Params) {
  const [shown, setShown] = useState(init);
  const cur = useRef(init), from = useRef(init), to = useRef(init), m = useRef<Motion | null>(null);
  useEffect(() => {
    m.current = new Motion(1, 'snappy', v => { cur.current = mix(from.current, to.current, v); setShown(cur.current); });
    return () => m.current?.stop();
  }, []);
  const set = useCallback((next: Params, glide: boolean, done?: () => void) => {
    to.current = next;
    const mo = m.current;
    if (!glide || !mo) { mo?.stop(); cur.current = next; setShown(next); done?.(); return; }
    from.current = cur.current;
    mo.jump(0).to(1, { onDone: done });
  }, []);
  return [shown, set] as const;
}

/** A number on the snappy spring, held where it is while `hold` is on. */
function useSprung(target: number, hold = false) {
  const [v, setV] = useState(target);
  const m = useRef<Motion | null>(null);
  useEffect(() => { m.current = new Motion(target, 'snappy', setV); return () => m.current?.stop(); }, []);
  useEffect(() => { if (!hold) m.current?.to(target); }, [target, hold]);
  return v;
}

/** A knob along a track. Drag it, click the track, or use the arrow keys (with shift for bigger steps). */
function Knob({ label, value, shown, min, max, step, fmt, set, done }: {
  label: string; value: number; shown: number; min: number; max: number; step: number;
  fmt: (v: number) => string; set: (v: number) => void; done: () => void;
}) {
  const track = useRef<HTMLDivElement>(null), held = useRef(false);
  const snap = (v: number) => clamp(+(min + Math.round((v - min) / step) * step).toFixed(4), min, max);
  const at = (x: number) => { const r = track.current!.getBoundingClientRect(); return snap(min + clamp((x - r.left) / Math.max(1, r.width)) * (max - min)); };
  const down = (e: RPointerEvent<HTMLDivElement>) => {
    if (e.button !== 0) return;
    held.current = true;
    e.currentTarget.setPointerCapture?.(e.pointerId);
    e.currentTarget.focus({ preventScroll: true });
    set(at(e.clientX));
  };
  const move = (e: RPointerEvent<HTMLDivElement>) => { if (held.current) set(at(e.clientX)); };
  const up = () => { if (held.current) { held.current = false; done(); } };
  const key = (e: KeyboardEvent<HTMLDivElement>) => {
    const big = e.shiftKey ? 10 : 1;
    const next = ({
      ArrowRight: value + step * big, ArrowUp: value + step * big, ArrowLeft: value - step * big, ArrowDown: value - step * big,
      PageUp: value + step * 10, PageDown: value - step * 10, Home: min, End: max,
    } as Record<string, number>)[e.key];
    if (next === undefined) return;
    e.preventDefault();
    set(snap(next));
    done();
  };
  return <div className="sb-knob">
    <p className="sb-knob-row"><span>{label}</span><span className="sb-num">{fmt(shown)}</span></p>
    <div className="sb-track" ref={track} role="slider" tabIndex={0} aria-label={label} aria-valuemin={min} aria-valuemax={max}
      aria-valuenow={value} aria-valuetext={fmt(value)} onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up} onKeyDown={key}
      style={{ ['--f' as string]: clamp((shown - min) / (max - min)).toFixed(4) }}>
      <i className="sb-fill" /><i className="sb-thumb" />
    </div>
  </div>;
}

/** Two labels and a thumb that slides between them on the snappy spring. */
function Seg<T extends string>({ value, options, set, label }: { value: T; options: [T, string][]; set: (v: T) => void; label: string }) {
  const thumb = useRef<HTMLElement>(null), m = useRef<Motion | null>(null);
  const i = Math.max(0, options.findIndex(o => o[0] === value));
  useEffect(() => {
    const el = thumb.current;
    if (!el) return;
    m.current = new Motion(i, 'snappy', v => { el.style.transform = `translate3d(${(v * 100).toFixed(2)}%, 0, 0)`; });
    m.current.jump(i);
    return () => m.current?.stop();
  }, []);
  useEffect(() => { m.current?.to(i); }, [i]);
  return <div className="sb-seg" role="group" aria-label={label} style={{ ['--n' as string]: options.length }}>
    <i className="sb-seg-thumb" ref={thumb} aria-hidden="true" />
    {options.map(([v, l], j) => <button key={v} type="button" aria-pressed={v === value} data-first={j === 0 ? '' : undefined} onClick={() => { if (v !== value) { tick('tick'); set(v); } }}>{l}</button>)}
  </div>;
}

const Play = () => <svg viewBox="0 0 20 20" aria-hidden="true"><path d="M7 5.2v9.6L14.6 10z" /></svg>;
const CopyIcon = () => <svg viewBox="0 0 24 24" aria-hidden="true"><rect x="8" y="8" width="12" height="12" rx="2.5" /><path d="M16 8V6.5A2.5 2.5 0 0 0 13.5 4h-7A2.5 2.5 0 0 0 4 6.5v7A2.5 2.5 0 0 0 6.5 16H8" /></svg>;
const Check = () => <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7.5" /></svg>;
const Close = () => <svg viewBox="0 0 20 20" aria-hidden="true"><path d="M5.5 5.5l9 9M14.5 5.5l-9 9" /></svg>;

/* The graph's room, in pixels: the curve in the middle, the rail down the right, the time along the foot. */
const PAD = { l: 8, r: 50, t: 18, b: 26 };

type Geo = { X: (t: number) => number; Y: (v: number) => number; rail: number; right: number; T: number; f: (t: number) => number };

/** The old way to copy, for a browser without the clipboard: a hidden box of text, selected and copied. */
function copyOld(text: string) {
  const back = document.activeElement as HTMLElement | null, ta = document.createElement('textarea');
  ta.value = text;
  ta.setAttribute('readonly', '');
  ta.style.cssText = 'position:fixed;top:0;left:0;opacity:0;pointer-events:none';
  document.body.append(ta);
  ta.select();
  let ok = false;
  try { ok = document.execCommand('copy'); } catch { ok = false; }
  ta.remove();
  back?.focus({ preventScroll: true });
  return ok;
}

const pct = (over: number) => (over > 0.005 ? `${Math.round(over * 100)}% over` : 'no overshoot');
const msText = (ms: number) => (ms >= 5990 ? '6 s+' : `${Math.round(ms)} ms`);

export default function Sandbox({ open, onClose }: { open: boolean; onClose: () => void }) {
  const [mode, setMode] = useState<Mode>('spring');
  const modeRef = useRef<Mode>('spring'), springRef = useRef<Spring>({ stiffness: 170, damping: 26, mass: 1 });
  const [p, setP] = useState(START);
  const [shown, show] = useShown(START);
  const [out, setOut] = useState<Out>('css');
  const [drag, setDrag] = useState<0 | 1 | 2>(0);
  const [copied, setCopied] = useState(false);
  const [size, setSize] = useState({ w: 340, h: 236 });
  const box = useRef<HTMLDivElement>(null);
  const dot = useRef<SVGCircleElement>(null), head = useRef<SVGLineElement>(null), link = useRef<SVGLineElement>(null), puck = useRef<SVGCircleElement>(null);
  const geo = useRef<Geo | null>(null), raf = useRef(0), playing = useRef(false), wait = useRef(0), copyT = useRef(0);

  // The graph is drawn in real pixels, so lines stay hairlines and dots stay round at any size.
  useEffect(() => {
    const el = box.current;
    if (!el || typeof ResizeObserver !== 'function') return;
    const ro = new ResizeObserver(([e]) => setSize({ w: Math.round(e.contentRect.width), h: Math.round(e.contentRect.height) }));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  /* What's drawn. */
  const s = springOf(shown), pts = ptsOf(shown);
  modeRef.current = mode; springRef.current = s;
  const st = springStats(s), cv = curveStats(pts), bz = bezier(pts);
  const T = mode === 'spring' ? st.T : shown.ms / 1000;
  const f = mode === 'spring' ? (t: number) => springAt(s, t) : (t: number) => bz(t / T);
  const r = mode === 'spring' ? { hi: 1 + Math.max(0, st.over), lo: 0 } : reach(bz, 1);
  const hiT = Math.max(1.12, r.hi + 0.08, ...(mode === 'curve' ? [shown.y1 + 0.08, shown.y2 + 0.08] : []));
  const loT = Math.min(-0.08, r.lo - 0.08, ...(mode === 'curve' ? [shown.y1 - 0.08, shown.y2 - 0.08] : []));
  // The frame eases to fit the motion, and holds still while a handle is being dragged so the hand isn't chasing it.
  const hi = useSprung(hiT, drag > 0), lo = useSprung(loT, drag > 0), span = useSprung(mode === 'spring' ? Math.max(0.3, T * 1.05) : T, drag > 0);
  const { w, h } = size;
  const pw = Math.max(1, w - PAD.l - PAD.r), ph = Math.max(1, h - PAD.t - PAD.b);
  const X = (t: number) => PAD.l + (t / span) * pw;
  const Y = (v: number) => PAD.t + ((hi - v) / Math.max(0.01, hi - lo)) * ph;
  const rail = w - 22;
  const right = w - PAD.r;
  geo.current = { X, Y, rail, right, T, f };

  const line = (fn: (t: number) => number, end: number, n = 150) => {
    let d = '';
    for (let i = 0; i <= n; i++) { const t = (end * i) / n; d += `${i ? 'L' : 'M'}${X(t).toFixed(1)} ${Y(fn(t)).toFixed(1)}`; }
    return d;
  };
  const springPath = line(t => springAt(s, t), span), curvePath = line(t => bz(t / (shown.ms / 1000)), shown.ms / 1000);
  const stepT = span <= 1.2 ? 0.1 : span <= 3 ? 0.25 : 0.5;
  const grid: number[] = [];
  for (let t = stepT; t < span - 1e-6 && grid.length < 60; t += stepT) grid.push(t);
  // Where the thing is on every frame at 60 a second: bunched where it's slow, spread where it's quick.
  const frames: number[] = [];
  for (let i = 0, n = Math.min(360, Math.ceil(T * 60)); i <= n; i++) frames.push(Y(f(Math.min(T, i / 60))));

  /* The run: the dot along the curve, the line down from it, and the puck on the rail, all from one clock. */
  const put = useCallback((t: number, v: number) => {
    const g = geo.current;
    if (!g) return;
    const x = Math.min(g.X(t), g.right), y = g.Y(v);
    dot.current?.setAttribute('cx', x.toFixed(2)); dot.current?.setAttribute('cy', y.toFixed(2));
    head.current?.setAttribute('x1', x.toFixed(2)); head.current?.setAttribute('x2', x.toFixed(2));
    link.current?.setAttribute('x1', x.toFixed(2)); link.current?.setAttribute('x2', String(g.rail));
    link.current?.setAttribute('y1', y.toFixed(2)); link.current?.setAttribute('y2', y.toFixed(2));
    puck.current?.setAttribute('cy', y.toFixed(2));
  }, []);
  const svg = useRef<SVGSVGElement>(null);
  const play = useCallback(() => {
    // The home page's butterfly hops on the same spring (lakeside/butterfly.ts).
    if (geo.current && modeRef.current === 'spring') window.dispatchEvent(new CustomEvent('wd:sandbox-play', { detail: springRef.current }));
    cancelAnimationFrame(raf.current);
    clearTimeout(wait.current);
    playing.current = true;
    svg.current?.classList.add('run');
    const t0 = performance.now();
    const step = (now: number) => {
      const g = geo.current!, t = Math.max(0, now - t0) / 1000, tt = Math.min(t, g.T);
      put(tt, g.f(tt));
      if (t < g.T + 0.4) { raf.current = requestAnimationFrame(step); return; }
      playing.current = false;
      svg.current?.classList.remove('run');
      put(g.T, 1);
    };
    raf.current = requestAnimationFrame(step);
  }, [put]);
  // Plays a beat after things stop changing; under reduced motion only the button plays it.
  const soon = useCallback((ms = 180) => {
    clearTimeout(wait.current);
    if (reduced()) return;
    wait.current = window.setTimeout(play, ms);
  }, [play]);
  useEffect(() => () => { cancelAnimationFrame(raf.current); clearTimeout(wait.current); clearTimeout(copyT.current); }, []);
  // At rest, the puck sits on the mark and the dot at the end of the curve.
  useLayoutEffect(() => { if (!playing.current) put(T, 1); });
  useEffect(() => { if (open) soon(320); else { cancelAnimationFrame(raf.current); clearTimeout(wait.current); } }, [open, soon]);

  /* Changes. */
  const change = (next: Partial<Params>, glide = false, then?: () => void) => {
    const n = { ...p, ...next };
    setP(n);
    show(n, glide, then);
  };
  const pick = (name: string) => {
    tick('tick');
    if (mode === 'spring') change(SPRINGS[name as keyof typeof SPRINGS], true, () => soon(60));
    else { const [x1, y1, x2, y2] = CURVES[name]; change({ x1, y1, x2, y2 }, true, () => soon(60)); }
  };
  const turn = (m: Mode) => { setMode(m); soon(260); };

  /* The curve's two handles: dragged, or moved with the arrow keys. */
  const grab = (which: 1 | 2) => (e: RPointerEvent<HTMLButtonElement>) => {
    if (e.button !== 0) return;
    e.currentTarget.setPointerCapture?.(e.pointerId);
    setDrag(which);
  };
  const pull = (which: 1 | 2) => (e: RPointerEvent<HTMLButtonElement>) => {
    if (drag !== which || !box.current) return;
    const b = box.current.getBoundingClientRect();
    const x = clamp((e.clientX - b.left - PAD.l) / pw), y = clamp(hi - ((e.clientY - b.top - PAD.t) / ph) * (hi - lo), -1, 2);
    change(which === 1 ? { x1: +x.toFixed(2), y1: +y.toFixed(2) } : { x2: +x.toFixed(2), y2: +y.toFixed(2) });
  };
  const drop = () => { if (drag) { setDrag(0); soon(120); } };
  const nudgeKey = (which: 1 | 2) => (e: KeyboardEvent<HTMLButtonElement>) => {
    const d = e.shiftKey ? 0.1 : 0.01;
    const [dx, dy] = ({ ArrowLeft: [-d, 0], ArrowRight: [d, 0], ArrowUp: [0, d], ArrowDown: [0, -d] } as Record<string, [number, number]>)[e.key] ?? [0, 0];
    if (!dx && !dy) return;
    e.preventDefault();
    const x = which === 1 ? p.x1 : p.x2, y = which === 1 ? p.y1 : p.y2;
    const nx = +clamp(x + dx).toFixed(2), ny = +clamp(y + dy, -1, 2).toFixed(2);
    change(which === 1 ? { x1: nx, y1: ny } : { x2: nx, y2: ny });
    soon(320);
  };

  /* What gets copied. */
  const code = mode === 'spring' ? springCode(springOf(p), out) : curveCode(ptsOf(p), p.ms, out);
  const done = () => {
    tick('detent');
    setCopied(true);
    clearTimeout(copyT.current);
    copyT.current = window.setTimeout(() => setCopied(false), 1600);
  };
  const copy = async () => {
    try { await navigator.clipboard.writeText(code); done(); } catch { if (copyOld(code)) done(); }
  };

  const named = mode === 'spring' ? springName(springOf(p)) : curveName(ptsOf(p));
  const over = mode === 'spring' ? st.over : cv.over;
  const h1 = { x: X(shown.x1 * T), y: Y(shown.y1) }, h2 = { x: X(shown.x2 * T), y: Y(shown.y2) };

  return <div className={`sb sb-${mode}`}>
    <div className="sb-head">
      <Seg<Mode> label="Kind of motion" value={mode} set={turn} options={[['spring', 'Spring'], ['curve', 'Curve']]} />
      <button type="button" className="sb-x" onClick={onClose} aria-label="Close"><Close /></button>
    </div>

    <div className="sb-graph" ref={box}>
      <svg ref={svg} width={w} height={h} aria-hidden="true">
        <g className="sb-grid">
          {grid.map(t => <line key={t} x1={X(t)} x2={X(t)} y1={PAD.t - 6} y2={h - PAD.b} />)}
          <line className="base" x1={PAD.l} x2={w - PAD.r + 8} y1={Y(0)} y2={Y(0)} />
          <line className="mark" x1={PAD.l} x2={w - PAD.r + 8} y1={Y(1)} y2={Y(1)} />
          {over > 0.005 && <line className="peak" x1={PAD.l} x2={w - PAD.r + 8} y1={Y(1 + over)} y2={Y(1 + over)} />}
        </g>
        {over > 0.005 && <text className="sb-tag" x={PAD.l + 2} y={Y(1 + over) - 5}>+{Math.round(over * 100)}%</text>}
        <g className="sb-arms">
          <line x1={X(0)} y1={Y(0)} x2={h1.x} y2={h1.y} />
          <line x1={X(T)} y1={Y(1)} x2={h2.x} y2={h2.y} />
        </g>
        <defs><clipPath id="sb-clip"><rect x={0} y={-400} width={right + 6} height={h + 800} /></clipPath></defs>
        <g clipPath="url(#sb-clip)">
          <path className="sb-path sp" d={springPath} />
          <path className="sb-path cv" d={curvePath} />
        </g>
        <line className="sb-head-l" ref={head} y1={PAD.t - 6} y2={h - PAD.b} />
        <line className="sb-link" ref={link} />
        <circle className="sb-dot" ref={dot} r="4.5" />
        <g className="sb-rail">
          <line x1={rail} x2={rail} y1={Math.min(Y(hi), PAD.t)} y2={h - PAD.b} />
          {frames.map((y, i) => <line key={i} className="fr" x1={rail - 9} x2={rail - 4} y1={y} y2={y} />)}
          <line className="end" x1={rail - 6} x2={rail + 6} y1={Y(0)} y2={Y(0)} />
          <line className="end" x1={rail - 6} x2={rail + 6} y1={Y(1)} y2={Y(1)} />
          <circle className="sb-puck" ref={puck} cx={rail} r="6.5" />
        </g>
        <text className="sb-tag end" x={clamp(X(T), PAD.l + 22, right + 4)} y={h - 8}>{msText(T * 1000)}</text>
        <line className="sb-tick" x1={Math.min(X(T), right)} x2={Math.min(X(T), right)} y1={h - PAD.b} y2={h - PAD.b + 5} />
      </svg>
      {mode === 'curve' && <>
        <button type="button" className={`sb-h${drag === 1 ? ' on' : ''}`} style={{ transform: `translate3d(${h1.x.toFixed(1)}px, ${h1.y.toFixed(1)}px, 0)` }}
          aria-label={`First handle, ${p.x1.toFixed(2)}, ${p.y1.toFixed(2)}`} onPointerDown={grab(1)} onPointerMove={pull(1)} onPointerUp={drop} onPointerCancel={drop} onKeyDown={nudgeKey(1)} />
        <button type="button" className={`sb-h${drag === 2 ? ' on' : ''}`} style={{ transform: `translate3d(${h2.x.toFixed(1)}px, ${h2.y.toFixed(1)}px, 0)` }}
          aria-label={`Second handle, ${p.x2.toFixed(2)}, ${p.y2.toFixed(2)}`} onPointerDown={grab(2)} onPointerMove={pull(2)} onPointerUp={drop} onPointerCancel={drop} onKeyDown={nudgeKey(2)} />
      </>}
    </div>

    <div className="sb-ctl">
      <div className="sb-chips" role="group" aria-label={mode === 'spring' ? 'This site’s springs' : 'Curves'}>
        {(mode === 'spring' ? SPRING_PRESETS : Object.keys(CURVES)).map(n => <button key={n} type="button" className="sb-chip" aria-pressed={named === n} onClick={() => pick(n)}>{n}</button>)}
      </div>
      {mode === 'spring' ? <div className="sb-knobs">
        <Knob label="Stiffness" value={p.stiffness} shown={shown.stiffness} {...RANGE.stiffness} fmt={v => String(Math.round(v))} set={v => change({ stiffness: v })} done={() => soon()} />
        <Knob label="Damping" value={p.damping} shown={shown.damping} {...RANGE.damping} fmt={v => String(Math.round(v))} set={v => change({ damping: v })} done={() => soon()} />
        <Knob label="Mass" value={p.mass} shown={shown.mass} {...RANGE.mass} fmt={v => v.toFixed(1)} set={v => change({ mass: v })} done={() => soon()} />
      </div> : <div className="sb-knobs">
        <Knob label="Duration" value={p.ms} shown={shown.ms} {...RANGE.ms} fmt={v => `${Math.round(v)} ms`} set={v => change({ ms: v })} done={() => soon()} />
        <p className="sb-pts"><span>First handle</span><span className="sb-num">{shown.x1.toFixed(2)}, {shown.y1.toFixed(2)}</span></p>
        <p className="sb-pts"><span>Second handle</span><span className="sb-num">{shown.x2.toFixed(2)}, {shown.y2.toFixed(2)}</span></p>
      </div>}
      <div className="sb-read">
        <button type="button" className="sb-play" onClick={play} aria-label="Play"><Play /></button>
        <p className="sb-num"><b>{msText(T * 1000)}</b><span>{pct(over)}</span></p>
      </div>
    </div>

    <div className="sb-foot">
      <div className="sb-foot-row">
        <Seg<Out> label="Copy as" value={out} set={setOut} options={[['css', 'CSS'], ['framer', 'Framer Motion']]} />
        <span className="sb-copywrap">
          <span className={copied ? 'sb-copied on' : 'sb-copied'} aria-hidden="true">Copied</span>
          <button type="button" className={copied ? 'sb-copy done' : 'sb-copy'} onClick={copy} aria-label={copied ? 'Copied' : 'Copy'} aria-live="polite">{copied ? <Check /> : <CopyIcon />}</button>
        </span>
      </div>
      <pre className="sb-code"><code>{brief(code)}</code></pre>
    </div>
  </div>;
}
