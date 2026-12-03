import { useEffect, useRef, useState, type MutableRefObject } from 'react';
import { mountLakeside, type Mounted, type Tint } from '../lakeside/engine';
import { reduced, testing } from '../avenue/feel';
import { soundOn, tick } from '../avenue/tick';
import '../lakeside/lakeside.css';

/* The lakeside as the page's own ground. It fills its box, and it's an instrument: the pointer carries a little light
   across the dots, a tap on the lake sends out a ring, a tap in the willow shakes the season out of it, and a tap on the
   night sky sends a shooting star. The dial (Dial.tsx) turns the year. A page drives it through `control`. */

export type Control = Mounted;

type Props = {
  className?: string;
  label: string;
  start: number;
  holiday: boolean;
  pace?: number;
  /** Clicks and taps do things, and the pointer carries light. */
  play?: boolean;
  hud?: boolean;
  control?: MutableRefObject<Control | null>;
  onTint?: (t: Tint) => void;
  /** Mount only once the box is within a screen or so of view (a scene further down the page). */
  lazy?: boolean;
  /** Raise the world up the box, by the box's aspect (see layout.ts). */
  lift?: (aspect: number) => number;
};

export default function Scene({ className = '', label, start, holiday, pace = 1, play = false, hud = false, control, onTint, lazy = false, lift }: Props) {
  const box = useRef<HTMLDivElement>(null), canvas = useRef<HTMLCanvasElement>(null), read = useRef<HTMLSpanElement>(null);
  const [state, setState] = useState<'wait' | 'on' | 'off'>('wait');
  const [near, setNear] = useState(!lazy);
  const tinted = useRef(onTint);
  tinted.current = onTint;

  useEffect(() => {
    const b = box.current;
    if (near || !b) return;
    if (typeof IntersectionObserver !== 'function') { setNear(true); return; }
    const io = new IntersectionObserver(([e]) => { if (e.isIntersecting) { setNear(true); io.disconnect(); } }, { rootMargin: '120% 0px' });
    io.observe(b);
    return () => io.disconnect();
  }, [near]);

  useEffect(() => {
    const c = canvas.current, b = box.current;
    if (!near) return;
    if (!c || !b || testing() || typeof ResizeObserver !== 'function' || typeof IntersectionObserver !== 'function') { setState('off'); return; }
    const perf = new URLSearchParams(location.search).has('perf');
    const m = mountLakeside({
      canvas: c, box: b, hud: hud ? read.current : null, still: reduced(), perf, start, holiday, pace, lift,
      onReady: () => setState('on'), onTint: t => tinted.current?.(t),
    });
    if (!m) { setState('off'); return; }
    if (control) control.current = m;
    return () => { m.destroy(); if (control) control.current = null; };
    // The scene is set up once; later changes go through `control`.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [near]);

  // Playing with it: light under the pointer, and a tap does what the spot it lands on does.
  useEffect(() => {
    const b = box.current;
    if (!b || !play) return;
    const at = (e: PointerEvent) => { const r = b.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top] as const; };
    const move = (e: PointerEvent) => { if (e.pointerType === 'mouse') { const [x, y] = at(e); control?.current?.point(x, y, true); } };
    const leave = () => control?.current?.point(0, 0, false);
    const down = (e: PointerEvent) => {
      if (e.button !== 0 || (e.target as Element).closest('a, button, [role="slider"]')) return;
      const [x, y] = at(e);
      const hit = control?.current?.tap(x, y);
      if (hit && soundOn()) tick(hit === 'water' ? 'soft' : hit === 'tree' ? 'tick' : 'detent');
    };
    b.addEventListener('pointermove', move, { passive: true });
    b.addEventListener('pointerleave', leave);
    b.addEventListener('pointerdown', down);
    return () => { b.removeEventListener('pointermove', move); b.removeEventListener('pointerleave', leave); b.removeEventListener('pointerdown', down); };
  }, [play, control]);

  return <div className={`lk wd-scene ${className}`} data-state={state} ref={box}>
    <div role="img" aria-label={label} className="wd-scene-img"><canvas ref={canvas} aria-hidden="true" /></div>
    {hud && <span className="wd-hud av-mono" ref={read} aria-hidden="true" />}
  </div>;
}
