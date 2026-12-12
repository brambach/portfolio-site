import { lazy, Suspense, useEffect, useRef, useState, type KeyboardEvent } from 'react';
import { Arrow } from '../avenue/Chrome';
import { FEATURED } from '../avenue/copy';
import Pic from '../avenue/Pic';
import { tick } from '../avenue/tick';
import { nn, WORK, workById, type Work as Project } from '../avenue/work';

const demos = {
  'ai-teammate': { Demo: lazy(() => import('../avenue/demos/Teammate')), note: 'An example bakery, with a decision to make.' },
  psyche: { Demo: lazy(() => import('../avenue/demos/Psyche')), note: 'A choice from the game’s history explorer.' },
  dervo: { Demo: lazy(() => import('../avenue/demos/Dervo')), note: 'A handoff in an example project.' },
  trace: { Demo: lazy(() => import('../avenue/demos/Trace')), note: 'A set of made up sessions.' },
};

const lines = {
  'ai-teammate': 'A small business can text it to draft an invoice. It checks with the owner before it sends anything. I took it from a fork to production in three weeks.',
  psyche: 'A whole town of AI villagers. Pick someone and trace a decision all the way back to the memory that caused it.',
  dervo: 'I built a Mac app that ran Claude Code and Codex side by side. When I came back, I got a few sentences instead of four terminals.',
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
  return <li id={'more-'+project.id}>
    {project.href ? <a href={project.href}>{content}</a> : <button type="button" onClick={view} aria-haspopup="dialog">{content}</button>}
  </li>;
}

// Keep the preview in place through the trip into a story and back.
let remembered = 0;
export default function Work() {
  const [index, select] = useState(remembered);
  const [open, view] = useState<Project | null>(null);
  const id = FEATURED[index], project = workById(id)!;
  const choose = (n:number) => {
    if (n !== index) tick();
    remembered = n;
    select(n);
  };
  const move = (event:KeyboardEvent) => {
    const next = {ArrowUp:index-1, ArrowLeft:index-1, ArrowRight:index+1, ArrowDown:index+1, Home:0, End:FEATURED.length-1}[event.key];
    if (next === undefined) return;
    event.preventDefault();
    const n = (next+FEATURED.length)%FEATURED.length;
    choose(n);
    document.getElementById('work-'+FEATURED[n])?.focus({preventScroll:true});
  };

  return <section id="work" className="th-wrap th-work" aria-labelledby="th-work">
    <h2 id="th-work">Selected <em>work</em></h2>
    <div className="th-collection">
      <div className="th-tabs" role="tablist" aria-label="Projects" onKeyDown={move}>
        {FEATURED.map((key,i) => <button id={'work-'+key} key={key} type="button" role="tab" tabIndex={i === index ? 0 : -1}
          aria-selected={i===index} aria-controls="th-panel" onClick={() => choose(i)}>
          <span className="th-label" aria-hidden="true">{nn(i)}</span>
          <span data-handover-title={key}>{workById(key)!.name}</span><Arrow dir="e"/>
        </button>)}
      </div>
      <div className="th-panel" id="th-panel" role="tabpanel" aria-labelledby={'work-'+id}>
        <a className="th-pic" key={id} href={project.href} aria-label={'Read the '+project.name+' story'} data-handover={id}>
          <Pic src={project.img} alt={project.alt} sizes="(max-width: 760px) 92vw, 55vw" loading="lazy" />
        </a>
        <div className="th-detail">
          <p>{lines[id]}</p>
          <div>
            <a className="th-read" href={project.href}>Read the story <Arrow dir="e" /></a>
            <button type="button" onClick={() => view(project)} aria-haspopup="dialog">
              <svg aria-hidden="true" viewBox="0 0 14 14"><path d="M2 2.6Q2 .8 3.7 1.7L12 6Q13.7 7 12 8L3.7 12.3Q2 13.2 2 11.4Z"/></svg>
              Try demo
            </button>
          </div>
        </div>
      </div>
    </div>
    <div className="th-other">
      <h3 className="th-label">More work</h3>
      <ul>{WORK.slice(FEATURED.length).map(p => <Index key={p.id} project={p} view={() => view(p)} />)}</ul>
    </div>
    {open && <Viewer project={open} close={()=>view(null)} />}
  </section>;
}
