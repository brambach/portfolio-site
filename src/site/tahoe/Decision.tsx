import { useState } from 'react';
import { tick } from '../avenue/tick';
import './decision.css';

// This is the actual decision, not a simulated benchmark. No invented pass rates.
export default function Decision() {
  const [answer, set] = useState<'route' | 'hold' | 'test' | null>(null);
  const choose = (next:typeof answer) => {
    tick(next ? 'detent' : 'soft');
    set(next);
  };
  const reveal = answer !== null;
  const done = reveal && answer !== 'test';
  return <div className="th-decision">
    <h3 id="t-restraint">Would you <em>ship it?</em></h3>
    <p>To cut our biggest cost, I tested a router that sent easier jobs to a cheaper model. Would you trust it to email a customer?</p>
    <dl className="th-checks" aria-label="Router trade-off">
      <div><dt>Cost per request</dt><dd>Lower</dd></div>
      <div><dt>Task quality</dt><dd>Held up</dd></div>
      <div><dt>Privacy tests</dt><dd aria-live="polite" data-unveiled={reveal}>{reveal ? 'More failures' : 'Not shown yet'}</dd></div>
    </dl>
    <div className="th-picks" role="group" aria-label="Choose a release decision">
      <button type="button" aria-pressed={answer === 'route'} onClick={()=>choose('route')}>Ship it</button>
      <button type="button" aria-pressed={answer === 'hold'} onClick={()=>choose('hold')}>Hold it</button>
      {done ? <button type="button" onClick={()=>choose(null)}>Start over</button> :
        <button type="button" aria-pressed={answer === 'test'} onClick={()=>choose('test')}>Check privacy</button>}
    </div>
    <div className="th-result" aria-live="polite" aria-atomic="true">
      <p key={String(answer)}>{done ? <><strong>{answer === 'hold' ? 'I held it too.' : 'I held it back.'}</strong> The router failed more privacy tests. I kept it off and moved only simple scheduled jobs to the smaller model.</> :
        answer === 'test' ? <>The cheaper setup failed more privacy simulations. <strong>What would you ship now?</strong></> :
        <>Pick a response to see the last test result and what I shipped.</>}</p>
    </div>
  </div>;
}
