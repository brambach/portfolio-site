import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { Motion } from '../spring';
import { tick } from '../tick';
import { Again, instant, useScript, beat } from './kit';
import './demos.css';

/* The AI teammate, playable. The owner of a made up bakery is asked before an invoice goes out, and the visitor answers
   for them with one of three replies. On the right, under the hood, the teammate reads the reply as one of the five
   things a reply can be, binds the yes to this one invoice, and sends it with thirty seconds to take it back, the way
   the case study says it works. The same thread can be shown as a text thread or in Slack, because one agent sits
   behind every chat. The bakery, its customer and the exchange are made up; the rules are the real ones. */

type Reply = 'send' | 'edit' | 'hold';
type Phase = 'ask' | 'reading' | 'queued' | 'sent' | 'undone' | 'held';

const ASK = 'The Hayes wedding cake invoice is ready: $1,200, due on delivery. Want me to send it?';
const REPLIES: Record<Reply, { say: string; read: string; done: string }> = {
  send: { say: 'yeah send it', read: 'yes', done: 'Queued to send in 30 seconds.' },
  hold: { say: 'hold off for now', read: 'no', done: 'OK, holding it. Nothing went out.' },
  edit: { say: 'yeah but make it due Friday', read: 'yes, with an edit', done: 'Due Friday. Queued to send in 30 seconds.' },
};
/** What a reply can be read as. */
const READS = ['yes', 'yes, with an edit', 'a change', 'no', 'unrelated'];
const WINDOW = 30;

type Msg = { id: string; from: 'them' | 'me'; text: string; at?: string } | { id: string; ts: string } | { id: string; typing: true };

export default function Teammate() {
  const [channel, setChannel] = useState<'text' | 'team'>('text');
  const [reply, setReply] = useState<Reply | null>(null);
  const [phase, setPhase] = useState<Phase>('ask');
  const [lines, setLines] = useState(0);
  const [left, setLeft] = useState(WINDOW);
  const script = useScript();
  const clock = useRef(0);
  const controls = useRef<HTMLDivElement>(null);
  const engaged = useRef(false);
  useEffect(() => {
    if (engaged.current && phase !== 'reading' && (document.activeElement === document.body || controls.current?.contains(document.activeElement))) {
      controls.current?.querySelector('button')?.focus({preventScroll:true});
    }
  }, [phase]);

  useEffect(() => () => clearInterval(clock.current), []);
  // The window closes on its own.
  useEffect(() => {
    if (phase !== 'queued' || left > 0) return;
    clearInterval(clock.current);
    setPhase('sent');
  }, [phase, left]);

  const answer = (r: Reply) => {
    if (phase !== 'ask') return;
    tick('tick');
    setReply(r);
    setPhase('reading');
    script.play([
      [520, () => { setLines(1); tick('soft'); }],
      [620, () => { setLines(2); tick('soft'); }],
      [440, () => { setLines(3); tick('soft'); }],
      [520, () => {
        setPhase(r === 'hold' ? 'held' : 'queued');
        tick(r === 'hold' ? 'close' : 'detent');
        if (r === 'hold') return;
        beat('ai-teammate', 'flick');
        setLeft(WINDOW);
        clearInterval(clock.current);
        const end = Date.now() + WINDOW * 1000;
        clock.current = window.setInterval(() => setLeft(Math.max(0, Math.ceil((end-Date.now()) / 1000))), 250);
      }],
    ]);
  };

  const takeBack = () => {
    if (phase !== 'queued') return;
    clearInterval(clock.current);
    tick('close');
    beat('ai-teammate', 'flick');
    setPhase('undone');
  };

  const again = () => {
    script.stop();
    clearInterval(clock.current);
    tick('soft');
    setReply(null);
    setPhase('ask');
    setLines(0);
    setLeft(WINDOW);
  };

  const r = reply ? REPLIES[reply] : null;
  const msgs: Msg[] = [{ id: 'd1', ts: 'Today 7:42 AM' }, { id: 'ask', from: 'them', text: ASK, at: '7:42 AM' }];
  if (r) msgs.push({ id: 'd2', ts: '10:15 AM' }, { id: 'reply', from: 'me', text: r.say, at: '10:15 AM' });
  if (phase === 'reading') msgs.push({ id: 'typing', typing: true });
  if (r && phase !== 'reading' && phase !== 'ask') msgs.push({ id: 'done', from: 'them', text: phase === 'sent' ? ('Sent to Dana Hayes. Due ' + (reply==='edit' ? 'Friday.' : 'on delivery.')) : r.done, at: '10:15 AM' });
  if (phase === 'undone') msgs.push({ id: 'back', from: 'me', text: 'take it back', at: '10:15 AM' }, { id: 'gone', from: 'them', text: 'Canceled before sending. Nothing went out.', at: '10:15 AM' });

  return <div className={`dm tm tm-${channel}`}>
    <div className="tm-phone">
      <div className="tm-head">
        <Seg value={channel} onChange={v => { if (v !== channel) { tick('tick'); setChannel(v); } }} />
        <p className="tm-who">{channel === 'text' ? <><span className="tm-av" aria-hidden="true">T</span>teammate</> : '# honeycomb'}</p>
      </div>
      <Thread msgs={msgs} />
      <div className="tm-chips" ref={controls} onClickCapture={()=>{engaged.current=true}}>
        {phase === 'ask' || phase === 'reading'
          ? (Object.keys(REPLIES) as Reply[]).map(k => <button key={k} type="button" className="dm-chip" disabled={phase !== 'ask'} onClick={() => answer(k)}>{REPLIES[k].say}</button>)
          : phase === 'queued'
            ? <button type="button" className="dm-chip dm-chip-ink" onClick={takeBack}><Ring left={left} />Take it back<span className="dm-secs">{left}s</span></button>
            : <button type="button" className="dm-chip" onClick={again}><Again />Start over</button>}
      </div>
    </div>

    <div className="tm-hood">
      <p className="dm-label">Under the hood</p>
      <ol className="tm-lines">
        <li className="on">
          <span className="k">ask</span>
          <span className="v">invoice · Hayes wedding cake · $1,200<span className="s">{r ? 'answered' : 'waiting for a yes from the owner'}</span></span>
        </li>
        <li className={lines >= 1 ? 'on' : undefined}>
          <span className="k">read</span>
          <span className="v">“{r?.say ?? REPLIES.edit.say}”
            <span className="tm-reads" aria-label={r ? `Read as ${r.read}` : undefined}>{READS.map(x => <i key={x} className={r && lines >= 1 && x === r.read ? 'lit' : undefined}>{x}</i>)}</span>
          </span>
        </li>
        <li className={lines >= 2 ? 'on' : undefined}>
          <span className="k">bound</span>
          <span className="v">{reply === 'hold' ? 'this invoice stays a draft' : 'this invoice only'}<span className="s">single use · logged</span></span>
        </li>
        <li className={lines >= 3 ? 'on' : undefined}>
          <span className="k">{phase === 'undone' ? 'canceled' : phase === 'sent' ? 'sent' : phase === 'held' ? 'draft' : 'queue'}</span>
          {reply === 'hold'
            ? <span className="v">nothing sent<span className="s">still a draft</span></span>
            : <span className="v">to Dana Hayes · $1,200<span className="s">due {reply === 'edit' ? 'Friday' : 'on delivery'}</span></span>}
        </li>
        <li className={phase === 'queued' || phase === 'sent' || phase === 'undone' ? 'on' : undefined}>
          <span className="k">undo</span>
          <span className="v">
            {phase === 'undone' ? 'canceled before sending' : phase === 'sent' ? 'window closed · sent' : `${left}s to take it back`}
            <span className={`tm-bar${phase === 'queued' ? ' run' : ''}`} style={{ ['--left' as string]: left / WINDOW }}><i /></span>
          </span>
        </li>
      </ol>
    </div>
  </div>;
}

/** Text or Slack. The thumb slides on the snappy spring and keeps its speed if the choice changes mid-slide. */
function Seg({ value, onChange }: { value: 'text' | 'team'; onChange: (v: 'text' | 'team') => void }) {
  const thumb = useRef<HTMLElement>(null), motion = useRef<Motion | null>(null);
  useEffect(() => {
    const el = thumb.current;
    if (!el) return;
    motion.current = new Motion(0, 'snappy', v => { el.style.transform = `translate3d(${(v * 100).toFixed(2)}%, 0, 0)`; });
    return () => motion.current?.stop();
  }, []);
  useEffect(() => { motion.current?.to(value === 'text' ? 0 : 1); }, [value]);
  return <div className="dm-seg" role="group" aria-label="Where the owner answers">
    <i className="dm-seg-thumb" ref={thumb} aria-hidden="true" />
    <button type="button" aria-pressed={value === 'text'} onClick={() => onChange('text')}>Text</button>
    <button type="button" aria-pressed={value === 'team'} onClick={() => onChange('team')}>Slack</button>
  </div>;
}

/** The thread, newest at the bottom. When something new comes in, the older messages are pushed up on a spring
 *  instead of jumping. */
function Thread({ msgs }: { msgs: Msg[] }) {
  const col = useRef<HTMLDivElement>(null), motion = useRef<Motion | null>(null), was = useRef(0);
  useEffect(() => {
    const el = col.current;
    if (!el) return;
    motion.current = new Motion(0, 'snappy', v => { el.style.transform = v ? `translate3d(0, ${v.toFixed(2)}px, 0)` : ''; });
    was.current = el.offsetHeight;
    return () => motion.current?.stop();
  }, []);
  useLayoutEffect(() => {
    const el = col.current, m = motion.current;
    if (!el || !m) return;
    const h = el.offsetHeight, d = h - was.current;
    was.current = h;
    if (!d || instant()) return;
    // The column grows upward from the bottom: hold it where it was, then let it rise into place.
    m.jump(m.value + d);
    m.to(0);
  }, [msgs.length]);
  return <div className="tm-thread" role="log" aria-label="Sample messages" aria-live="polite" aria-relevant="additions text">
    <div className="tm-col" ref={col}>
      {msgs.map(m => 'ts' in m
        ? <p key={m.id} className="tm-ts">{m.ts}</p>
        : 'typing' in m
          ? <div key={m.id} className="tm-m them tm-typing" aria-label="The teammate is writing"><span className="tm-av">T</span><div className="tm-b"><i /><i /><i /></div></div>
          : <div key={m.id} className={`tm-m ${m.from}`}>
            <span className="tm-av" aria-hidden="true">{m.from === 'me' ? 'Y' : 'T'}</span>
            <div className="tm-b"><p className="tm-n">{m.from === 'me' ? 'You' : 'teammate'}<time>{m.at}</time></p><p className="tm-t">{m.text}</p></div>
          </div>)}
    </div>
  </div>;
}

/** The seconds left to take it back, as a ring that empties. */
function Ring({ left }: { left: number }) {
  return <svg className="dm-ring" viewBox="0 0 20 20" aria-hidden="true">
    <circle cx="10" cy="10" r="8" pathLength="1" />
    <circle className="run" cx="10" cy="10" r="8" pathLength="1" style={{ strokeDashoffset: 1 - left / WINDOW }} />
  </svg>;
}
