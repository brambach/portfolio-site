import type { PointerEvent, ReactNode } from 'react';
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
  dervo: <div className="th-mac">
    <div><i/><i/><i/>Dervo</div>
    <strong>While you were away</strong>
    <span><b>✳</b> Picker UI <small>Claude Code</small></span>
    <span><b>◈</b> Connector search <small>Codex</small></span>
  </div>,
  trace: <div className="th-trace">
    <small><i/> CLAUDE.md</small>
    <span>3 corrections → 1 rule</span>
    <code>+ Run tests with <b>pnpm vitest run</b>.<i/></code>
  </div>,
};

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
    <div className="th-art" data-scene={id} data-handover={id} aria-hidden={id !== 'ai-teammate'}>
      <div className="th-scenery" />
      <div className="th-stage">{conversations[id]}</div>
    </div>
    {children}
  </div>;
}
