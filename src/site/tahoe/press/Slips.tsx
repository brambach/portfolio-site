import { tick } from '../../avenue/tick';
import type { Print } from './press';
import './slips.css';

/* What each project does, laid on its print: one small thing that happens once, when the print is done, and then stays
   the way it ended. The examples are the ones on the projects' own pages. The bakery, the threads and the sessions are
   made up; the town's story is one real choice from Psyche. */

function Invoice() {
  return <div className="sl sl-invoice" role="img"
    aria-label="Example with a made up bakery. The owner texts “yeah but make it due Friday”. The $1,200 invoice changes from due on delivery to due Friday and is stamped yes, for this invoice only.">
    <div aria-hidden="true">
      <div className="sl-paper">
        <p className="sl-top"><span>Invoice</span><span>Honeycomb Bakery</span></p>
        <p className="sl-sum">$1,200</p>
        <p className="sl-for">Hayes wedding cake</p>
        <p className="sl-due"><span>Due</span> <s>on delivery</s> <em>Friday</em></p>
        <p className="sl-foot">Sends in 30 seconds <u>Undo</u></p>
        <div className="sl-stamp" onAnimationEnd={() => tick('detent')}><b>Yes</b><span>this invoice only</span></div>
      </div>
      <p className="sl-text">yeah but make it due Friday</p>
    </div>
  </div>;
}

const NIGHT = [
  ['Picker UI', 'Claude Code finished it at 1:58', 'Done'],
  ['Connector search', 'Claude hit its limit, so Codex took over', 'Done'],
  ['Ideas storage', 'Wants your review', 'You'],
] as const;

function Night() {
  return <div className="sl sl-mac" role="img"
    aria-label="Example of Dervo in the morning. Picker UI: Claude Code finished it at 1:58. Connector search: Claude hit its limit, so Codex took over and finished. Ideas storage wants your review.">
    <div aria-hidden="true">
      <p className="sl-bar"><i /><i /><i /><span>Dervo</span></p>
      <p className="sl-hello">While you were away</p>
      <ol>{NIGHT.map(([name, note, state]) => <li key={name} data-you={state === 'You' || undefined}>
        <svg viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">
          <circle cx="10" cy="10" r="7.6" />{state === 'You' ? <path d="M10 6v4.6M10 13.6v.1" /> : <path d="m6.6 10.2 2.4 2.4 4.5-5" />}
        </svg>
        <p><b>{name}</b><span>{note}</span></p>
      </li>)}</ol>
    </div>
  </div>;
}

/** Windows of the village, on the plate's own 768 by 512, from this summer back to where it started. */
const WALK = {
  wide: { line: 'M602 427C574 360 492 338 444 379C392 424 300 392 220 462', at: [[602, 427], [444, 379], [220, 462]] },
  tall: { line: 'M602 427C592 380 556 366 520 466C500 446 440 372 398 418', at: [[602, 427], [520, 466], [398, 418]] },
} as const;

/** The thread sits on the plate itself, so it stays on its windows however the sheet is cropped. */
export function Walk() {
  return <>{(['wide', 'tall'] as const).map(shape => <svg key={shape} className={`sl-walk ${shape}`} viewBox="0 0 768 512" aria-hidden="true">
    <path className="glow" d={WALK[shape].line} pathLength="1" />
    <path d={WALK[shape].line} pathLength="1" />
    {WALK[shape].at.map(([x, y], i) => <g key={i} transform={`translate(${x} ${y})`}><circle className="ring" r="8.5" /><circle r="2.4" /></g>)}
  </svg>)}</>;
}

function Town() {
  return <div className="sl sl-town" role="img"
    aria-label="One real choice, walked back. In the summer of year 16 Rhys tells Nell the whole story. Before that, Vik had told him Finn was good to Colm. It began 21 years earlier, when he came to believe that when food runs short, people look after their own.">
    <ol aria-hidden="true">
      <li><span>Rhys, year 16</span>Tell the whole story</li>
      <li><span>Something Vik told him</span>“Finn has been good to Colm”</li>
      <li><span>21 years earlier</span>“When food runs short, people look after their own”</li>
    </ol>
  </div>;
}

const TOLD = [
  ['Sat', 'we use vitest. run ', 'pnpm vitest run', ' instead'],
  ['Tue', 'no watch mode. use ', 'pnpm vitest run', ''],
  ['Fri', 'no, ', 'pnpm vitest run', ''],
] as const;

function Again() {
  return <div className="sl sl-again" role="img"
    aria-label="Example with made up sessions. On Saturday, Tuesday and Friday the agent was told to use pnpm vitest run. Trace writes one line in CLAUDE.md: Run tests with pnpm vitest run.">
    <div aria-hidden="true">
      <ol>{TOLD.map(([day, before, same, after]) => <li key={day}><span>{day}</span><p>{before}<mark>{same}<svg viewBox="0 0 100 6" preserveAspectRatio="none"><path d="M1 4C18 1.6 40 5.2 62 2.8S88 3.4 99 2.4" pathLength="1" /></svg></mark>{after}</p></li>)}</ol>
      <p className="sl-line"><span>CLAUDE.md</span><code><i>+</i> Run tests with <b>pnpm vitest run</b>.</code></p>
    </div>
  </div>;
}

export default function Slip({ id }: { id: Print }) {
  switch (id) {
    case 'ai-teammate': return <Invoice />;
    case 'dervo': return <Night />;
    case 'psyche': return <Town />;
    case 'trace': return <Again />;
  }
}
