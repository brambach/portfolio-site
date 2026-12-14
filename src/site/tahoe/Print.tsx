import { useRef, useState, type PointerEvent, type ReactNode } from 'react';
import Pic from '../avenue/Pic';
import { FEATURED } from '../avenue/copy';
import { reduced } from '../avenue/feel';
import './prints.css';

const conversations = {
  'ai-teammate': <div className="th-chat" role="group" aria-label="Sample conversation at a fictional bakery">
    <span>The $1,200 wedding cake invoice is due on delivery. Send it?</span>
    <span>yeah but make it due Friday</span>
    <span>Due Friday. Sending in 30 seconds.</span>
  </div>,
  psyche: <div className="th-mind">
    <small><i/> Rhys · Summer, year 16</small>
    <strong>Tell the whole story</strong>
    <svg viewBox="0 0 300 38">
      <path d="M5 29H64Q85 29 110 18T154 8H294M5 8H42Q60 8 83 20T133 30H294"/>
      <path className="th-thread" pathLength="1" d="M5 29H64Q85 29 110 18T154 8H294"/>
      <circle cx="13" cy="29" r="4"/><circle cx="64" cy="29" r="4"/><circle cx="151" cy="8" r="4"/>
      <circle cx="194" cy="8" r="4"/><circle cx="283" cy="8" r="5"/>
    </svg>
  </div>,
  dervo: <Dervo/>,
  trace: <div className="th-trace">
    <small><i/> CLAUDE.md</small>
    <span>3 corrections → 1 rule</span>
    <code>+ Run tests with <b>pnpm vitest run</b>.<i/></code>
  </div>,
};

function Dervo() {
  const [screen, setScreen] = useState<'home'|'thread'>('home');
  const viewer = useRef<HTMLDialogElement>(null);
  const home = screen === 'home';
  return <>
    <div className="th-finder">
      <div><i/><i/><i/>Dervo</div>
      <button className="th-enlarge" type="button" aria-label="Enlarge Dervo screenshot"
        aria-haspopup="dialog" onClick={() => viewer.current?.showModal()}>
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true">
          <path d="M14 4h6v6m-6 0 6-6M4 14v6h6m-6 0 6-6"/>
        </svg>
      </button>
      <div key={screen} className="th-summary">
        <strong>{home ? 'While you were away' : 'Ideas storage'}</strong>
        <span>{home ? 'Ideas storage' : '44 backend tests'} <small>{home ? 'Needs review' : 'Passed'}</small></span>
        <span>{home ? 'Live board' : 'Frontend'} <small>{home ? 'Checks passed' : 'Not checked'}</small></span>
      </div>
    </div>
    <dialog className="th-viewer" ref={viewer} aria-label="Dervo screenshot"
      onClick={e => { if (e.target === e.currentTarget) viewer.current?.close(); }}>
      <div className="th-viewer-title">
        <h3>Dervo · {home ? 'Catch up' : 'Thread report'}</h3>
        <button type="button" aria-label="Close" onClick={() => viewer.current?.close()}>
          <svg viewBox="0 0 20 20" aria-hidden="true"><path d="m4 4 12 12M16 4 4 16"/></svg>
        </button>
      </div>
      <Pic src={'/cobalt/dervo-'+screen+'.jpg'} alt={home ? 'Catch up in Dervo, with project updates and a decision waiting.' : 'A Dervo thread with changes, checks and follow-up work.'} loading="lazy" sizes="(min-width:950px) 950px, 100vw"/>
    </dialog>
    <div className="th-screens" role="group" aria-label="Dervo example screens">
      <button type="button" aria-pressed={screen==='home'} onClick={()=>setScreen('home')}>Catch up</button>
      <button type="button" aria-pressed={screen==='thread'} onClick={()=>setScreen('thread')}>Thread report</button>
    </div>
  </>;
}

function tilt(e: PointerEvent<HTMLDivElement>) {
  if (e.pointerType !== 'mouse' || reduced()) return;
  const node = e.currentTarget;
  const {left,top,width,height} = node.getBoundingClientRect();
  node.style.setProperty('--mx', String((e.clientX-left)/width - .5));
  node.style.setProperty('--my', String((e.clientY-top)/height - .5));
}

export default function Print({id,children}: {id:typeof FEATURED[number];children:ReactNode}) {
  return <div className="th-jacket"
    onPointerMove={tilt} onPointerLeave={e=>{
      e.currentTarget.style.removeProperty('--mx');
      e.currentTarget.style.removeProperty('--my');
    }}>
    <div className="th-art" data-scene={id} data-handover={id} aria-hidden={id === 'psyche' || id === 'trace'}>
      <div className="th-scenery" />
      <div className="th-stage">{conversations[id]}</div>
    </div>
    {children}
  </div>;
}
