import { useEffect, useRef, useState } from 'react';
import { A } from '../cobalt/parts';
import Command from './Command';
import { LOGOS } from './logos';
import { AVENUE, EMAIL, NAME, SOCIAL } from './copy';
import { clamp, finePointer, glideLinks, onScroll, reduced, testing } from './feel';
import { writeSprings } from './spring';
import { onSound, setSound, soundOn } from './tick';
import { TONES } from './tone';
import { LOOK } from '../look';
import MiniButterfly from '../world/MiniButterfly';

/* What every avenue page shares: the paper in the browser bar, the weighted scroll, the bar along the top, the logos
   and the arrows. */

/** Sets the page up as an avenue page while it's mounted: paper, title, scroll. */
export function useAvenuePage(title?: string) {
  useEffect(() => {
    const meta = document.querySelector<HTMLMetaElement>('meta[name="theme-color"]'), before = meta?.content, was = document.title;
    const root = document.documentElement, paper = root.style.background;
    if (meta) meta.content = TONES.light.bg;
    root.style.background = TONES.light.bg;
    if (title) document.title = title;
    root.classList.add('av-root');
    writeSprings(root);
    glideLinks();
    return () => {
      if (meta && before) meta.content = before;
      if (title) document.title = was;
      root.classList.remove('av-root');
      root.style.background = paper;
    };
  }, [title]);
}

export const Mail = () => <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><rect x="2.5" y="5" width="19" height="14" rx="2.5" fill="none" stroke="currentColor" strokeWidth="1.8" /><path d="M3.5 7l8.5 6 8.5-6" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round" /></svg>;

export const Arrow = ({ dir = 'ne' }: { dir?: 'ne' | 'e' | 'w' | 's' | 'n' }) => <svg className={`ar ar-${dir}`} viewBox="0 0 24 24" aria-hidden="true" focusable="false">
  {dir === 'ne' ? <path d="M7 17L17 7M9 7h8v8" /> : dir === 'e' ? <path d="M4 12h15M13 6l6 6-6 6" /> : dir === 'w' ? <path d="M20 12H5M11 6l-6 6 6 6" /> : dir === 'n' ? <path d="M12 20V5M6 11l6-6 6 6" /> : <path d="M12 4v15M6 13l6 6 6-6" />}
</svg>;

export function Logos({ className = 'av-logos', label = 'Elsewhere', quiet }: { className?: string; label?: string; quiet?: string }) {
  return <nav className={className} aria-label={label} data-quiet={quiet}>
    {SOCIAL.map(s => <A key={s.label} href={s.href} className="av-logo" title={s.label} data-magnet="">
      <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d={LOGOS[s.label]} fill="currentColor" /></svg><span className="av-vh">{s.label}</span>
    </A>)}
    <a className="av-logo" href={`mailto:${EMAIL}`} title="Email" data-magnet=""><Mail /><span className="av-vh">Email</span></a>
  </nav>;
}

/** A label whose letters roll up and over on hover, one just after another, and back the same way. Each letter carries
 *  its own copy just under it as a shadow. A screen reader gets the words whole, not the letters. */
export function Roll({ text }: { text: string }) {
  let k = 0;
  return <span className="roll"><span className="av-vh">{text}</span><span aria-hidden="true">{text.split(' ').map((word, w) => <span key={w}>
    {w > 0 && ' '}
    <span className="roll-w">{[...word].map((ch, i) => <span key={i} style={{ ['--r' as string]: k++ }}>{ch}</span>)}</span>
  </span>)}</span></span>;
}

/** On a computer, a disc that takes the pointer's place over the pictures that open something, with an arrow in it,
 *  and round buttons that lean a little toward the pointer as it comes near (data-magnet). */
function Pointer() {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = ref.current;
    if (!el || testing() || reduced() || !finePointer()) return;
    const root = document.documentElement;
    root.classList.add('av-disc');
    let x = -200, y = -200, cx = -200, cy = -200, raf = 0, on = false, magnet: HTMLElement | null = null;
    const tick = () => {
      raf = 0;
      cx += (x - cx) * 0.2; cy += (y - cy) * 0.2;
      el.style.transform = `translate3d(${cx.toFixed(1)}px, ${cy.toFixed(1)}px, 0)`;
      if (Math.abs(x - cx) + Math.abs(y - cy) > 0.2) raf = requestAnimationFrame(tick);
    };
    const look = (target: Element | null) => {
      const hit = !!target?.closest?.('[data-cursor]');
      if (hit !== on) {
        if (hit && !on) { cx = x; cy = y; }
        on = hit;
        el.classList.toggle('on', on);
      }
      const m = target?.closest?.<HTMLElement>('[data-magnet]') ?? null;
      if (magnet && magnet !== m) magnet.style.translate = '';
      magnet = m;
      if (m) {
        const r = m.getBoundingClientRect(), pull = Math.min(10, r.width * 0.12);
        const dx = clamp((x - (r.left + r.width / 2)) / (r.width / 2), -1, 1), dy = clamp((y - (r.top + r.height / 2)) / (r.height / 2), -1, 1);
        m.style.translate = `${(dx * pull).toFixed(2)}px ${(dy * pull).toFixed(2)}px`;
      }
    };
    const move = (e: PointerEvent) => {
      x = e.clientX; y = e.clientY;
      look(e.target as Element);
      if (!raf) raf = requestAnimationFrame(tick);
    };
    // The page can slide a picture under a pointer that hasn't moved.
    const scrolled = () => look(document.elementFromPoint(x, y));
    const gone = () => { on = false; el.classList.remove('on'); if (magnet) magnet.style.translate = ''; magnet = null; };
    addEventListener('pointermove', move, { passive: true });
    addEventListener('scroll', scrolled, { passive: true });
    document.documentElement.addEventListener('pointerleave', gone);
    return () => {
      root.classList.remove('av-disc');
      removeEventListener('pointermove', move);
      removeEventListener('scroll', scrolled);
      document.documentElement.removeEventListener('pointerleave', gone);
      cancelAnimationFrame(raf);
    };
  }, []);
  return <div className="av-pointer" ref={ref} aria-hidden="true"><span><Arrow dir="ne" /></span></div>;
}

/** How far down a project's page the reader is, as a hairline along the bottom of the bar. */
function Progress() {
  const ref = useRef<HTMLElement>(null);
  useEffect(() => {
    const el = ref.current;
    if (!el || testing()) return;
    let last = '';
    return onScroll((y, vh) => {
      const t = `scaleX(${clamp(y / Math.max(1, document.documentElement.scrollHeight - vh)).toFixed(4)})`;
      if (t === last) return;
      last = t;
      return () => { el.style.transform = t; };
    });
  }, []);
  return <i className="av-progress" ref={ref} aria-hidden="true" />;
}

/** The switch for the small sounds (tick.ts): a few hairlines that lie flat while it's off and stand up into a little
 *  level when it's on. Off until a visitor turns it on. */
export function SoundSwitch() {
  const [on, setOn] = useState(soundOn);
  useEffect(() => onSound(setOn), []);
  return <button type="button" className={on ? 'av-sound on' : 'av-sound'} aria-pressed={on} aria-label="Sound" title={on ? 'Sound on' : 'Sound off'} onClick={() => setSound(!on)} data-magnet="">
    <svg viewBox="0 0 20 20" aria-hidden="true" focusable="false">{[0, 1, 2, 3].map(i => <rect key={i} className={`b b${i}`} x={3.5 + i * 3.6} y="9" width="1.6" height="2" rx=".8" />)}</svg>
  </button>;
}

/** The bar along the top. On the home the name docks into it as the page scrolls (Home.tsx) and the links jump within
 *  the page; on a project page the name is already there, the link leads back to the work, and a hairline along its
 *  foot fills as the page is read. */
export function TopBar({ home, commands = true }: { home?: boolean; commands?: boolean }) {
  return <><header className="av-bar">
    <a className="av-skip" href="#main">Skip to content</a>
    <a className="av-mark" href={home ? '#top' : '/'} aria-label={home ? `${NAME}, back to the top` : `${NAME}, home`}>
      <span className="av-mark-name" aria-hidden="true">{NAME}<i className="bl" /></span>
    </a>
    <nav className="av-nav" aria-label="site">
      {home
        ? AVENUE.nav.map(n => <a key={n.href} href={n.href}><Roll text={n.label} /></a>)
        : <a href="/#work" className="av-back"><Arrow dir="w" /><Roll text={AVENUE.back} />{LOOK === 'world' && <MiniButterfly className="av-back-bf" />}</a>}
      {commands && <Command home={home} />}
      <SoundSwitch />
    </nav>
    {!home && <Progress />}
  </header><Pointer /></>;
}
