import { useEffect, useState } from 'react';
import { tick } from '../tick';
import { Again, beat as demoBeat, code, instant, useScript, useSeen } from './kit';
import './demos.css';

/* Trace, playable. Three sessions from Trace's own public demo (made up, in a made up budgeting app called ledger),
   each with the moment the agent was told how to run the tests. Trace counts the same correction across sessions and
   drafts the one line for CLAUDE.md. Apply writes it as a local edit, and the next session shows whether it held; Open
   PR shows the commit and the pull request Trace opens from a throwaway worktree. Every line here is the one Trace
   writes (packages/coach in its repo). */

const SESSIONS = [
  { day: 'Sat, Oct 24', title: 'Fix rounding in split transactions', ran: 'npx jest src/budget', said: 'we use vitest. run `pnpm vitest run` instead' },
  { day: 'Tue, Oct 27', title: 'Recurring transactions detector', ran: 'pnpm test --watch', cut: true, said: 'no watch mode. use `pnpm vitest run`' },
  { day: 'Fri, Oct 30', title: 'Export a year as a tax summary', ran: 'npx vitest', said: 'no, `pnpm vitest run`' },
];
const LINE = 'Run tests with `pnpm vitest run`.';

type Done = 'none' | 'local' | 'pr';

const Code = ({ s }: { s: string }) => <>{code(s).map((p, i) => ('code' in p ? <code key={i}>{p.code}</code> : <span key={i}>{p.text}</span>))}</>;

export default function Trace() {
  // How far the read has got: each session takes two beats (what it ran, then what you said).
  const [beat, setBeat] = useState(() => (instant() ? 6 : 0));
  const [done, setDone] = useState<Done>('none');
  const [held, setHeld] = useState(false);
  const [box, seen] = useSeen<HTMLDivElement>(0.5);
  const script = useScript();

  const read = () => {
    setDone('none');
    setHeld(false);
    setBeat(0);
    script.play(SESSIONS.flatMap((_, j) => [
      [j ? 520 : 260, () => setBeat(j * 2 + 1)],
      [560, () => { setBeat(j * 2 + 2); tick('tick'); }],
    ] as [number, () => void][]));
  };
  useEffect(() => { if (seen && !instant()) read(); }, [seen]);

  const found = Math.floor(beat / 2);
  const ready = found === SESSIONS.length;
  const apply = (how: Done) => {
    if (!ready || done !== 'none') return;
    tick('detent');
    setDone(how);
    if (how === 'local') script.play([[1100, () => { setHeld(true); tick('soft'); demoBeat('trace', 'double'); }]]);
  };

  return <div className="dm tr" ref={box}>
    <div className="tr-log" aria-label="Sessions Trace read">
      <p className="tr-path"><span>~/.claude/projects/ledger</span><span>{SESSIONS.length} sessions · Claude Code</span></p>
      <ol>
        {SESSIONS.map((s, j) => <li key={j} className={beat > j * 2 ? 'on' : undefined}>
          <p className="tr-day">{s.day} · {s.title}</p>
          <p className="tr-ran"><span className="k">Bash</span><code>{s.ran}</code>{s.cut && <span className="tr-cut">interrupted</span>}</p>
          <p className={`tr-said${beat > j * 2 + 1 ? ' on' : ''}`}><span className="k">you</span><span className="q"><Code s={s.said} /><i aria-hidden="true" /></span></p>
        </li>)}
        <li className={`tr-next${held ? ' on' : ''}`} aria-hidden={!held}>
          <p className="tr-day">Next session</p>
          <p className="tr-ran"><span className="k">Bash</span><code>pnpm vitest run</code><span className="tr-ok">no correction</span></p>
        </li>
      </ol>
    </div>

    <div className={`tr-card${ready ? ' ready' : ''}`} aria-live="polite">
      <p className="dm-label">{ready ? 'Trace drafted a fix' : 'Reading sessions'}</p>
      <p className="tr-h">How to run tests</p>
      <p className="tr-n">
        <span className="tr-tally" aria-hidden="true">{SESSIONS.map((_, j) => <i key={j} className={found > j ? 'on' : undefined} />)}</span>
        You said it <b className="dm-num">{found}</b> {found === 1 ? 'time' : 'times'} in <b className="dm-num">{found}</b> {found === 1 ? 'session' : 'sessions'}.
      </p>
      <div className="tr-out">
        <div className={`tr-pane draft${done === 'none' ? ' on' : ''}`} aria-hidden={done !== 'none'}>
          <p className="tr-line"><Code s={LINE} /></p>
          <div className="tr-btns">
            <button type="button" className="dm-chip dm-chip-ink" disabled={!ready || done !== 'none'} onClick={() => apply('local')}>Apply</button>
            <button type="button" className="dm-chip" disabled={!ready || done !== 'none'} onClick={() => apply('pr')}>Open PR</button>
          </div>
        </div>
        <div className={`tr-pane diff${done === 'local' ? ' on' : ''}`} aria-hidden={done !== 'local'}>
          <p className="tr-file">CLAUDE.md <span>local edit</span></p>
          <pre className="tr-diff"><span className="add">+ ## Notes from Trace</span><span className="add">+</span><span className="add">+ - <Code s={LINE} /></span></pre>
          <p className={`tr-held${held ? ' on' : ''}`}>{held ? 'It held. The next session ran the right command.' : 'Watching the next session'}</p>
        </div>
        <div className={`tr-pane diff${done === 'pr' ? ' on' : ''}`} aria-hidden={done !== 'pr'}>
          <p className="tr-file">From a throwaway worktree <span>your checkout untouched</span></p>
          <pre className="tr-diff"><span><b>commit</b> docs: add a CLAUDE.md note from Trace</span><span><b>pr</b> CLAUDE.md: How to run tests</span><span className="mute">You corrected the agent on this 3 times across 3 sessions.</span></pre>
        </div>
      </div>
      {done !== 'none' && <button type="button" className="tr-again" onClick={() => { tick('soft'); read(); }}><Again />Read again</button>}
    </div>
  </div>;
}
