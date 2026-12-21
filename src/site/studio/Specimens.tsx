import { platePath, projects, type Project } from './data';

function Dervo() {
  return <div className="st-inlay">
    <header><h2>Dervo</h2><span>Mac app</span></header>
    <div className="st-machined">
      <div><strong>Claude Code</strong><span>Picker UI</span>
        <span className="st-state">
          <svg aria-hidden="true" width="19" height="19" viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.6">
            <circle cx="10" cy="10" r="8"/><path d="m6.5 10 2.4 2.4L14 7.5"/>
          </svg>Done
        </span>
      </div>
      <div><strong>Codex</strong><span>Connector search</span>
        <span className="st-state">
          <svg aria-hidden="true" width="19" height="19" viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.6">
            <rect x="2" y="6" width="10" height="11" rx="2.5"/><path d="M8 4V3h7q3 0 3 3v7h-4"/>
          </svg>Handoff
        </span>
      </div>
    </div>
  </div>;
}

function Trace() {
  return <div className="st-inlay">
    <header><h2>Trace</h2><span>CLAUDE.md</span></header>
    <div className="st-diff">
      <code>- npx jest</code>
      <code>+ pnpm vitest run</code>
    </div>
  </div>;
}

function Teammate() {
  return <div className="st-inlay">
    <h2>AI Teammate</h2>
    <div className="st-deboss">
      <p>$1,200 <span>· due Friday</span></p>
      <p>Approved once · 30s undo</p>
    </div>
    <span className="st-tally">1,000+ PRs · 3 days</span>
  </div>;
}

function Psyche() {
  const [, file, alt] = projects.psyche.plates[0];
  return <>
    <div className="st-preview">
      <img className="st-poster" draggable={false} src={platePath('psyche',file)} alt={alt}/>
    </div>
    <div className="st-caption"><h2>Psyche</h2><span>AI simulation</span></div>
  </>;
}

export default function Specimens({ id }: { id: Project }) {
  switch (id) {
    case 'dervo': return <Dervo/>;
    case 'trace': return <Trace/>;
    case 'ai-teammate': return <Teammate/>;
    case 'psyche': return <Psyche/>;
  }
}
