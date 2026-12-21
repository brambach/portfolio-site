import { useEffect, useRef, useState, type FocusEvent } from 'react';
import './edition.css';
import './deck.css';
import './gallery.css';
import { Arrow } from '../avenue/Chrome';
import Pic from '../avenue/Pic';
import Print from './Print';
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

function Index({project, view}: {project:Project; view:()=>void}) {
  const content = <>
    <Pic src={project.img} alt="" loading="lazy" sizes="94px" />
    <span>{project.name}</span>
    <span>{project.line}</span>
    {project.href ? <span className="th-read-more">Read <Arrow /></span> : <span className="th-private">Preview <span aria-hidden="true">+</span></span>}
  </>;
  return <li id={'more-'+project.id}>
    {project.href ? <a href={project.href}>{content}</a> : <button type="button" onClick={view} aria-haspopup="dialog">{content}</button>}
  </li>;
}

const details = {
  'ai-teammate': ['Paid pilot', 'Read the story'],
  dervo: ['Mac app', 'Inside Dervo'],
  psyche: ['AI simulation', 'Explore Psyche'],
  trace: ['Developer tool', 'Inside Trace'],
} as const;

function Feature({id, view}: {id: typeof FEATURED[number]; view: (p: Project) => void}) {
  const project = workById(id)!;
  const [category, action] = details[id];
  return <article className="th-edition" aria-labelledby={'title-'+id}>
    <Print id={id}>
      <span className="th-bevel" aria-hidden="true" />
      <div className="th-caption">
        <h3 id={'title-'+id} data-handover-title={id}>{project.name}</h3>
        <span>{category}</span>
      </div>
      <p>{lines[id]}</p>
      <div className="th-feature-actions">
        <a className="th-read" href={project.href}>{action} <Arrow dir="e"/></a>
        <button type="button" onClick={() => view(project)} aria-haspopup="dialog"
          aria-label={'Inspect plates for '+project.name}>Inspect plates</button>
      </div>
    </Print>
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
          {FEATURED.map(id => <Feature key={id} id={id} view={view}/>)}
        </div>
      </div>
      <div className="th-other">
        <h3>More <em>work</em></h3>
        <ul>{WORK.slice(FEATURED.length).filter(p=>p.id!=='arro').map(p => <Index key={p.id} project={p} view={() => view(p)} />)}</ul>
      </div>
    </div>
    {open && <Viewer project={open} close={()=>view(null)} />}
  </section>;
}
