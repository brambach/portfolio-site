import { useEffect, useRef, useState, type MutableRefObject } from 'react';
import { SEASONS, type Season } from '../lakeside/config';
import { soundOn, tick } from '../avenue/tick';
import { keepHoliday, SEASON_AT } from './holiday';
import { Glyph } from './glyphs';
import type { YearControl as Control } from '../lakeside/engine';

/* The year, as a row of dots you can drag. The lit dot is where the year is; it walks along on its own as the seasons
   turn, and a finger or the pointer can take it anywhere, with the lake following on a spring. Under it, a glyph for
   each season jumps straight there, and the star switches the holiday lights. The arrow keys move it too. */

const DOTS = 48;
const NAMES: Record<Season, string> = { spring: 'Spring', summer: 'Summer', autumn: 'Autumn', winter: 'Winter' };

export default function Dial({ control, holiday, onHoliday }: { control: MutableRefObject<Control | null>; holiday: boolean; onHoliday: (on: boolean) => void }) {
  const track = useRef<HTMLDivElement>(null);
  const [season, setSeason] = useState<Season>('winter');
  const [at, setAt] = useState(0);
  const let_go = useRef(0);

  // Follow the year while the dial is on screen.
  useEffect(() => {
    const el = track.current;
    if (!el) return;
    let raf = 0, on = true, last = -1, lastSeason = '';
    const loop = () => {
      raf = 0;
      const y = control.current?.at();
      if (y !== undefined) {
        const v = Math.round(y * DOTS * 20) / 20;
        if (v !== last) { last = v; el.style.setProperty('--at', String(v)); }
        const s = SEASONS[Math.floor(((y + 0.0625) % 1) * 4) % 4];
        if (s !== lastSeason) { lastSeason = s; setSeason(s); setAt(Math.round(y * 100)); }
      }
      if (on) raf = requestAnimationFrame(loop);
    };
    const io = typeof IntersectionObserver === 'function' ? new IntersectionObserver(([e]) => {
      on = e.isIntersecting;
      if (on && !raf) raf = requestAnimationFrame(loop);
    }) : null;
    io?.observe(el);
    raf = requestAnimationFrame(loop);
    return () => { on = false; cancelAnimationFrame(raf); io?.disconnect(); };
  }, [control]);

  const go = (to: number, hold = 1400) => {
    clearTimeout(let_go.current);
    control.current?.scrub(((to % 1) + 1) % 1);
    let_go.current = window.setTimeout(() => control.current?.scrub(null), hold);
  };
  useEffect(() => () => clearTimeout(let_go.current), []);

  // Dragging along the row.
  useEffect(() => {
    const el = track.current;
    if (!el) return;
    let drag = false, lastDot = -1;
    const frac = (e: PointerEvent) => { const r = el.getBoundingClientRect(); return Math.min(0.999, Math.max(0, (e.clientX - r.left) / r.width)); };
    const down = (e: PointerEvent) => {
      if (e.button !== 0) return;
      drag = true;
      el.setPointerCapture(e.pointerId);
      el.classList.add('held');
      clearTimeout(let_go.current);
      control.current?.scrub(frac(e));
    };
    const move = (e: PointerEvent) => {
      if (!drag) return;
      const f = frac(e);
      control.current?.scrub(f);
      // A soft tick at each season's edge, if the sound is on.
      const d = Math.floor(f * 4);
      if (d !== lastDot && lastDot >= 0 && soundOn()) tick('tick');
      lastDot = d;
    };
    const up = () => {
      if (!drag) return;
      drag = false;
      el.classList.remove('held');
      let_go.current = window.setTimeout(() => control.current?.scrub(null), 900);
    };
    el.addEventListener('pointerdown', down);
    el.addEventListener('pointermove', move);
    el.addEventListener('pointerup', up);
    el.addEventListener('pointercancel', up);
    return () => { el.removeEventListener('pointerdown', down); el.removeEventListener('pointermove', move); el.removeEventListener('pointerup', up); el.removeEventListener('pointercancel', up); };
  }, [control]);

  const key = (e: React.KeyboardEvent) => {
    const y = control.current?.at() ?? 0;
    const step = e.shiftKey ? 0.25 : 1 / DOTS;
    if (e.key === 'ArrowRight' || e.key === 'ArrowUp') go(y + step, 1100);
    else if (e.key === 'ArrowLeft' || e.key === 'ArrowDown') go(y - step, 1100);
    else if (e.key === 'Home') go(SEASON_AT.spring);
    else if (e.key === 'End') go(SEASON_AT.winter);
    else return;
    e.preventDefault();
  };

  const lights = () => {
    const next = !holiday;
    keepHoliday(next);
    onHoliday(next);
    control.current?.holiday(next);
    if (soundOn()) tick('detent');
    // The lights belong to winter: switching them on takes the lake there.
    if (next && season !== 'winter') go(SEASON_AT.winter, 1800);
  };

  return <div className="wd-dial">
    <div className="wd-track" ref={track} role="slider" tabIndex={0} aria-label="Season" aria-valuemin={0} aria-valuemax={100} aria-valuenow={at}
      aria-valuetext={NAMES[season]} onKeyDown={key}>
      {Array.from({ length: DOTS }, (_, i) => <i key={i} style={{ ['--i' as string]: i }} />)}
    </div>
    <div className="wd-seasons">
      {SEASONS.map(s => <button key={s} type="button" className="wd-chip" aria-label={NAMES[s]} title={NAMES[s]} aria-pressed={season === s}
        onClick={() => { go(SEASON_AT[s]); if (soundOn()) tick('tick'); }}><Glyph name={s} /></button>)}
      <button type="button" className="wd-chip wd-star" aria-label="Holiday lights" title="Holiday lights" aria-pressed={holiday} onClick={lights}><Glyph name="lights" /></button>
    </div>
  </div>;
}
