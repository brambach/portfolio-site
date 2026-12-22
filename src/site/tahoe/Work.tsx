import { useEffect, useRef, useState, type FocusEvent } from 'react';
import './edition.css';
import './deck.css';
import './gallery.css';
import { Arrow } from '../avenue/Chrome';
import { onScroll } from '../avenue/feel';
import Pic from '../avenue/Pic';
import Print from './Print';
import { Monogram } from './Shared';
import Monograph from '../studio/Monograph';
import Chapter from './Chapter';
import { WORK, workById, type Work as Project } from '../avenue/work';

const FEATURED = ['ai-teammate','dervo','psyche','trace'] as const;
const lines = {
  'ai-teammate': 'A business owner could change the due date and approve an invoice in one text. I made sure that “yes” worked once, on that invoice alone.',
  psyche: 'A town of AI villagers. Pick a person and trace a decision back to the memory that shaped it.',
  dervo: 'I built a Mac app to run Claude Code and Codex side by side. When I came back, it showed me what changed and what needed my attention.',
  trace: 'I kept telling my coding agent the same things. Trace finds the corrections I repeat and turns them into lines for CLAUDE.md.',
};

function Viewer({project, close}: {project:Project; close:()=>void}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const featured = FEATURED.find(id => id === project.id);
  useEffect(() => {
    const el = dialog.current!;
    const before = document.activeElement as HTMLElement | null;
    if (!el.open) el.showModal();
    return () => before?.focus({ preventScroll: true });
  }, []);
  return <dialog ref={dialog} onClose={close} aria-label={project.name} className="th-viewer" data-project={project.id} onClick={e => {
    if (e.target === e.currentTarget) dialog.current?.close();
  }}>
    <div className="th-viewer-body">
      <button className="th-close" type="button" aria-label="Close" onClick={() => dialog.current?.close()}>
        <svg viewBox="0 0 20 20" aria-hidden="true"><path d="m4 4 12 12M16 4 4 16"/></svg>
      </button>
      {featured ? <Monograph id={featured}/> : <figure className="th-single">
        <Pic src={project.img} alt={project.alt} sizes="(min-width:900px) 900px,100vw"/>
        <figcaption><h3>{project.name}</h3><p>{project.line}</p></figcaption>
      </figure>}
    </div>
  </dialog>;
}

const REST = WORK.slice(FEATURED.length).filter(p => p.id !== 'arro');

function Index({project, view}: {project:Project; view:()=>void}) {
  const content = <>
    <Pic src={project.img} alt="" loading="lazy" sizes="112px" data-handover={project.id} />
    <span data-handover-title={project.id}>{project.name}</span>
    <span>{project.line}</span>
    {project.href ? <span className="th-read-more">Read <Arrow /></span> : <span className="th-private">Preview <span aria-hidden="true">+</span></span>}
  </>;
  return <li id={'more-'+project.id}>
    {project.href ? <a href={project.href}>{content}</a> : <button type="button" onClick={view} aria-haspopup="dialog">{content}</button>}
  </li>;
}

/** The rest of the work: an index, and one proof beside it that shows the project you're on. The pointer or the keyboard
 *  says which; otherwise it's the row nearest where you're reading. On a phone each row keeps its own picture. */
function Rest({view}: {view: (p: Project) => void}) {
  const [at, show] = useState(0);
  const list = useRef<HTMLUListElement>(null);
  const held = useRef(false);
  useEffect(() => {
    let last = NaN;
    return onScroll((y, vh) => {
      if (held.current || y === last) return;
      last = y;
      const { top, bottom } = list.current!.getBoundingClientRect();
      if (bottom < 0 || top > vh) return;
      const row = Math.floor((vh * .46 - top) / (bottom - top) * REST.length);
      return () => show(Math.min(REST.length - 1, Math.max(0, row)));
    });
  }, []);
  const pick = (target: EventTarget) => {
    const row = target instanceof Element && target.closest('li');
    if (!row) return;
    held.current = true;
    show([...list.current!.children].indexOf(row));
  };
  return <div className="th-other">
    <div className="th-aside">
      <h3>More <em>work</em></h3>
      <div className="th-proof" aria-hidden="true">
        <div>{REST.map((p, i) => <Pic key={p.id} src={p.img} alt="" loading="lazy" sizes="(min-width: 1001px) 400px, 1px"
          data-handover={p.id} data-on={i === at || undefined} />)}</div>
      </div>
    </div>
    <ul ref={list} onPointerOver={e => { if (e.pointerType === 'mouse') pick(e.target); }}
      onPointerLeave={() => { held.current = false; }} onFocus={e => pick(e.target)} onBlur={() => { held.current = false; }}>
      {REST.map(p => <Index key={p.id} project={p} view={() => view(p)} />)}
    </ul>
  </div>;
}

const details = {
  'ai-teammate': ['Paid pilot', 'Read the story'],
  dervo: ['Mac app', 'Inside Dervo'],
  psyche: ['AI simulation', 'Explore Psyche'],
  trace: ['Developer tool', 'Inside Trace'],
} as const;

function Feature({id, at, view}: {id: typeof FEATURED[number]; at: number; view: (p: Project) => void}) {
  const project = workById(id)!;
  const [category, action] = details[id];
  return <article className="th-edition" aria-labelledby={'title-'+id}>
    <Print id={id}
      lettering={<div className="th-lettering">
        <h3 id={'title-'+id} data-handover-title={id}>{project.name}</h3>
        <p>{lines[id]}</p>
        <a className="th-read" href={project.href}>{action} <Arrow dir="e"/></a>
      </div>}
      margin={<>
        <span className="th-pencil">{at+1}/{FEATURED.length}<span>{category}</span></span>
        <button type="button" onClick={() => view(project)} aria-haspopup="dialog"
          aria-label={'Inspect plates for '+project.name}>Inspect plates</button>
        <span className="th-signed" aria-hidden="true"><Monogram /></span>
      </>} />
  </article>;
}

// A sticky print can cover the previous link even though the browser considers
// it in view. Bring its original grid row back when tabbing through the deck.
function revealPrint(event: FocusEvent<HTMLDivElement>) {
  const target = event.target;
  if (!target.matches(':focus-visible') || target.closest('dialog')) return;
  const row = target.closest<HTMLElement>('.th-edition');
  if (!row) return;
  if (getComputedStyle(row).position !== 'sticky') {
    if (target.getBoundingClientRect().top < 64) target.scrollIntoView({block:'center'});
    return;
  }
  const grid = event.currentTarget;
  const index = Array.from(grid.children).indexOf(row);
  const gap = parseFloat(getComputedStyle(grid).rowGap);
  const { height, bottom } = row.getBoundingClientRect();
  const covered = row.nextElementSibling && row.nextElementSibling.getBoundingClientRect().top < bottom;
  if (covered || bottom > innerHeight) {
    window.scrollBy(0, grid.getBoundingClientRect().top + index*(height+gap) - parseFloat(getComputedStyle(row).top));
  }
}

export default function Work() {
  const [open, view] = useState<Project | null>(null);
  return <section id="work" className="th-work" aria-labelledby="th-work" tabIndex={-1}>
    <div className="th-wrap th-paper">
      <div className="th-series">
        <Chapter />
        <div className="th-editions" onFocus={revealPrint}>
          {FEATURED.map((id, at) => <Feature key={id} id={id} at={at} view={view}/>)}
        </div>
      </div>
      <Rest view={view} />
    </div>
    {open && <Viewer project={open} close={()=>view(null)} />}
  </section>;
}
