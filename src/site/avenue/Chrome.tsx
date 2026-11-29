import { useEffect } from 'react';
import { A } from '../cobalt/parts';
import { LOGOS } from './logos';
import { AVENUE, EMAIL, NAME, SOCIAL } from './copy';
import { resync, smooth } from './feel';

/* What every avenue page shares: the paper in the browser bar, the weighted scroll, the bar along the top, the logos
   and the arrows. */

export const PAPER = '#f4f3ef';
export const INK = '#0d0d0d';

/** Sets the page up as an avenue page while it's mounted: paper, title, scroll. */
export function useAvenuePage(title?: string) {
  useEffect(() => {
    const meta = document.querySelector<HTMLMetaElement>('meta[name="theme-color"]'), before = meta?.content, was = document.title;
    const root = document.documentElement, paper = root.style.background;
    if (meta) meta.content = PAPER;
    root.style.background = PAPER;
    if (title) document.title = title;
    root.classList.add('av-root');
    smooth();
    resync();
    return () => {
      if (meta && before) meta.content = before;
      if (title) document.title = was;
      root.classList.remove('av-root');
      root.style.background = paper;
    };
  }, [title]);
}

/** Paints the browser bar and the page behind the page to match the section on screen. */
export function paintTone(tone: 'light' | 'dark') {
  const c = tone === 'dark' ? INK : PAPER;
  const meta = document.querySelector<HTMLMetaElement>('meta[name="theme-color"]');
  if (meta) meta.content = c;
  document.documentElement.style.background = c;
}

export const Mail = () => <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><rect x="2.5" y="5" width="19" height="14" rx="2.5" fill="none" stroke="currentColor" strokeWidth="1.8" /><path d="M3.5 7l8.5 6 8.5-6" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round" /></svg>;

export const Arrow = ({ dir = 'ne' }: { dir?: 'ne' | 'e' | 'w' | 's' | 'n' }) => <svg className={`ar ar-${dir}`} viewBox="0 0 24 24" aria-hidden="true" focusable="false">
  {dir === 'ne' ? <path d="M7 17L17 7M9 7h8v8" /> : dir === 'e' ? <path d="M4 12h15M13 6l6 6-6 6" /> : dir === 'w' ? <path d="M20 12H5M11 6l-6 6 6 6" /> : dir === 'n' ? <path d="M12 20V5M6 11l6-6 6 6" /> : <path d="M12 4v15M6 13l6 6 6-6" />}
</svg>;

export function Logos({ className = 'av-logos' }: { className?: string }) {
  return <nav className={className} aria-label="elsewhere">
    {SOCIAL.map(s => <A key={s.label} href={s.href} className="av-logo" title={s.label}>
      <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d={LOGOS[s.label]} fill="currentColor" /></svg><span className="av-vh">{s.label}</span>
    </A>)}
    <a className="av-logo" href={`mailto:${EMAIL}`} title="Email"><Mail /><span className="av-vh">Email</span></a>
  </nav>;
}

/** The bar along the top. On the home the name docks into it as the page scrolls (Home.tsx) and the links jump within
 *  the page; on a project page the name is already there and the link leads back to the work. */
export function TopBar({ home }: { home?: boolean }) {
  return <header className="av-bar">
    <a className="av-mark" href={home ? '#top' : '/'} aria-label={home ? `${NAME}, back to the top` : `${NAME}, home`}>
      <span className="av-mark-name" aria-hidden="true">{NAME}<i className="bl" /></span>
    </a>
    <nav className="av-nav" aria-label="site">
      {home
        ? AVENUE.nav.map(n => <a key={n.href} href={n.href}><span>{n.label}</span></a>)
        : <a href="/#work" className="av-back"><Arrow dir="w" /><span>{AVENUE.back}</span></a>}
    </nav>
  </header>;
}
