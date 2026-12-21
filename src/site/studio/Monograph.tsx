import { useState } from 'react';
import { labels, platePath, projects, type Project } from './data';

export default function Monograph({ id }: { id: Project }) {
  const project = projects[id];
  const [selected, select] = useState(0);

  return <div className="st-spread">
    <figure className="st-folio">
      <div className="st-plates">
        {project.plates.map(([, file, alt], i) =>
          <img key={file} src={platePath(id,file)} alt={alt} draggable={false} aria-hidden={selected !== i}/>
        )}
      </div>
      <figcaption aria-label={labels[id]+' plates'} role="group">
        {project.plates.map(([label], i) =>
          <button key={label} type="button" aria-pressed={selected === i} onClick={() => select(i)}>{label}</button>
        )}
      </figcaption>
    </figure>
    <div className="st-essay">
      <p className="st-imprint">{project.kind} · 2026</p>
      <h2>{labels[id]}</h2>
      <p className="st-thesis">{project.thesis}</p>
      <p className="st-summary">{project.summary}</p>
      <ul aria-label="Key facts">{project.facts.map(fact => <li key={fact}>{fact}</li>)}</ul>
      <div className="st-references">
        <a href={'/projects/'+id}>Read the story ↗</a>
        {project.links.map(([name, href]) => <a key={name} href={href}>{name} ↗</a>)}
      </div>
    </div>
  </div>;
}
