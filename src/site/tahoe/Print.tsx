import type { ReactNode } from 'react';
import { platePath, projects, type Project } from '../studio/data';
import Specimens from '../studio/Specimens';
import Pic from '../avenue/Pic';
import './prints.css';

function Plate({id}: {id: Project}) {
  if (id === 'dervo') return <img draggable={false} loading="lazy" width={2880} height={2000} src="/projects/dervo/decision.png"
    alt="Dervo pauses work on a Mac app to ask whether to accept a new visual baseline." />;
  if (id === 'psyche') {
    const [,file,alt] = projects.psyche.plates[0];
    return <Pic draggable={false} loading="lazy" src={platePath(id,file)} alt={alt}
      sizes="(min-width: 930px) 690px, (min-width: 640px) 620px, 100vw"/>;
  }
  return <div role="img" aria-label={id === 'trace'
    ? 'Trace saves a correction to CLAUDE.md, replacing npx jest with pnpm vitest run.'
    : 'A single approval for a $1,200 invoice due Friday with 30 seconds to undo.'}>
    <div aria-hidden="true"><Specimens id={id}/></div>
  </div>;
}

export default function Print({ id, children }: { id: Project; children: ReactNode }) {
  return <div className="th-jacket">
    <div className="th-art" data-scene={id} data-handover={id}>
      <div className="th-mat"><Plate id={id}/></div>
    </div>
    {children}
  </div>;
}
