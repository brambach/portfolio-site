import { useEffect, useRef, useState } from 'react';
import './gallery.css';
import { Arrow } from '../avenue/Chrome';
import Pic from '../avenue/Pic';
import Print from './Print';
import Monograph from '../studio/Monograph';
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

/** The rest of the work: a list, and one picture beside it that shows the row under the pointer or the keyboard. The new
 *  picture slides over the last one from the side you came from. On a
 *  phone each row keeps its own picture. */
function Rest({view}: {view: (p: Project) => void}) {
  const [{ at, was }, show] = useState({ at: 0, was: 0 });
  const list = useRef<HTMLUListElement>(null);
  const pick = (target: EventTarget) => {
    const row = target instanceof Element && target.closest('li');
    if (!row) return;
    const next = [...list.current!.children].indexOf(row);
    show(now => now.at === next ? now : { at: next, was: now.at });
  };
  return <div className="th-other">
    <div className="th-aside">
      <h3 className="th-rise">More work</h3>
      <div className="th-proof" aria-hidden="true" data-from={at < was ? 'above' : 'below'}>
        <div>{REST.map((p, i) => <Pic key={p.id} src={p.img} alt="" loading="lazy" sizes="(min-width: 1001px) 400px, 1px"
          data-handover={p.id} data-on={i === at || undefined} data-was={i === was || undefined} />)}</div>
      </div>
    </div>
    <ul ref={list} onPointerOver={e => { if (e.pointerType === 'mouse') pick(e.target); }} onFocus={e => pick(e.target)}>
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

/** A print with its wall label under it. The whole piece is the link. */
function Feature({id, view}: {id: typeof FEATURED[number]; view: (p: Project) => void}) {
  const project = workById(id)!;
  const [category, action] = details[id];
  return <article className="th-piece" data-piece={id} aria-labelledby={'title-'+id}>
    <Print id={id} />
    <div className="th-wall">
      <h3 id={'title-'+id} data-handover-title={id}>{project.name}</h3>
      <p className="th-kind">{category}</p>
      <p className="th-line">{lines[id]}</p>
      <div className="th-doors">
        <a className="th-read" href={project.href}>{action} <Arrow dir="e"/></a>
        <button type="button" onClick={() => view(project)} aria-haspopup="dialog"
          aria-label={'Inspect plates for '+project.name}>Inspect plates</button>
      </div>
    </div>
  </article>;
}

export default function Work() {
  const [open, view] = useState<Project | null>(null);
  return <section id="work" className="th-work" aria-labelledby="th-work" tabIndex={-1}>
    <div className="th-wrap">
      <h2 id="th-work" className="th-rise">Selected work</h2>
      <div className="th-hang">
        {FEATURED.map(id => <Feature key={id} id={id} view={view}/>)}
      </div>
      <Rest view={view} />
    </div>
    {open && <Viewer project={open} close={()=>view(null)} />}
  </section>;
}
