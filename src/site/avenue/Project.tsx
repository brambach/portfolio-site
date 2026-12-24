import { lazy, Suspense, useEffect, useRef, useState, type ReactNode } from 'react';
import { A } from '../cobalt/parts';
import { DERVO } from '../cobalt/copy';
import { LOOK } from '../look';
import { markSeen, seenBefore } from '../navigate';
import DotDigits from '../world/DotDigits';
import DotPic from '../world/DotPic';
import Lamp from '../world/Lamp';
import { keptTint, wear } from '../world/tint';
import type { Pic } from '../stories';
import { Arrow, Roll, TopBar, useAvenuePage } from './Chrome';
import { chapter, nextOf, type ChapterData } from './chapters';
import { AVENUE } from './copy';
import { clamp, onScroll, reduced, testing } from './feel';
import Picture from './Pic';
import Odo from './Odo';
import { LOGOS } from './logos';
import { Bullet, Contact, Scrub, useArrive } from './sections';
import { useScrollTone } from './tone';
import { nn, WORK } from './work';
import './fonts';
import './avenue.css';
import './project.css';
import '../world/world.css';
import { Footer as TahoeFooter, Header as TahoeHeader } from '../tahoe/Shared';
import '../tahoe/story.css';
import Pilot from '../tahoe/Pilot';
import { usePageMotion } from '../tahoe/motion';
import { plate, prints, type Print } from '../tahoe/press/press';

/** In the living world (LOOK 'world') the page is set in the lake's night, lit in the light the visit last saw there,
 *  and the cover comes up out of dots. */
const WORLD = LOOK === 'world';
const TAHOE = LOOK === 'tahoe';
const Fig = WORLD ? DotDigits : Odo;

/* A project's page in the avenue look. It opens like the title page of a feature: the project's number and what it is,
   the name rising out of a mask letter by letter, the line in the serif italic, and the cover picture the home handed
   over (navigate.ts), which settles as the page scrolls. Then the project in its own words, what it does, the call
   that mattered, its pictures and where it stands. The two case studies keep the long body Bryce wrote, set in this
   look's faces. The end of every page is the next project. */

const TeammateBody = lazy(() => import('../block/TeammatePage'));
const PsycheBody = lazy(() => import('../block/PsychePage'));
const DervoDemo = lazy(() => import('./DervoBody'));

/** The name letter by letter, each word held together so a narrow screen breaks between words, never inside one. Each
 *  letter knows its place from the middle of the name, for the way it comes into focus (project.css). */
function Letters({ text }: { text: string }) {
  const mid = (text.length - 1) / 2;
  let at = 0;
  return <>{text.split(' ').map((word, w) => {
    const from = at;
    at += word.length + 1;
    return <span key={w}>
      {w > 0 && ' '}
      <span className="w">{[...word].map((ch, i) => {
        const o = from + i - mid;
        return <span key={i} className="ch" style={{ ['--o' as string]: o, ['--a' as string]: Math.abs(o) }}>{ch}</span>;
      })}</span>
    </span>;
  })}</>;
}

/** The cover: opens out of the page whole, then leans in a touch as the page scrolls off it. The lean is held at the
 *  picture's top edge, so the top never comes away from the frame, and it starts at rest, so the first screen shows
 *  the whole picture with nothing cropped off its sides. */
function Cover({ c }: { c: ChapterData }) {
  const box = useRef<HTMLDivElement>(null), img = useRef<HTMLImageElement>(null);
  useEffect(() => {
    const el = box.current, im = img.current;
    if (TAHOE || !el || !im || reduced() || testing()) return;
    let last = '';
    return onScroll(y => {
      const r = el.getBoundingClientRect();
      // From where the page opens to where the cover has gone off the top.
      const p = clamp(y / Math.max(1, r.bottom + y));
      const t = `scale(${(1 + p * 0.07).toFixed(4)})`;
      if (t === last) return;
      last = t;
      return () => { im.style.transform = t; };
    });
  }, []);
  // A cover that flew in from the home (navigate.ts) is already the picture; one opened straight comes up out of dots.
  const [flew] = useState(() => typeof document !== 'undefined' && document.documentElement.dataset.nav === 'handover');
  return <div className="pg-cover av-wrap" ref={box}>
    <div className="pg-cover-in" data-handover={c.id === 'jared' ? 'ai-teammate' : c.id}>
      {WORLD && !flew
        ? <DotPic imgRef={img} src={c.cover.src} alt={c.cover.alt} sizes="(max-width: 1680px) 100vw, 1680px" mode="cover" pitch={8} loading="eager" fetchPriority="high" />
        : <Picture imgRef={img} src={c.cover.src} alt={c.cover.alt} sizes="(max-width: 1680px) 100vw, 1680px" decoding="async" fetchPriority="high" />}
    </div>
  </div>;
}

/** A picture that opens from a slit as it arrives. */
function Figure({ pic, wide }: { pic: Pic; wide?: boolean }) {
  const [ref, inView] = useArrive<HTMLElement>(0.15, !TAHOE);
  return <figure ref={ref} data-arrive="" className={`pg-fig${wide ? ' wide' : ''}${inView ? ' in' : ''}`}>
    <div className="pg-fig-in" style={{ aspectRatio: `${pic.w} / ${pic.h}` }}>
      <Picture src={pic.src} phone={pic.phone} alt={pic.alt} width={pic.w} height={pic.h} sizes={wide ? '(max-width: 1680px) 100vw, 1680px' : '(max-width: 1180px) 100vw, 1180px'} loading="lazy" decoding="async" />
    </div>
    <figcaption className="av-mono">{pic.caption}</figcaption>
  </figure>;
}

function Stats({ stats }: { stats: NonNullable<ChapterData['stats']> }) {
  const [ref, inView] = useArrive<HTMLUListElement>(0.3, !TAHOE);
  return <ul ref={ref} className={inView ? 'pg-stats in' : 'pg-stats'} aria-label="By the numbers">
    {stats.map((s, i) => {
      const shown = s.n.toLocaleString('en-US');
      if (TAHOE) return <li key={s.k}><span className="big">{s.pre}{shown}{s.plus && '+'}{s.unit && ' ' + s.unit}</span><span className="k">{s.k}</span></li>;
      return <li key={s.k} style={{ ['--i' as string]: i }}>
        <span className="big">{s.pre && <span className="pre">{s.pre}</span>}<Fig value={shown} go={inView} delay={i * 120} />{s.plus && <span className="plus">+</span>}{s.unit && <span className="unit">{s.unit}</span>}</span>
        <span className="av-vh">{s.pre}{shown}{s.plus ? '+' : ''}{s.unit ? ` ${s.unit}` : ''}</span>
        <span className="k">{s.k}</span>
      </li>;
    })}
  </ul>;
}

function Reveal({ className, children, as: Tag = 'section', label }: { className: string; children: ReactNode; as?: 'section' | 'div' | 'li'; label?: string }) {
  const [ref, inView] = useArrive<HTMLElement>(0.12, !TAHOE);
  return <Tag ref={ref as never} data-arrive="" className={`${className}${inView ? ' in' : ''}`} aria-label={label}>{children}</Tag>;
}

function nextTahoe(id: string) {
  const route = ['ai-teammate', 'dervo', 'psyche', 'trace', 'easeprint', 'dryline', 'comehome'];
  const i = route.indexOf(id);
  return WORK.find(w => w.id === route[(i + 1) % route.length])!;
}

function Next({ id }: { id: string }) {
  const n = TAHOE ? nextTahoe(id) : nextOf(id);
  const at = WORK.indexOf(n);
  return <a href={n.href!} className="pg-next">
    <span className="pg-next-top"><span className="av-label">{TAHOE ? 'Next project' : AVENUE.next}</span>{!TAHOE && <span className="av-label">{nn(at)} / {nn(WORK.length - 1)}</span>}</span>
    {' '}
    <span className="pg-next-name"><span data-handover-title={n.id}>{n.name}</span></span>
    <span className="pg-next-go" aria-hidden="true" data-magnet={!TAHOE ? '' : undefined}><Arrow dir="e" /></span>
    <span className="pg-next-pic" data-cursor="">{TAHOE && n.id in prints
      ? <img src={plate(n.id as Print)} alt="" width="2304" height="1536" loading="lazy" decoding="async" data-handover={n.id} />
      : <Picture src={n.img} alt={TAHOE ? '' : n.alt} sizes={TAHOE ? '(max-width: 640px) 40vw, 300px' : '(max-width: 1680px) 100vw, 1680px'} loading="lazy" decoding="async" data-handover={n.id} />}</span>
  </a>;
}

export default function Project({ id }: { id: string }) {
  const c = chapter(id)!;
  const root = useRef<HTMLDivElement>(null);
  const [again] = useState(() => seenBefore(`p-${c.id}`));
  useEffect(() => markSeen(`p-${c.id}`), [c.id]);
  useAvenuePage(c.title);
  usePageMotion(TAHOE ? id : '');
  useEffect(() => {
    if (!TAHOE) window.scrollTo(0, 0);
  }, [id, c.body]);
  useEffect(() => {
    const r = root.current;
    if (!r) return;
    return onScroll(y => () => { r.classList.toggle('scrolled', y > 8); });
  }, []);
  // Paper all the way down, then ink for the hello at the end, turned by the scroll like the home's.
  useScrollTone(root, !TAHOE);
  useEffect(() => { if (WORLD && root.current) wear(root.current, keptTint()); }, []);

  const second = c.body === 'dervo' ? c.pics[0] : c.pics[1];
  return <div className={`av av-pg${TAHOE ? ' th' : ''}${WORLD ? ' wd' : ''}${again ? ' again' : ''}${c.body ? ` pg-${c.body}` : ''}`} ref={root} data-tone="light">
    {TAHOE ? <TahoeHeader /> : <TopBar />}
    {WORLD && <Lamp />}
    <main id="main" data-tone="light" tabIndex={TAHOE ? -1 : undefined}>
    <header className="pg-hero av-wrap" id="top" tabIndex={TAHOE ? -1 : undefined}>
      {TAHOE && <a className="th-all" href="/#work"><Arrow dir="w" />All work</a>}
      <p className="pg-meta av-mono"><Bullet n={c.n} /><span>{c.kind}</span><span>{c.status}</span><span>{c.year}</span></p>
      <h1 className="pg-name" aria-label={c.name}><span aria-hidden="true" data-handover-title={c.id === 'jared' ? 'ai-teammate' : c.id}>{TAHOE ? c.name : <Letters text={c.name} />}</span></h1>
      <div className="pg-sub">
        <p className="pg-line">{c.line}</p>
        {TAHOE && c.body==='teammate' && <div className="th-story-links">
          <a className="th-invoice-link" href="#invoice">Try the invoice demo</a>
          <a className="th-invoice-link" href="#how-i-built-it">How I built it</a>
        </div>}
        {c.links.length > 0 && <p className="pg-links">
          {c.links.map(l => <A key={l.href} href={l.href} className={l.kind === 'live' ? 'pg-pill' : 'pg-pill ghost'}>
            {l.kind === 'source' && <svg viewBox="0 0 24 24" aria-hidden="true" className="gh"><path d={LOGOS.GitHub} fill="currentColor" /></svg>}
            {TAHOE ? l.label : <><Roll text={l.label} /><Arrow dir="ne" /></>}
          </A>)}
        </p>}
      </div>
    </header>

    {TAHOE && c.body === 'teammate' ? <Pilot/> : <Cover c={c} />}

    <div className="pg-main" id={TAHOE && c.body === 'teammate' ? 'how-i-built-it' : undefined} tabIndex={TAHOE && c.body === 'teammate' ? -1 : undefined}>
      <Reveal className="pg-intro av-wrap">
        <p className="pg-lead">{c.lead}</p>
        <dl className="pg-facts">
          {c.facts.map(f => <div key={f.label}><dt className="av-label">{f.label}</dt><dd>{f.value}</dd></div>)}
        </dl>
      </Reveal>

      {c.stats && <div className="av-wrap"><Stats stats={c.stats} /></div>}

      {c.words.length > 0 && <Reveal className="pg-words av-wrap" label={AVENUE.words}>
        <p className="av-label">{AVENUE.words}</p>
        <dl>
          {c.words.map((w, i) => <div key={w.label} style={{ ['--i' as string]: i }} className={w.draft ? 'draft' : undefined}>
            <dt className="av-label">{w.label}{w.draft && <span className="tag">draft</span>}</dt>
            <dd>{w.text}</dd>
          </div>)}
        </dl>
      </Reveal>}

      {c.body === 'dervo' && <section className="pg-demo av-wrap" aria-label={DERVO.demo}>
        <Suspense fallback={<div className="pg-demo-hold" />}><DervoDemo /></Suspense>
        <p className="av-mono">{DERVO.demoCaption}</p>
      </section>}

      {c.pics[0] && c.body !== 'dervo' && <div className="av-wrap"><Figure pic={c.pics[0]} wide /></div>}

      {c.does && <section className="pg-does av-wrap" aria-labelledby="pg-does">
        <h2 id="pg-does" className="pg-h2">{c.does.title}</h2>
        <ol>
          {c.does.items.map(([h, p], i) => <Reveal key={h} as="li" className="pg-do"><span className="no av-mono">{nn(i)}</span><h3>{h}</h3><p>{p}</p></Reveal>)}
        </ol>
      </section>}

      {c.call && <section className="pg-call av-wrap" aria-label={c.call.title}>
        <p className="av-label">{c.call.title}</p>
        <Scrub text={c.call.body} className={c.call.body.length > 170 ? 'pg-quote long' : 'pg-quote'} as="blockquote" />
      </section>}

      {second && <div className="av-wrap"><Figure pic={second} /></div>}

      {c.hood && <Reveal className="pg-plain av-wrap"><h2 className="pg-h2">{c.hood.title}</h2><div className="pg-plain-body"><p>{c.hood.body}</p></div></Reveal>}

      {c.stands && <Reveal className="pg-plain av-wrap"><h2 className="pg-h2">{c.stands.title}</h2><div className="pg-plain-body">{c.stands.body.map(p => <p key={p}>{p}</p>)}</div></Reveal>}

      {(c.body === 'teammate' || c.body === 'psyche') && <div className="pg-case">
        <Suspense fallback={<div className="pg-case-hold" />}>{c.body === 'teammate' ? <TeammateBody embedded /> : <PsycheBody embedded />}</Suspense>
      </div>}

      {c.privacy && <p className="pg-privacy av-wrap av-mono">{c.privacy}</p>}
    </div>
    </main>

    <nav className="pg-foot av-wrap" aria-label={AVENUE.next} data-tone="light">
      <Next id={c.id} />
      <div className="pg-fine">
        <a href="/#work" className="av-back"><Arrow dir="w" />{TAHOE ? AVENUE.back : <Roll text={AVENUE.back} />}</a>
      </div>
    </nav>
    {TAHOE ? <TahoeFooter /> : <Contact />}
  </div>;
}
