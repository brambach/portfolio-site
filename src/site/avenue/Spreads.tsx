import { lazy, Suspense, useCallback, useEffect, useRef, useState, type ComponentType, type ReactNode } from 'react';
import { Arrow, Roll } from './Chrome';
import { AVENUE, FEATURED } from './copy';
import { testing } from './feel';
import Pic from './Pic';
import { Bullet } from './sections';
import { nn, workById, type Work } from './work';

/* The four big projects, one spread each: the story on the left and the thing itself on the right, live, to play
   with. Each demo is its own small chunk, fetched as its spread nears the screen; until it's in, its spread shows the
   project's picture in the same frame, so nothing moves when it arrives. The page scrolls the browser's own way the
   whole time. On a phone the words come first and the demo under them.

   The frame is what travels into the project's page and back (navigate.ts), and the name goes with it. Coming back to
   the work from a project lands on that project's spread. */

const DEMOS: Record<string, { Demo: ComponentType; note: string; label: string }> = {
  'ai-teammate': { Demo: lazy(() => import('./demos/Teammate')), note: 'Live demo · made up bakery', label: 'A live demo of the AI teammate asking a bakery owner before it sends an invoice' },
  psyche: { Demo: lazy(() => import('./demos/Psyche')), note: 'Live demo · from the game’s history explorer', label: 'A live demo of one Psyche choice walked back through the minds that caused it' },
  dervo: { Demo: lazy(() => import('./demos/Dervo')), note: 'Live demo · example project', label: 'A live demo of a Dervo thread handing off from Claude Code to Codex' },
  trace: { Demo: lazy(() => import('./demos/Trace')), note: 'Live demo · Trace’s made up sessions', label: 'A live demo of Trace turning a repeated correction into a CLAUDE.md line' },
};

/** Tells the frame the demo is in, once it has drawn. */
function Ready({ on, children }: { on: () => void; children: ReactNode }) {
  useEffect(() => { requestAnimationFrame(on); }, [on]);
  return <>{children}</>;
}

function Spread({ w, i }: { w: Work; i: number }) {
  const plate = useRef<HTMLDivElement>(null);
  const [near, setNear] = useState(false), [ready, setReady] = useState(false), [inView, setIn] = useState(false);
  const { Demo, note, label } = DEMOS[w.id];
  const drawn = useCallback(() => setReady(true), []);

  useEffect(() => {
    const el = plate.current;
    if (!el || testing()) return;
    if (typeof IntersectionObserver !== 'function') { setNear(true); setIn(true); return; }
    // Fetch and start the demo a screen and a half ahead, so it's playing by the time it's seen.
    const ahead = new IntersectionObserver(([e]) => { if (e.isIntersecting) { setNear(true); ahead.disconnect(); } }, { rootMargin: '150% 0px' });
    const at = new IntersectionObserver(([e]) => { if (e.isIntersecting) { setIn(true); at.disconnect(); } }, { threshold: 0.12 });
    ahead.observe(el);
    at.observe(el);
    return () => { ahead.disconnect(); at.disconnect(); };
  }, []);

  return <li className={`av-sp${inView ? ' in' : ''}`} id={`work-${w.id}`}>
    <div className="av-sp-text" data-quiet="0.62">
      <p className="av-sp-head"><Bullet n={i + 1} /><span className="av-mono">{w.kind}</span></p>
      <h3 className="av-sp-name">{w.href ? <a href={w.href}><span data-handover-title={w.id}>{w.name}</span></a> : w.name}</h3>
      <p className="av-sp-line">{w.line}</p>
      <p className="av-sp-meta av-mono"><span>{w.status}</span><span>{w.year}</span></p>
      {w.href && <a href={w.href} className="av-link" aria-label={`${AVENUE.read}: ${w.name}`} data-magnet=""><Roll text={AVENUE.read} /><Arrow dir="e" /></a>}
    </div>
    <figure className="av-sp-fig">
      <div className={`av-sp-plate av-sp-${w.id}${ready ? ' ready' : ''}`} ref={plate} data-handover={w.href ? w.id : undefined} role="group" aria-label={label} data-quiet="0.9" data-rule="0.3" data-glow="">
        {near && <Suspense fallback={null}><Ready on={drawn}><Demo /></Ready></Suspense>}
        <div className="av-sp-poster" aria-hidden={near ? true : undefined}>
          <Pic src={w.img} alt={w.alt} sizes="(max-width: 760px) calc(100vw - 40px), 60vw" loading="lazy" decoding="async" />
        </div>
      </div>
      <figcaption className="av-sp-note av-mono">{note}</figcaption>
    </figure>
  </li>;
}

export default function Spreads() {
  const list = FEATURED.map(id => workById(id)!);

  // Coming back to the work from a project's page lands on its spread, with its frame on screen to fly back into.
  useEffect(() => {
    const land = (e: Event) => {
      const { id, hash } = (e as CustomEvent<{ id: string | null; hash: string }>).detail;
      const el = id && hash === 'work' ? document.getElementById(`work-${id}`) : null;
      const fig = el?.querySelector<HTMLElement>('.av-sp-plate');
      if (!el || !fig) return;
      e.preventDefault();
      const r = fig.getBoundingClientRect(), t = el.getBoundingClientRect(), vh = window.innerHeight;
      // The frame in the middle of the screen, or the spread's top under the bar if the whole spread fits.
      const y = t.bottom - t.top < vh - 90 ? t.top - 80 : r.top + r.height / 2 - vh / 2;
      window.scrollTo(0, window.scrollY + y);
    };
    addEventListener('site:land', land);
    return () => removeEventListener('site:land', land);
  }, []);

  return <section id="work" className="av-work av-spreads" data-tone="dark" aria-labelledby="av-work">
    <div className="av-wrap">
      <div className="av-sec" data-rule=""><h2 data-quiet="0.7" id="av-work" className="av-label">{AVENUE.work}</h2><span className="av-label">{nn(list.length - 1)}</span></div>
      <ol className="av-sps">{list.map((w, i) => <Spread key={w.id} w={w} i={i} />)}</ol>
    </div>
  </section>;
}
