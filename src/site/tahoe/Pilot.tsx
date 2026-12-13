import Teammate from '../avenue/demos/Teammate';

// The product itself replaces the old, non-interactive cover.
export default function Pilot() {
  return <section className="av-wrap pg-cover" aria-labelledby="th-invoice" id="invoice" tabIndex={-1}>
    <div className="pg-cover-in th-pilot" data-handover="ai-teammate">
      <div className="th-review">
        <p className="th-label">Interactive example · Fictional bakery</p>
        <h2 id="th-invoice">What does <em>“yes”</em> cover?</h2>
        <p>Pick a reply. Change the due date, hold the invoice or take it back. Nothing leaves this demo.</p>
      </div>
      <div className="th-demo"><Teammate /></div>
    </div>
  </section>;
}
