import { lazy, Suspense, useEffect, useRef, useState } from 'react';
import './edition.css';
import { Arrow } from '../avenue/Chrome';
import Pic from '../avenue/Pic';
import Print from './Print';
import Chapter from './Chapter';
import { WORK, workById, type Work as Project } from '../avenue/work';

const FEATURED = ['ai-teammate','dervo','psyche','trace'] as const;
const demos = {
  'ai-teammate': { Demo: lazy(() => import('../avenue/demos/Teammate')), note: 'Sample bakery · Pick a reply. Nothing leaves this demo.' },
  psyche: { Demo: lazy(() => import('../avenue/demos/Psyche')), note: 'A choice from the game’s history explorer.' },
  dervo: { Demo: lazy(() => import('../avenue/demos/Dervo')), note: 'Example project · Move the time dial to replay the handoff.' },
  trace: { Demo: lazy(() => import('../avenue/demos/Trace')), note: 'Try it with sample coding sessions.' },
};

const lines = {
  'ai-teammate': 'A business owner could change the due date and approve an invoice in one text. I made sure that “yes” worked once, on that invoice alone.',
  psyche: 'A town of AI villagers. Pick a person and trace a decision back to the memory that shaped it.',
  dervo: 'I built a Mac app to run Claude Code and Codex side by side. When I came back, it showed me what changed and what needed my attention.',
  trace: 'I kept telling my coding agent the same things. Trace finds the corrections I repeat and turns them into lines for CLAUDE.md.',
};

export function Viewer({project, close}: {project:Project; close:()=>void}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const demo = demos[project.id as keyof typeof demos];
  useEffect(() => {
    const el = dialog.current!;
    const before = document.activeElement as HTMLElement | null;
    if (!el.open) el.showModal();
    return () => before?.focus({ preventScroll: true });
  }, []);
  return <dialog ref={dialog} onClose={close} aria-labelledby="th-viewer-name" className="th-viewer" onClick={e => {
    if (e.target === e.currentTarget) dialog.current?.close();
  }}>
    <div className="th-viewer-body">
      <div className="th-viewer-title">
        <div><h3 id="th-viewer-name">{project.name}</h3><p>{demo ? demo.note : project.line}</p></div>
        <button type="button" aria-label="Close" onClick={() => dialog.current?.close()}>
          <svg viewBox="0 0 20 20" aria-hidden="true"><path d="m4 4 12 12M16 4 4 16"/></svg>
        </button>
      </div>
      {demo ? <div className="th-demo"><Suspense fallback={<p>Opening {project.name}…</p>}><demo.Demo /></Suspense></div> :
        <Pic src={project.img} alt={project.alt} sizes="(min-width:900px) 900px,100vw"/>}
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
  return <li data-arrive="" id={'more-'+project.id}>
    {project.href ? <a href={project.href}>{content}</a> : <button type="button" onClick={view} aria-haspopup="dialog">{content}</button>}
  </li>;
}

function DemoButton({project, onClick}: {project:Project; onClick:()=>void}) {
  return <button type="button" onClick={onClick} aria-haspopup="dialog" aria-label={'Try demo for '+project.name}>
    <svg aria-hidden="true" viewBox="0 0 14 14"><path d="M2 2.6Q2 .8 3.7 1.7L12 6Q13.7 7 12 8L3.7 12.3Q2 13.2 2 11.4Z"/></svg>
    Try demo
  </button>;
}

const details = {
  'ai-teammate': ['Paid pilot', 'Read the case study'],
  dervo: ['Mac app', 'Inside Dervo'],
  psyche: ['AI simulation', 'Explore Psyche'],
  trace: ['Developer tool', 'Inside Trace'],
} as const;

function Feature({id, view}: {id: typeof FEATURED[number]; view: (p: Project) => void}) {
  const project = workById(id)!;
  const [category, action] = details[id];
  return <article className="th-edition" data-arrive="" aria-labelledby={'title-'+id}>
    <Print id={id}>
      <div className="th-caption">
        <h3 id={'title-'+id} data-handover-title={id}>{project.name}</h3>
        <span>{category}</span>
      </div>
      <p>{lines[id]}</p>
      <div className="th-feature-actions">
        <a className="th-read" href={project.href}>{action} <Arrow dir="e"/></a>
        <DemoButton project={project} onClick={() => view(project)}/>
      </div>
    </Print>
  </article>;
}

export default function Work() {
  const [open, view] = useState<Project | null>(null);
  return <section id="work" className="th-work" aria-labelledby="th-work" tabIndex={-1}>
    <div className="th-wrap th-paper">
      <Chapter />
      <div className="th-editions">
        {FEATURED.map(id => <Feature key={id} id={id} view={view}/>)}
      </div>
      <div className="th-other">
        <h3>More <em>work</em></h3>
        <ul>{WORK.slice(FEATURED.length).filter(p=>p.id!=='arro').map(p => <Index key={p.id} project={p} view={() => view(p)} />)}</ul>
      </div>
    </div>
    {open && <Viewer project={open} close={()=>view(null)} />}
  </section>;
}
