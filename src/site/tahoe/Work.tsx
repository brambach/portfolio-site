import { lazy, Suspense, useEffect, useRef, useState } from 'react';
import './edition.css';
import { Arrow } from '../avenue/Chrome';
import Pic from '../avenue/Pic';
import Print from './Print';
import { WORK, workById, type Work as Project } from '../avenue/work';

const FEATURED = ['ai-teammate','dervo','psyche','trace'] as const;
const demos = {
  'ai-teammate': { Demo: lazy(() => import('../avenue/demos/Teammate')), note: 'Sample bakery · Pick a reply. Nothing leaves this demo.' },
  psyche: { Demo: lazy(() => import('../avenue/demos/Psyche')), note: 'A choice from the game’s history explorer.' },
  dervo: { Demo: lazy(() => import('../avenue/demos/Dervo')), note: 'Example project · Move the time dial to replay the handoff.' },
  trace: { Demo: lazy(() => import('../avenue/demos/Trace')), note: 'A set of made up sessions.' },
};

const lines = {
  'ai-teammate': 'A business owner could change the due date and approve an invoice in one text. I made sure that “yes” worked once, on that invoice alone.',
  psyche: 'A town of AI villagers. Pick a person and trace a decision back to the memory that shaped it.',
  dervo: 'I built a Mac app to see what Claude Code and Codex changed while I was away, what got tested and where I needed to step in.',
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
    {project.href ? <span className="th-read-more">Read</span> : <span className="th-private">Preview <span aria-hidden="true">+</span></span>}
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

function Feature({id, view}: {id:'ai-teammate'|'dervo'; view:(p:Project)=>void}) {
  const project = workById(id)!;
  const pilot = id === 'ai-teammate';
  const [screen, setScreen] = useState<'home'|'thread'>('home');
  return <article className={'th-feature ' + (pilot ? 'th-launch' : 'th-mac-feature')} aria-labelledby={'title-'+id}>
    <div className="th-copybook" data-arrive="">
      <p className="th-label">{pilot ? 'Paid pilot · Full-stack AI engineer' : 'Mac app · Founder'}</p>
      <h3 id={'title-'+id} data-handover-title={id}>{pilot ? <>AI <em>teammate</em></> : 'Dervo'}</h3>
      <p>{lines[id]}</p>
      {pilot && <dl className="th-milestones">
        <div><dt>First deploy</dt><dd>3 days</dd></div>
        <div><dt>First business</dt><dd>5 days</dd></div>
        <div><dt>Paid pilot</dt><dd>3 weeks</dd></div>
      </dl>}
      <div className="th-feature-actions">
        <a href={project.href}>{pilot ? 'Read the case study' : 'Inside Dervo'} <Arrow dir="e" /></a>
        {!pilot && <DemoButton project={project} onClick={()=>view(project)}/>}
      </div>
    </div>
    <div className="th-plate" data-arrive="">
      {pilot ? <Print id={id}><DemoButton project={project} onClick={()=>view(project)}/></Print> :
        <>
          <div className="th-studio" data-handover={id}>
            <div className="th-finder" key={screen}>
              <div aria-hidden="true"><i/><i/><i/>Dervo</div>
              <Pic src={'/cobalt/dervo-'+screen+'.jpg'} alt={screen === 'home' ? 'Catch up in Dervo, with project updates and a decision waiting.' : 'A Dervo thread with changes, checks and follow-up work.'} loading="lazy" sizes="(max-width:850px) 90vw, 48vw" />
            </div>
          </div>
          <div className="th-screens" role="group" aria-label="Dervo example screens">
            <button type="button" aria-pressed={screen==='home'} onClick={()=>setScreen('home')}>Catch up</button>
            <button type="button" aria-pressed={screen==='thread'} onClick={()=>setScreen('thread')}>Thread report</button>
          </div>
        </>}
    </div>
  </article>;
}

export default function Work() {
  const [open, view] = useState<Project | null>(null);
  return <section id="work" className="th-work" aria-labelledby="th-work" tabIndex={-1}>
    <div className="th-wrap th-paper">
      <h2 className="th-chapter" id="th-work"><span aria-hidden="true">01</span>Selected work</h2>
      <Feature id="ai-teammate" view={view} />
      <Feature id="dervo" view={view} />
      <div className="th-experiments" role="group" aria-labelledby="th-experiments">
        <p className="th-label" id="th-experiments">Two experiments in AI</p>
        <div className="th-editions">
          {FEATURED.slice(2).map(id => {
            const project = workById(id)!;
            return <article className="th-edition" data-arrive="" key={id} aria-labelledby={'title-'+id}>
              <Print id={id}>
                <h3 id={'title-'+id}>
                  <a className="th-read" href={project.href}><span data-handover-title={id}>{project.name}</span></a>
                </h3>
              </Print>
              <p>{lines[id]}</p>
              <DemoButton project={project} onClick={()=>view(project)}/>
            </article>;
          })}
        </div>
      </div>
      <div className="th-other">
        <h3 className="th-label">More work</h3>
        <ul>{WORK.slice(FEATURED.length).filter(p=>p.id!=='arro').map(p => <Index key={p.id} project={p} view={() => view(p)} />)}</ul>
      </div>
    </div>
    {open && <Viewer project={open} close={()=>view(null)} />}
  </section>;
}
