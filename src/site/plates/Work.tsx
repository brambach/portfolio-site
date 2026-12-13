import { lazy, Suspense, useEffect, useRef, useState, type ComponentType, type PointerEvent } from 'react';
import { Arrow } from '../avenue/Chrome';
import { FEATURED } from '../avenue/copy';
import { finePointer, reduced } from '../avenue/feel';
import Pic from '../avenue/Pic';
import { WORK, workById, type Work as Project } from '../avenue/work';
import './work.css';

type Id = typeof FEATURED[number];
/* The four pieces shown whole. Each one's demo runs right here in the page, with example data, so the
   work is the picture. `say` is the line under the name and `note` says what the example is. */
const PIECES: Record<Id, { Demo: ComponentType; say: string; note: string }> = {
  'ai-teammate': { Demo: lazy(() => import('../avenue/demos/Teammate')), say: 'I took a prototype to production in three weeks. Approve an invoice by text, then change your mind.', note: 'An example bakery, with a decision to make.' },
  psyche: { Demo: lazy(() => import('../avenue/demos/Psyche')), say: 'A town of AI villagers. Pick a person and trace a decision back to the memory that shaped it.', note: 'A choice from the game’s history explorer.' },
  dervo: { Demo: lazy(() => import('../avenue/demos/Dervo')), say: 'A Mac app that ran Claude Code and Codex side by side and told me where they left off.', note: 'A handoff in an example project.' },
  trace: { Demo: lazy(() => import('../avenue/demos/Trace')), say: 'I kept telling my coding agent the same things. Trace finds the corrections I repeat and turns them into lines for CLAUDE.md.', note: 'A set of made up sessions.' },
};

/** A demo's stage. The demo itself is only fetched and started once the stage is nearly on screen. */
function Stage({ id, name }: { id: Id; name: string }) {
  const ref = useRef<HTMLDivElement>(null);
  const [near, setNear] = useState(false);
  const { Demo, note } = PIECES[id];
  useEffect(() => {
    if (typeof IntersectionObserver === 'undefined') { setNear(true); return; }
    const io = new IntersectionObserver(e => { if (e.some(x => x.isIntersecting)) { setNear(true); io.disconnect(); } }, { rootMargin: '60% 0px' });
    io.observe(ref.current!);
    return () => io.disconnect();
  }, []);
  return <figure className="pl-stage" data-arrive="">
    <div ref={ref} className="th-demo" role="group" aria-label={`${name}, a demo with example data`}>
      {near && <Suspense fallback={<p className="pl-wait">Opening {name}…</p>}><Demo /></Suspense>}
    </div>
    <figcaption>{note} It runs here in your browser. Nothing is sent anywhere.</figcaption>
  </figure>;
}

function Piece({ id }: { id: Id }) {
  const p = workById(id)!;
  return <article className="pl-piece" aria-labelledby={'title-' + id}>
    <header data-arrive="">
      <p className="pl-meta">{p.kind} <span aria-hidden="true">·</span> {p.status}</p>
      <h3 id={'title-' + id}><a href={p.href}><span data-handover-title={id}>{p.name}</span><Arrow /></a></h3>
      <p className="pl-say">{PIECES[id].say}</p>
      <a className="pl-read" href={p.href}>Read the story<Arrow dir="e" /></a>
    </header>
    <Stage id={id} name={p.name} />
  </article>;
}

function Viewer({ project, close }: { project: Project; close: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null);
  useEffect(() => { const el = dialog.current!; if (!el.open) el.showModal(); }, []);
  return <dialog ref={dialog} onClose={close} aria-labelledby="th-viewer-name" className="th-viewer" onClick={e => { if (e.target === e.currentTarget) dialog.current?.close(); }}>
    <div className="th-viewer-body">
      <div className="th-viewer-title">
        <div><h3 id="th-viewer-name">{project.name}</h3><p>{project.line}</p></div>
        <button type="button" aria-label="Close" onClick={() => dialog.current?.close()}>
          <svg viewBox="0 0 20 20" aria-hidden="true"><path d="m4 4 12 12M16 4 4 16" /></svg>
        </button>
      </div>
      <Pic src={project.img} alt={project.alt} sizes="(min-width:900px) 900px,100vw" />
    </div>
  </dialog>;
}

/** The rest of the work as a quiet list. With a mouse, the row under it stays lit and its picture trails the pointer. */
function More({ view }: { view: (p: Project) => void }) {
  const rest = WORK.slice(FEATURED.length);
  const peek = useRef<HTMLDivElement>(null);
  const [at, setAt] = useState(-1);
  const pos = useRef({ x: 0, y: 0, tx: 0, ty: 0, raf: 0 });
  const follow = (e: PointerEvent) => {
    if (!finePointer()) return;
    const p = pos.current; p.tx = e.clientX; p.ty = e.clientY;
    if (p.raf) return;
    const step = () => {
      const k = reduced() ? 1 : .16;
      p.x += (p.tx - p.x) * k; p.y += (p.ty - p.y) * k;
      if (peek.current) peek.current.style.transform = `translate3d(${p.x}px, ${p.y}px, 0)`;
      p.raf = Math.abs(p.tx - p.x) + Math.abs(p.ty - p.y) > .4 ? requestAnimationFrame(step) : 0;
    };
    p.raf = requestAnimationFrame(step);
  };
  useEffect(() => () => cancelAnimationFrame(pos.current.raf), []);
  const enter = (i: number) => (e: PointerEvent) => {
    if (!finePointer()) return;
    if (at < 0) { const p = pos.current; p.x = p.tx = e.clientX; p.y = p.ty = e.clientY; if (peek.current) peek.current.style.transform = `translate3d(${p.x}px, ${p.y}px, 0)`; }
    setAt(i);
  };
  return <div className="pl-more">
    <h3 className="pl-label" data-arrive="">More work</h3>
    <ul onPointerMove={follow} onPointerLeave={() => setAt(-1)}>
      {rest.map((p, i) => {
        const inner = <>
          <span className="pl-thumb"><Pic src={p.img} alt="" loading="lazy" sizes="64px" /></span>
          <span className="pl-name">{p.name}</span>
          <span className="pl-line">{p.line}</span>
          <span className="pl-state">{p.href ? p.status : 'preview'}</span>
          {p.href ? <Arrow /> : <span className="pl-plus" aria-hidden="true">+</span>}
        </>;
        return <li key={p.id} id={'more-' + p.id} data-arrive="" onPointerEnter={enter(i)}>
          {p.href ? <a href={p.href}>{inner}</a> : <button type="button" aria-haspopup="dialog" onClick={() => view(p)}>{inner}</button>}
        </li>;
      })}
    </ul>
    <div ref={peek} className={'pl-peek' + (at >= 0 ? ' on' : '')} aria-hidden="true">
      {rest.map((p, i) => <div key={p.id} className={i === at ? 'on' : ''}><Pic src={p.img} alt="" loading="lazy" sizes="340px" /></div>)}
    </div>
  </div>;
}

export default function Work() {
  const [open, view] = useState<Project | null>(null);
  return <section id="work" className="pl-work pl-wrap" aria-labelledby="pl-work">
    <h2 id="pl-work" className="pl-h2" data-arrive="">Selected <em>work</em></h2>
    {FEATURED.map(id => <Piece key={id} id={id} />)}
    <More view={view} />
    {open && <Viewer project={open} close={() => view(null)} />}
  </section>;
}
