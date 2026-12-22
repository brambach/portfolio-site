import { useCallback, useEffect, useLayoutEffect, useRef, useState, type ComponentType, type KeyboardEvent, type PointerEvent as RPointerEvent } from 'react';
import { createPortal } from 'react-dom';
import { onScroll, reduced, scrollToY } from './feel';
import { offset, springCss, type Spring } from './spring';
import { tick } from './tick';

/* "the motion", in the line on the home, opens the motion sandbox (sandbox/Sandbox.tsx). A small pill after the words
   holds a spring's curve with a dot at its start; on hover the dot runs the curve, on the very spring it draws. The
   sandbox itself is its own chunk, fetched when the pointer comes near or a finger lands, so the home doesn't carry it.

   On a computer it opens over the line, from the pill, and goes with a click outside it, Escape, or a scroll away. On a
   phone it comes up from the bottom as a sheet over a dimmed page, and goes with a tap on the page, Escape, or a pull
   down on its handle. Focus goes into it and comes back to the words. */

type Box = ComponentType<{ open: boolean; onClose: () => void }>;
let Sandbox: Box | null = null, fetching: Promise<void> | null = null;
const prefetch = () => (fetching ??= import('./sandbox/Sandbox').then(m => { Sandbox = m.default; }));

/** The pill's spring: bouncier than the site's own, so its curve reads as a spring at the size of a letter. */
const ICON: Spring = { stiffness: 400, damping: 16, mass: 1 };
const ICON_CSS = springCss(ICON);
/** The curve in the pill, in a 100 by 56 box: from (14, 40) at rest to (86, 17) on the mark, the dot's own path. */
const ICON_PATH = (() => {
  const T = ICON_CSS.ms / 1000;
  let d = '';
  for (let i = 0; i <= 40; i++) {
    const t = (T * i) / 40, v = 1 - offset(ICON, 1, 0, t);
    d += `${i ? 'L' : 'M'}${(14 + 72 * (i / 40)).toFixed(2)} ${(40.3 - 23.5 * v).toFixed(2)}`;
  }
  return d;
})();

/** The words in the home's line that open the sandbox, set in the serif italic. */
export const TUNE = 'feel good to use';

const phone = () => typeof matchMedia === 'function' && matchMedia('(max-width: 760px)').matches;

export default function Tune({ label = TUNE }: { label?: string } = {}) {
  const btn = useRef<HTMLButtonElement>(null), panel = useRef<HTMLDivElement>(null);
  const [host, setHost] = useState<HTMLElement | null>(null);
  const [ready, setReady] = useState(false), [open, setOpen] = useState(false);
  const [at, setAt] = useState({ x: 0, y: 0, ox: 0, oy: 0 });
  const openRef = useRef(false), readyRef = useRef(false);
  openRef.current = open;
  readyRef.current = ready;

  // Inside the page's main landmark, so it's part of the page; placed against the look's root, which it's measured from.
  useEffect(() => { setHost(btn.current?.closest('main') ?? btn.current?.closest<HTMLElement>('.av') ?? null); }, []);

  /** Over the line, lined up with its start, and opening from the pill. If there isn't room above the line on the
   *  screen, it comes down until it's whole under the bar. Placed in the page's own coordinates, so it scrolls with
   *  the line it came from. */
  const place = useCallback(() => {
    const b = btn.current, line = b?.closest('.av-line'), root = b?.closest<HTMLElement>('.av');
    if (!b || !line || !root) return;
    const rr = root.getBoundingClientRect(), lr = line.getBoundingClientRect(), br = b.getBoundingClientRect();
    const H = panel.current?.offsetHeight || 420, bar = parseFloat(getComputedStyle(root).getPropertyValue('--bar')) || 64;
    const top = Math.max(bar + 12, Math.min(lr.top - 22 - H, innerHeight - H - 12));
    setAt({ x: lr.left - rr.left, y: top - rr.top, ox: br.left + br.width / 2 - lr.left, oy: br.top + br.height / 2 - top });
  }, []);

  const hide = useCallback((back: boolean) => {
    if (!openRef.current) return;
    openRef.current = false;
    setOpen(false);
    tick('close');
    if (back || panel.current?.contains(document.activeElement)) btn.current?.focus({ preventScroll: true });
  }, []);

  /** Fetched and drawn, out of sight, as soon as the pointer comes near, so it opens without a hitch. */
  const warm = () => { void prefetch().then(() => setReady(true)); };
  const show = () => {
    void prefetch().then(() => {
      place();
      tick('open');
      openRef.current = true;
      if (readyRef.current) { setOpen(true); return; }
      // Drawn closed for a frame first, so it has somewhere to open from and a height to place by.
      setReady(true);
      requestAnimationFrame(() => requestAnimationFrame(() => { place(); setOpen(true); }));
    });
  };

  // The command bar asks for it too. If the line is off screen, the page glides to it first and it opens once the
  // page is still, so it opens from the pill where the pill can be seen.
  useEffect(() => {
    let raf = 0;
    const ask = () => {
      const b = btn.current;
      if (!b || openRef.current) return;
      const r = b.getBoundingClientRect();
      if (r.top > 120 && r.bottom < innerHeight - 80) { show(); return; }
      scrollToY(Math.max(0, r.top + scrollY - innerHeight * 0.62));
      let last = -1, same = 0, frames = 0;
      const wait = () => {
        const y = scrollY;
        same = Math.abs(y - last) < 0.5 ? same + 1 : 0;
        last = y;
        if (same >= 3 || ++frames > 120 || reduced()) { raf = 0; show(); return; }
        raf = requestAnimationFrame(wait);
      };
      cancelAnimationFrame(raf);
      raf = requestAnimationFrame(wait);
    };
    addEventListener('av:sandbox', ask);
    return () => { removeEventListener('av:sandbox', ask); cancelAnimationFrame(raf); };
    // show reads only refs and stable setters, so the first one serves.
  }, []);

  // Focus goes in once it's open: to the kind of motion that's showing.
  useEffect(() => {
    if (!open) return;
    const id = requestAnimationFrame(() => panel.current?.querySelector<HTMLElement>('[aria-pressed="true"], button')?.focus({ preventScroll: true }));
    return () => cancelAnimationFrame(id);
  }, [open, ready]);

  // Escape, a click outside, a scroll away, or a new window size. Before paint, so there's never a frame that looks
  // open and doesn't hear the key.
  useLayoutEffect(() => {
    if (!open) return;
    const key = (e: globalThis.KeyboardEvent) => { if (e.key === 'Escape') hide(true); };
    const down = (e: PointerEvent) => {
      const t = e.target as Node;
      if (panel.current?.contains(t) || btn.current?.contains(t)) return;
      hide(false);
    };
    const y0 = window.scrollY;
    const stop = onScroll(y => { if (Math.abs(y - y0) > 140) return () => hide(false); });
    addEventListener('keydown', key);
    addEventListener('pointerdown', down, true);
    addEventListener('resize', place);
    return () => { stop(); removeEventListener('keydown', key); removeEventListener('pointerdown', down, true); removeEventListener('resize', place); };
  }, [open, hide, place]);

  /** Tab stays inside while it's open. */
  const trap = (e: KeyboardEvent<HTMLDivElement>) => {
    if (e.key !== 'Tab' || !panel.current) return;
    const all = [...panel.current.querySelectorAll<HTMLElement>('button, [tabindex="0"]')].filter(el => !el.hasAttribute('disabled') && el.getClientRects().length > 0);
    if (!all.length) return;
    const first = all[0], last = all[all.length - 1];
    if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
    else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
  };

  /* On a phone, the sheet follows a finger pulling its handle down, and goes if it's pulled far or flicked. */
  const pullRef = useRef<{ y: number; dy: number; v: number; t: number } | null>(null);
  const grab = (e: RPointerEvent<HTMLDivElement>) => {
    const el = panel.current;
    if (!el || !phone()) return;
    e.currentTarget.setPointerCapture?.(e.pointerId);
    pullRef.current = { y: e.clientY, dy: 0, v: 0, t: performance.now() };
    el.style.transition = 'none';
  };
  const pull = (e: RPointerEvent<HTMLDivElement>) => {
    const d = pullRef.current, el = panel.current;
    if (!d || !el) return;
    const now = performance.now(), raw = e.clientY - d.y, dy = raw < 0 ? raw * 0.2 : raw;
    d.v = ((dy - d.dy) / Math.max(1, now - d.t)) * 1000;
    d.dy = dy; d.t = now;
    el.style.transform = `translate3d(0, ${dy.toFixed(1)}px, 0)`;
  };
  const let_go = () => {
    const d = pullRef.current, el = panel.current;
    pullRef.current = null;
    if (!d || !el) return;
    el.style.transition = '';
    el.style.transform = '';
    if (d.dy > 110 || d.v > 650) hide(true);
  };

  return <>
    <button type="button" ref={btn} className={open ? 'av-tune on' : 'av-tune'} aria-haspopup="dialog" aria-expanded={open} aria-controls={ready ? 'av-sandbox' : undefined}
      aria-describedby="av-tune-d" onClick={() => (open ? hide(true) : show())} onPointerEnter={warm} onFocus={warm} onTouchStart={warm}
      style={{ ['--tune-e' as string]: ICON_CSS.easing, ['--tune-t' as string]: `${ICON_CSS.ms}ms` }}>
      <em>{label}</em><span className="av-tune-pill" aria-hidden="true">
        <svg viewBox="0 0 100 56" preserveAspectRatio="none" focusable="false"><path className="g" d="M9 40.3H91M9 16.8H91" /><path d={ICON_PATH} /></svg>
        <i className="x"><i className="y" /></i>
      </span>
    </button>
    {host && createPortal(<>
      <span id="av-tune-d" className="av-vh">Opens a sandbox with the springs and curves this site moves on</span>
      {ready && <div className={open ? 'av-tune-scrim on' : 'av-tune-scrim'} aria-hidden="true" onClick={() => hide(true)} />}
      {ready && <div id="av-sandbox" ref={panel} role="dialog" aria-label="Motion sandbox" className={open ? 'av-tune-panel on' : 'av-tune-panel'} inert={!open}
        onKeyDown={trap} style={{ ['--tx' as string]: `${at.x}px`, ['--ty' as string]: `${at.y}px`, ['--ox' as string]: `${at.ox}px`, ['--oy' as string]: `${at.oy}px` }}>
        <div className="av-tune-grab" onPointerDown={grab} onPointerMove={pull} onPointerUp={let_go} onPointerCancel={let_go} aria-hidden="true"><i /></div>
        {Sandbox && <Sandbox open={open} onClose={() => hide(true)} />}
      </div>}
    </>, host)}
  </>;
}
