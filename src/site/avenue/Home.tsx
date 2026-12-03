import { useEffect, useRef, useState } from 'react';
import { markSeen, seenBefore } from '../navigate';
import { Logos, TopBar, useAvenuePage } from './Chrome';
import { AVENUE, HERO, NAME, NOW } from './copy';
import Cover from './Cover';
import { clamp, nudge, onScroll, reduced, testing } from './feel';
import { mountGrid, type Grid } from './grid';
import { About, Board, Contact, More } from './sections';
import Spreads from './Spreads';
import { useScrollTone } from './tone';
import Tune, { TUNE } from './Tune';
import './fonts';
import './avenue.css';

/* The home page in the avenue look. Paper white and ink black, an editorial grotesk with a serif italic for a turn of
   phrase, and a page built on a strict grid that a street grid is drawn into (grid.ts).

   The name opens the page in letters as wide as the page. As the page scrolls, it shrinks on its own baseline until it
   lands in the bar along the top, and stays there. The page turns from paper to ink when the work comes up and back
   again for the list and the about (each section says which with data-tone, and tone.ts turns the page with the
   scroll), and every section moves once as it arrives (sections.tsx). */

/** The line, with "feel good to use" set in the serif italic. It opens the motion sandbox (Tune.tsx). */
function Line({ text }: { text: string }) {
  const at = text.indexOf(TUNE);
  if (at < 0) return <>{text}</>;
  return <>{text.slice(0, at)}<Tune />{text.slice(at + TUNE.length)}</>;
}

/** A word letter by letter. Each letter knows its place from the middle of the whole name (`at` is where the word
 *  starts in it, `mid` the name's middle) and from the middle of its own line, for the way it comes into focus. The
 *  last word carries the mark on its baseline that the docking measures from, on its own line, so on a phone the
 *  mark doesn't start a third line of its own. */
function Word({ text, at, mid, last }: { text: string; at: number; mid: number; last?: boolean }) {
  const own = (text.length - 1) / 2;
  return <span className="ln"><span className="wd">{[...text].map((ch, i) => {
    const o = at + i - mid, ol = i - own;
    return <span key={i} className="ch" style={{ ['--o' as string]: o, ['--a' as string]: Math.abs(o), ['--ol' as string]: ol, ['--al' as string]: Math.abs(ol) }}>{ch}</span>;
  })}</span>{last && <i className="bl" />}</span>;
}

/** The two words of the name and the middle of the whole, counting the space between them. */
const FIRST = AVENUE.first, LAST = AVENUE.last, MID = (FIRST.length + 1 + LAST.length - 1) / 2;

export default function Home() {
  const root = useRef<HTMLDivElement>(null), hero = useRef<HTMLElement>(null), name = useRef<HTMLHeadingElement>(null), grid = useRef<HTMLDivElement>(null);
  const drawing = useRef<Grid | null>(null);
  const [again] = useState(() => seenBefore('home'));
  // The entrance holds until the name's face is in (or a moment has passed), so it plays once, in the real letters.
  const [wait, setWait] = useState(() => !again && !testing());
  useEffect(() => markSeen('home'), []);
  useEffect(() => {
    if (!wait) return;
    let done = false;
    const go = () => { if (!done) { done = true; requestAnimationFrame(() => setWait(false)); } };
    const t = setTimeout(go, 650);
    void document.fonts?.load?.('600 100px "Schibsted Grotesk Variable"').then(go, go);
    if (!document.fonts?.load) go();
    return () => { done = true; clearTimeout(t); };
  }, [wait]);
  useAvenuePage();

  // The name's size: as wide as the column, on one line on a computer and two on a phone.
  useEffect(() => {
    const h = name.current;
    if (!h || testing() || typeof ResizeObserver !== 'function') return;
    const fit = () => {
      const lines = [...h.querySelectorAll<HTMLElement>('.wd')];
      const two = innerWidth <= 760;
      h.classList.toggle('two', two);
      h.style.setProperty('--fs', '100px');
      // Measured untransformed: a fit while the name is shrinking into the bar (a face arriving mid scroll, say) would
      // otherwise read it small and set it too big.
      const tf = h.style.transform;
      h.style.transform = '';
      const room = h.clientWidth, inner = h.firstElementChild as HTMLElement;
      const w = two ? Math.max(...lines.map(l => l.getBoundingClientRect().width)) : inner.getBoundingClientRect().width;
      h.style.transform = tf;
      h.style.setProperty('--fs', `${Math.floor((100 * room / Math.max(1, w)) * 100) / 100}px`);
      drawing.current?.relayout();
      nudge();
    };
    fit();
    const ro = new ResizeObserver(fit);
    ro.observe(h);
    // Fit again once the real face is in: a fallback face is wider, and would leave the name short of the edge.
    const fonts = document.fonts;
    void fonts?.load?.('600 100px "Schibsted Grotesk Variable"').then(fit, () => {});
    void fonts?.ready.then(fit);
    fonts?.addEventListener?.('loadingdone', fit);
    return () => { ro.disconnect(); fonts?.removeEventListener?.('loadingdone', fit); };
  }, []);

  // The street grid behind it.
  useEffect(() => {
    const g = grid.current;
    if (!g || testing() || typeof ResizeObserver !== 'function') return;
    // The diagonal goes through the gap between the two words, or past the end of the first on a phone.
    const drawn = mountGrid(g, () => {
      const h = name.current, sp = h?.querySelector<HTMLElement>('.sp'), first = h?.querySelector<HTMLElement>('.wd');
      if (!h || !sp || !first) return null;
      const box = g.getBoundingClientRect(), two = h.classList.contains('two');
      const r = two ? first.getBoundingClientRect() : sp.getBoundingClientRect(), f = first.getBoundingClientRect();
      return { x: (two ? r.right + 14 : r.left + r.width / 2) - box.left, y: f.top + f.height * 0.5 - box.top };
    });
    drawing.current = drawn;
    return () => { drawn.destroy(); drawing.current = null; };
  }, []);

  // The name docking into the bar. It shrinks on its own baseline, which keeps scrolling at the page's pace, so the
  // two meet where the bar's name sits; then the bar's name takes over. On a phone the name keeps its size and the bar's
  // name fades in once it has gone under.
  useEffect(() => {
    const h = name.current, r = root.current, hr = hero.current;
    const mark = r?.querySelector<HTMLElement>('.av-mark-name'), base = mark?.querySelector<HTMLElement>('.bl'), mine = h?.querySelector<HTMLElement>('.bl');
    if (!h || !r || !hr || !mark || !base || !mine || testing()) { r?.classList.add('docked'); r?.querySelector<HTMLElement>('.av-bar')?.style.setProperty('--dock', '1'); return; }
    const still = reduced();
    let geo = { T: 0, B: 0, L: 0, s1: 1, Bm: 0, Lm: 0, wide: true, H: 0 };
    // What was last written, so a frame that changes nothing touches nothing.
    const was: Record<string, string> = {};
    const put = (key: string, v: string, set: (v: string) => void) => { if (was[key] !== v) { was[key] = v; set(v); } };
    const measure = () => {
      h.style.transform = '';
      was.tf = '';
      const y = scrollY, hb = h.getBoundingClientRect(), mb = mark.getBoundingClientRect();
      const F0 = parseFloat(getComputedStyle(h).fontSize), Fm = parseFloat(getComputedStyle(mark).fontSize);
      geo = {
        T: hb.top + y, B: mine.getBoundingClientRect().top + y, L: hb.left, s1: Fm / Math.max(1, F0),
        Bm: base.getBoundingClientRect().top, Lm: mb.left, wide: innerWidth > 760, H: hr.offsetHeight,
      };
    };
    measure();
    const ro = new ResizeObserver(() => { measure(); nudge(); });
    ro.observe(h);
    void document.fonts?.ready.then(() => { measure(); nudge(); });
    // The variables live on the elements that read them, not the page, so a change restyles a handful of elements
    // instead of every one on the page.
    const bar = r.querySelector<HTMLElement>('.av-bar'), gm = grid.current;
    const cover = r.querySelector<HTMLElement>('.av-cover'), foot = r.querySelector<HTMLElement>('.av-hero-foot');
    const list = cover?.querySelector<HTMLElement>('ol');
    const stop = onScroll(y => {
      const { T, B, L, s1, Bm, Lm, wide, H } = geo;
      const D = Math.max(1, B - Bm), p = clamp(y / D);
      let dock: number, tf = '', origin = '', fade = '';
      if (!wide || still) {
        // The bar's name comes up with the scroll while the big one's last line slides under the bar.
        dock = still ? (y > B - Bm + 4 ? 1 : 0) : clamp((y - (B - Bm) + 30) / 80);
      } else {
        // The two names meet exactly, so they swap in the same frame: no fade, nothing to see.
        const s = 1 + (s1 - 1) * p, on = p >= 1;
        dock = on ? 1 : 0;
        origin = `0 ${(B - T).toFixed(2)}px`;
        tf = on ? '' : `translate3d(${((Lm - L) * p).toFixed(2)}px, 0, 0) scale(${s.toFixed(5)})`;
        fade = on ? '0' : '';
      }
      // The words under the name settle back as the hero leaves.
      const hero = clamp(y / Math.max(1, H));
      // The list up front can reach the bar before the name docks; the bar's glass comes in under it then too.
      const under = !!list && list.getBoundingClientRect().top < (bar?.offsetHeight ?? 64) + 2 && hero < 0.45;
      return () => {
        put('origin', origin, v => { h.style.transformOrigin = v; });
        put('tf', tf, v => { h.style.transform = v; });
        put('fade', fade, v => { h.style.opacity = v; });
        put('dock', dock.toFixed(3), v => bar?.style.setProperty('--dock', v));
        r.classList.toggle('docked', dock > 0.5);
        r.classList.toggle('scrolled', y > 8);
        r.classList.toggle('under', under);
        // On a phone the bar's glass comes in over the first few lines of scroll, as the name starts under it.
        put('sc', clamp(y / 64).toFixed(3), v => bar?.style.setProperty('--sc', v));
        put('hero', hero.toFixed(4), () => {
          if (gm) gm.style.transform = still ? '' : `translate3d(0, ${(hero * 18).toFixed(3)}vh, 0)`;
          if (foot) foot.style.opacity = String(Math.max(0, 1 - hero * 1.4));
          if (cover) cover.style.opacity = String(Math.max(0, 1 - hero * 2.2));
        });
      };
    });
    return () => { stop(); ro.disconnect(); };
  }, []);

  // Paper or ink: the page turns as the sections pass, at the pace of the scroll (tone.ts). The work turns it to ink
  // while the name lands in the bar.
  useScrollTone(root);

  // Arriving at /#work, /#about or /#contact lands there.
  useEffect(() => {
    const hash = window.location.hash.slice(1);
    if (hash && ['work', 'about', 'contact'].includes(hash)) document.getElementById(hash)?.scrollIntoView();
  }, []);

  return <div className={`av av-home${again ? ' again' : ''}${wait ? ' wait' : ''}`} ref={root} data-tone="light">
    <TopBar home />
    <main id="main">
    <section className="av-hero" ref={hero} id="top" data-tone="light" aria-labelledby="av-name">
      <div className="av-grid" role="img" aria-label={AVENUE.art}><div className="av-grid-move" ref={grid} /></div>
      <Cover />
      <div className="av-wrap av-hero-in">
        <p className="av-hero-meta av-mono"><span>{AVENUE.role}</span><span className="open">{AVENUE.open}</span></p>
        <h1 className="av-name" id="av-name" ref={name} aria-label={NAME}>
          <span aria-hidden="true"><Word text={FIRST} at={0} mid={MID} /><span className="sp"> </span><Word text={LAST} at={FIRST.length + 1} mid={MID} last /></span>
        </h1>
        <div className="av-hero-foot">
          <p className="av-line"><Line text={HERO.line} /></p>
          <div className="av-hero-side">
            <p className="av-lead">{NOW.lead}</p>
            <Logos />
          </div>
        </div>
      </div>
    </section>

      <Spreads />
      <Board />
      <More />
      <About />
    </main>
    <Contact />
  </div>;
}
