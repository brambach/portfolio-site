import { lazy, Suspense, useEffect, useRef, useState } from 'react';
import { Arrow } from '../avenue/Chrome';
import { FEATURED } from '../avenue/copy';
import Pic from '../avenue/Pic';
import Print from './Print';
import { WORK, workById, type Work as Project } from '../avenue/work';

const demos = {
  'ai-teammate': { Demo: lazy(() => import('../avenue/demos/Teammate')), note: 'An example bakery, with a decision to make.' },
  psyche: { Demo: lazy(() => import('../avenue/demos/Psyche')), note: 'A choice from the game’s history explorer.' },
  dervo: { Demo: lazy(() => import('../avenue/demos/Dervo')), note: 'A handoff in an example project.' },
  trace: { Demo: lazy(() => import('../avenue/demos/Trace')), note: 'A set of made up sessions.' },
};

const lines = {
  'ai-teammate': 'I took a prototype to production in three weeks. Try approving an invoice by text, then changing your mind.',
  psyche: 'A town of AI villagers. Pick a person and trace a decision back to the memory that shaped it.',
  dervo: 'A Mac app that ran Claude Code and Codex side by side and told me where they left off.',
  trace: 'I kept telling my coding agent the same things. Trace finds the corrections I repeat and turns them into lines for CLAUDE.md.',
};

function Viewer({project, close}: {project:Project; close:()=>void}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const demo = demos[project.id as keyof typeof demos];
  useEffect(() => {
    const el = dialog.current!;
    if (!el.open) el.showModal();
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
    {project.href ? <Arrow /> : <span className="th-private">Preview <span aria-hidden="true">+</span></span>}
  </>;
  return <li data-arrive="" id={'more-'+project.id}>
    {project.href ? <a href={project.href}>{content}</a> : <button type="button" onClick={view} aria-haspopup="dialog">{content}</button>}
  </li>;
}

export default function Work() {
  const [open, view] = useState<Project | null>(null);
  return <section id="work" className="th-wrap th-work" aria-labelledby="th-work">
    <h2 data-arrive="" id="th-work">Selected <em>work</em></h2>
    <div className="th-editions">
      {FEATURED.map(id => {
        const project = workById(id)!;
        return <article className="th-edition" data-arrive="" key={id} aria-labelledby={'title-'+id}>
          <a href={project.href} className="th-read" aria-label={'Read the '+project.name+' story'}>
            <Print id={id}/>
            <h3 id={'title-'+id}><span data-handover-title={id}>{project.name}</span><Arrow /></h3>
          </a>
          <p>{lines[id]}</p>
          <button type="button" onClick={()=>view(project)} aria-haspopup="dialog" aria-label={'Try demo for '+project.name}>
            <svg aria-hidden="true" viewBox="0 0 14 14"><path d="M2 2.6Q2 .8 3.7 1.7L12 6Q13.7 7 12 8L3.7 12.3Q2 13.2 2 11.4Z"/></svg>
            Try demo
          </button>
        </article>;
      })}
    </div>
    <div className="th-other">
      <h3 className="th-label">More work</h3>
      <ul>{WORK.slice(FEATURED.length).map(p => <Index key={p.id} project={p} view={() => view(p)} />)}</ul>
    </div>
    {open && <Viewer project={open} close={()=>view(null)} />}
  </section>;
}
