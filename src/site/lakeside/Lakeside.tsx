import { useEffect, useRef, useState } from 'react';
import { mountLakeside, type Mounted } from './engine';
import './lakeside.css';

/* The lakeside: a willow on a hill above a lake, drawn as a field of small glowing dots, through a year that turns
   every 80 seconds. Drop it in any box with a size; it fills the box. The knobs are in lakeside/config.ts.

   Before WebGL is up the box shows the backdrop colour, and the dots arrive from the dark, so there's nothing to
   flash. Without WebGL it keeps a quiet gradient in the same colours. */

const reduced = () => typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
const HUD_KEY = 'lakeside-hud';

export default function Lakeside({ className = '', label = 'A willow on a hill beside a lake, drawn in small glowing dots, turning slowly through the seasons.' }: { className?: string; label?: string }) {
  const box = useRef<HTMLDivElement>(null), canvas = useRef<HTMLCanvasElement>(null), hud = useRef<HTMLSpanElement>(null);
  const engine = useRef<Mounted | null>(null);
  const [state, setState] = useState<'wait' | 'on' | 'off'>('wait');
  const [hudOn, setHudOn] = useState(() => { try { return localStorage.getItem(HUD_KEY) !== 'off'; } catch { return true; } });

  useEffect(() => {
    const c = canvas.current, b = box.current;
    if (!c || !b || typeof ResizeObserver !== 'function' || typeof IntersectionObserver !== 'function') { setState('off'); return; }
    const perf = new URLSearchParams(location.search).has('perf');
    const m = mountLakeside({ canvas: c, box: b, hud: hud.current, still: reduced(), perf, onReady: () => setState('on') });
    if (!m) { setState('off'); return; }
    engine.current = m;
    return () => { m.destroy(); engine.current = null; };
  }, []);

  const toggle = () => setHudOn(on => {
    try { localStorage.setItem(HUD_KEY, on ? 'off' : 'on'); } catch { /* private mode */ }
    return !on;
  });
  useEffect(() => { engine.current?.showHud(hudOn); }, [hudOn, state]);
  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if (e.key !== 'h' || e.metaKey || e.ctrlKey || e.altKey) return;
      const t = e.target as HTMLElement | null;
      if (t && (t.isContentEditable || /^(input|textarea|select)$/i.test(t.tagName))) return;
      toggle();
    };
    addEventListener('keydown', key);
    return () => removeEventListener('keydown', key);
  }, []);

  return <div className={`lk ${className}`} data-state={state} ref={box} role="img" aria-label={label}>
    <canvas ref={canvas} aria-hidden="true" />
    <button type="button" className="lk-hud" data-on={hudOn} onClick={toggle} aria-label={hudOn ? 'Hide the scene readout' : 'Show the scene readout'} aria-pressed={hudOn}>
      <span ref={hud} aria-hidden="true" />
    </button>
  </div>;
}
