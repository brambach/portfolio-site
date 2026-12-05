import { useEffect, useRef, type MutableRefObject, type RefObject } from 'react';
import { mountField, type Field as FieldApi } from '../lakeside/field';
import type { Tint, YearControl } from '../lakeside/engine';
import type { BfEvent } from '../lakeside/butterfly';
import type { Opening } from './specimenStore';
import { finePointer, reduced, testing } from '../avenue/feel';
import { soundOn, tick, type Tick } from '../avenue/tick';
import { scrollToY } from '../avenue/feel';
import { askHatch } from './specimenStore';

/* The home page's ground: one panel of dots behind the whole page (lakeside/field.ts), with the lakeside in the hero,
   the night air down the middle and the lake again in the footer. This puts it on the page and hands it the pointer:
   a little light that follows the mouse, taps that send rings through the dots (and do what the lakes do with a tap
   in the hero and the footer), and the rules of whatever is under the pointer or the focus lit up. */

type Props = {
  /** The page. The field fills it and reads it: the hero (.wd-hero), the footer (#contact), and anything marked
   *  data-quiet or data-rule. */
  host: RefObject<HTMLElement | null>;
  hud?: RefObject<HTMLElement | null>;
  start: number;
  holiday: boolean;
  lift?: (aspect: number) => number;
  year: MutableRefObject<YearControl | null>;
  field: MutableRefObject<FieldApi | null>;
  onTint?: (t: Tint) => void;
  onState: (s: 'on' | 'off') => void;
  /** The visitor's butterfly (specimenStore.ts), and what it does. */
  meet?: Opening | null;
  onButterfly?: (e: BfEvent, name: string) => void;
};

/** The butterfly's sounds, when sound is on and the visitor has already clicked or typed (a browser plays nothing
 *  before that, and says so in the console if asked to). */
const SOUNDS: Partial<Record<BfEvent, Tick>> = { beat: 'beat', crack: 'crack', hand: 'flutter', startle: 'flutter', sip: 'sip' };
const active = () => (navigator as Navigator & { userActivation?: { hasBeenActive: boolean } }).userActivation?.hasBeenActive ?? true;

const QUIET_TAP = 'a, button, input, textarea, select, label, [role="slider"], [role="button"], p, h1, h2, h3, li, figure, img, svg, [data-no-tap]';
/** Where a still cursor doesn't get a flower: anything you can press or type in, and the live demos. */
const NO_FLOWER = 'a, button, input, textarea, select, label, [role="slider"], [role="button"], .av-sp-plate, [data-no-tap]';

export default function Field({ host, hud, start, holiday, lift, year, field, onTint, onState, meet, onButterfly }: Props) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const tinted = useRef(onTint);
  tinted.current = onTint;
  const told = useRef(onButterfly);
  told.current = onButterfly;

  useEffect(() => {
    const c = canvas.current, h = host.current;
    const hero = h?.querySelector<HTMLElement>('.wd-hero');
    if (!c || !h || !hero || testing() || typeof ResizeObserver !== 'function') { onState('off'); return; }
    const perf = new URLSearchParams(location.search).has('perf');
    const f = mountField({
      canvas: c, host: h, hero, foot: h.querySelector<HTMLElement>('#contact'), hud: hud?.current ?? null, still: reduced(), perf,
      start, holiday, lift, onReady: () => onState('on'), onTint: t => tinted.current?.(t),
      meet, onButterfly: (e, name) => { const k = SOUNDS[e]; if (k && soundOn() && active()) tick(k); told.current?.(e, name); },
    });
    if (!f) { onState('off'); return; }
    field.current = f;
    year.current = f.year;

    // The pointer's light, and whatever it rests on lights its rules.
    let over: Element | null = null;
    const lit = (el: Element | null) => { if (el !== over) { over = el; f.hover(el); } };
    const move = (e: PointerEvent) => {
      if (e.pointerType !== 'mouse') return;
      f.point(e.clientX, e.clientY, true, !(e.target as Element | null)?.closest?.(NO_FLOWER));
      lit((e.target as Element | null)?.closest?.('[data-glow]') ?? null);
    };
    const leave = () => { f.point(0, 0, false); lit(null); };
    // A tap on the page itself (not on words or anything you can press) sends a ring out through the dots.
    const down = (e: PointerEvent) => {
      if (e.button !== 0) return;
      const t = e.target as Element | null;
      if (t?.closest?.(QUIET_TAP)) return;
      const hit = f.tap(e.clientX, e.clientY);
      if (soundOn()) tick(hit === 'water' ? 'soft' : hit === 'tree' ? 'tick' : 'detent');
    };
    // A finger held still on a phone: the butterfly's flower opens above it. A scroll takes the finger away.
    const touch = (e: PointerEvent) => {
      if (e.pointerType === 'mouse') return;
      const kind = e.type === 'pointerdown' ? 'down' : e.type === 'pointermove' ? 'move' : e.type === 'pointerup' ? 'up' : 'cancel';
      if (kind === 'down' && (e.target as Element | null)?.closest?.(QUIET_TAP)) return;
      f.finger(kind, e.clientX, e.clientY);
    };
    // A long press on open page shouldn't bring up the phone's menu over the flower.
    const menu = (e: Event) => { const t = e.target as Element | null; if (!finePointer() && !t?.closest?.(QUIET_TAP)) e.preventDefault(); };
    // B calls the butterfly (to whatever has the focus, or a flower in the middle); Shift B hatches a new one.
    const keys = (e: KeyboardEvent) => {
      if (e.metaKey || e.ctrlKey || e.altKey || e.key.toLowerCase() !== 'b' || e.repeat) return;
      const t = e.target as Element | null;
      if (t?.closest?.('input, textarea, select, [contenteditable="true"], [role="dialog"]')) return;
      if (e.shiftKey) { scrollToY(0); askHatch(); return; }
      const a = document.activeElement;
      if (a && a !== document.body && h.contains(a)) f.visit(a); else f.call();
    };
    addEventListener('keydown', keys);
    const focus = (e: FocusEvent) => lit((e.target as Element | null)?.closest?.('[data-glow]') ?? null);
    const blur = () => lit(null);
    if (finePointer()) addEventListener('pointermove', move, { passive: true });
    document.documentElement.addEventListener('pointerleave', leave);
    h.addEventListener('pointerdown', down);
    for (const t of ['pointerdown', 'pointermove', 'pointerup', 'pointercancel'] as const) h.addEventListener(t, touch, { passive: true });
    h.addEventListener('contextmenu', menu);
    h.addEventListener('focusin', focus);
    h.addEventListener('focusout', blur);
    return () => {
      removeEventListener('pointermove', move);
      document.documentElement.removeEventListener('pointerleave', leave);
      h.removeEventListener('pointerdown', down);
      for (const t of ['pointerdown', 'pointermove', 'pointerup', 'pointercancel'] as const) h.removeEventListener(t, touch);
      h.removeEventListener('contextmenu', menu);
      removeEventListener('keydown', keys);
      h.removeEventListener('focusin', focus);
      h.removeEventListener('focusout', blur);
      f.destroy();
      field.current = null; year.current = null;
    };
    // The field is set up once; later changes go through `year` and `field`.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return <div className="wd-field" aria-hidden="true"><canvas ref={canvas} /></div>;
}
