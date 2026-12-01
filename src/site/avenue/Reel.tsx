import { useEffect, useRef } from 'react';
import { Arrow, Roll } from './Chrome';
import { AVENUE, FEATURED } from './copy';
import { clamp, onScroll, scrollToY, soft } from './feel';
import Pic from './Pic';
import { nn, workById } from './work';

/* The four big projects as a reel. The section holds still on the screen while the page scrolls through it, and shows
   one project at a time: its name in big letters on the left, its picture on the right. Scrolling on, the next picture
   comes up over the last from the bottom edge, the way a print is pulled up through a slot, while the one under it
   sinks back into the dark; the names roll over like a counter and the words under them trade places. All of it is set
   from the scroll, so it moves exactly as far and as fast as the hand does, and each project has a stretch of scroll
   where nothing moves at all, so it can be read.

   It's the moving face of the list in sections.tsx (Featured), which stands in for it under reduced motion and in
   tests. Screen readers get the same list: a heading, the line and a link for each project; the big rolling names and
   the counter are drawing. */

/** How much of each step is spent at rest, on each side of the change. */
const REST = 0.24;
/** The last project gets half a step more before the page moves on. */
const TAIL = 0.5;

export default function Reel() {
  const list = FEATURED.map(id => workById(id)!);
  const n = list.length;
  const track = useRef<HTMLDivElement>(null), names = useRef<HTMLAnchorElement>(null);

  useEffect(() => {
    const t = track.current, nm = names.current;
    if (!t || !nm) return;
    const stage = t.querySelector<HTMLElement>('.av-reel-stage')!;
    const roll = nm.firstElementChild as HTMLElement;
    const words = [...roll.children] as HTMLElement[];
    const count = t.querySelector<HTMLElement>('.av-reel-count-in')!;
    const frames = [...t.querySelectorAll<HTMLElement>('.av-reel-frame')];
    const imgs = frames.map(f => f.querySelector<HTMLElement>('img')!);
    const shades = frames.map(f => f.querySelector<HTMLElement>('.av-reel-shade')!);
    const infos = [...t.querySelectorAll<HTMLElement>('.av-reel-info > li')];
    const was: Record<string, string> = {};
    const put = (el: HTMLElement, key: string, prop: 'transform' | 'opacity' | 'visibility', v: string) => {
      if (was[key] !== v) { was[key] = v; el.style[prop] = v; }
    };
    let active = -1;

    const stop = onScroll(() => {
      const r = t.getBoundingClientRect(), h = stage.offsetHeight;
      const step = Math.max(1, (r.height - h) / (n - 1 + TAIL));
      const raw = clamp(-r.top / step, 0, n - 1);
      // Rest at each project, then hand over to the next on a curve that starts and ends at rest.
      const i = Math.min(n - 2, Math.floor(raw)), f = raw - i;
      const K = raw >= n - 1 ? n - 1 : i + soft((f - REST) / (1 - 2 * REST));
      const now = Math.round(K);
      return () => {
        put(roll, 'roll', 'transform', `translate3d(0, ${(-K * 100 / n).toFixed(3)}%, 0)`);
        put(count, 'count', 'transform', `translate3d(0, ${(-K * 100 / n).toFixed(3)}%, 0)`);
        words.forEach((w, j) => put(w, `w${j}`, 'opacity', (1 - clamp(Math.abs(K - j)) * 0.9).toFixed(3)));
        frames.forEach((fr, j) => {
          // How far this picture has come up (the first is always up), and how far the next has come up over it.
          const up = j === 0 ? 1 : clamp(K - (j - 1)), over = j === n - 1 ? 0 : clamp(K - j);
          put(fr, `f${j}`, 'transform', up >= 1 ? 'none' : `translate3d(0, ${((1 - up) * 100).toFixed(3)}%, 0)`);
          // The picture rides up a little slower than its frame, and settles from a touch bigger; the one under sinks.
          const s = (1 + (1 - up) * 0.12) * (1 - over * 0.07);
          put(imgs[j], `i${j}`, 'transform', up >= 1 && over <= 0 ? 'none' : `translate3d(0, ${(-(1 - up) * 78).toFixed(3)}%, 0) scale(${s.toFixed(4)})`);
          put(shades[j], `s${j}`, 'opacity', (over * 0.62).toFixed(3));
        });
        infos.forEach((li, j) => {
          const d = K - j, o = 1 - clamp(Math.abs(d) * 2.4);
          put(li, `o${j}`, 'opacity', o.toFixed(3));
          put(li, `t${j}`, 'transform', `translate3d(0, ${(-d * 26).toFixed(2)}px, 0)`);
          put(li, `v${j}`, 'visibility', o > 0.01 ? 'visible' : 'hidden');
        });
        if (now !== active) {
          active = now;
          infos.forEach((li, j) => li.classList.toggle('on', j === now));
          // The name in front is the one that carries itself over to the project's page (navigate.ts).
          words.forEach((w, j) => {
            if (j === now && list[j].href) w.setAttribute('data-handover-title', list[j].id);
            else w.removeAttribute('data-handover-title');
          });
          const w = list[now];
          if (w.href) nm.href = w.href; else nm.removeAttribute('href');
        }
      };
    });

    // A keyboard landing on a project's link brings the reel round to that project.
    const focus = (e: FocusEvent) => {
      const li = (e.target as Element).closest?.('.av-reel-info > li');
      const j = li ? infos.indexOf(li as HTMLElement) : -1;
      if (j < 0 || j === active) return;
      const r = t.getBoundingClientRect(), step = (r.height - stage.offsetHeight) / (n - 1 + TAIL);
      scrollToY(window.scrollY + r.top + j * step, true);
    };
    t.addEventListener('focusin', focus);
    // Coming back to the work from a project's page lands on that project, so its picture can fly back into place.
    const land = (e: Event) => {
      const { id, hash } = (e as CustomEvent<{ id: string | null; hash: string }>).detail;
      const j = list.findIndex(w => w.id === id);
      if (hash !== 'work' || j < 0) return;
      e.preventDefault();
      const r = t.getBoundingClientRect(), step = (r.height - stage.offsetHeight) / (n - 1 + TAIL);
      window.scrollTo(0, window.scrollY + r.top + j * step);
    };
    addEventListener('site:land', land);
    return () => { stop(); t.removeEventListener('focusin', focus); removeEventListener('site:land', land); };
  }, [n]);

  return <section id="work" className="av-work av-reel" data-tone="dark" aria-labelledby="av-work">
    <div className="av-reel-track" ref={track} style={{ ['--n' as string]: n }}>
      <div className="av-reel-stage">
        <div className="av-wrap av-reel-in">
          <div className="av-sec">
            <h2 id="av-work" className="av-label">{AVENUE.work}</h2>
            <span className="av-label av-reel-count" aria-hidden="true"><span className="av-reel-count-win"><span className="av-reel-count-in">{list.map((_, j) => <span key={j}>{nn(j)}</span>)}</span></span><span>/</span><span>{nn(n - 1)}</span></span>
          </div>
          <a className="av-reel-names" ref={names} href={list[0].href} tabIndex={-1} aria-hidden="true">
            <span className="av-reel-roll">{list.map((w, j) => <span key={w.id} data-handover-title={j === 0 ? w.id : undefined}>{w.name}</span>)}</span>
          </a>
          <div className="av-reel-pics">
            {list.map(w => {
              const pic = <><Pic src={w.img} alt={w.alt} sizes="(max-width: 760px) calc(100vw - 40px), 60vw" loading="lazy" decoding="async" data-handover={w.href ? w.id : undefined} /><i className="av-reel-shade" /></>;
              return w.href
                ? <a key={w.id} className="av-reel-frame" href={w.href} tabIndex={-1} data-cursor="">{pic}</a>
                : <div key={w.id} className="av-reel-frame">{pic}</div>;
            })}
          </div>
          <ol className="av-reel-info">
            {list.map((w, j) => <li key={w.id} className={j === 0 ? 'on' : undefined}>
              <h3 className="av-vh">{w.name}</h3>
              <p className="av-reel-line">{w.line}</p>
              <p className="av-reel-meta av-mono"><span>{w.kind}</span><span>{w.status}</span><span>{w.year}</span></p>
              {w.href && <a href={w.href} className="av-link" aria-label={`${AVENUE.read}: ${w.name}`} data-magnet=""><Roll text={AVENUE.read} /><Arrow dir="e" /></a>}
            </li>)}
          </ol>
        </div>
      </div>
    </div>
  </section>;
}
