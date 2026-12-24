import { useState } from 'react';
import { Arrow } from '../avenue/Chrome';
import { NAME, SOCIAL, VELENIC } from '../avenue/copy';
import Pic from '../avenue/Pic';
import { WORK, workById, type Work as Project } from '../avenue/work';
import { labels, platePath, projects, type Project as FeaturedId } from '../studio/data';
import Benchmark from './Benchmark';
import { useLake } from './lake/useLake';
import Print from './Print';
import { BenchmarkMotion, CopyEmail, EMAIL } from './Shared';

export const SHORE_WORK = ['ai-teammate', 'dervo', 'psyche', 'trace'] as const;
export type ShoreProjectId = (typeof SHORE_WORK)[number];
export type ShoreView = 'motion' | ShoreProjectId | 'more' | 'about' | 'contact';

const REST: Project[] = WORK.slice(SHORE_WORK.length).filter(p => p.id !== 'arro');

const ACTION: Record<ShoreProjectId, string> = {
  'ai-teammate': 'Read the story',
  dervo: 'Inside Dervo',
  psyche: 'Explore Psyche',
  trace: 'Inside Trace',
};

const CLOSE_ICON = <svg viewBox="0 0 20 20" aria-hidden="true"><path d="m4 4 12 12M16 4 4 16" /></svg>;

function CloseButton({ onClose, label = 'Back to shore' }: { onClose: () => void; label?: string }) {
  return <button type="button" className="th-folio-close" aria-label={label} onClick={onClose}>
    {CLOSE_ICON}
  </button>;
}

/** Featured project folio: opens with the living GPU silkscreen print + UI artifact, and switches in place to the
 *  three real product plates without nested modals or page scrolling. */
function ProjectFolio({ id, onClose, onStep }: { id: ShoreProjectId; onClose: () => void; onStep: (dir: -1 | 1) => void }) {
  const project = projects[id as FeaturedId];
  const row = workById(id)!;
  // 0 = living silkscreen Print, 1..3 = real product plates from Monograph
  const [plate, setPlate] = useState(0);

  return <section className="th-folio th-folio-project" data-project={id} aria-labelledby={'folio-title-' + id} tabIndex={-1}>
    <div className="th-folio-tools">
      <div className="th-folio-step" role="group" aria-label="Switch project">
        <button type="button" className="th-step-btn" aria-label="Previous work" onClick={() => onStep(-1)}>
          <Arrow dir="w" />
        </button>
        <button type="button" className="th-step-btn" aria-label="Next work" onClick={() => onStep(1)}>
          <Arrow dir="e" />
        </button>
      </div>
      <CloseButton onClose={onClose} />
    </div>

    <div className="th-folio-spread">
      <div className="th-folio-stage">
        <div className="th-folio-frame">
          <div className="th-folio-view" data-active={plate === 0 || undefined} aria-hidden={plate !== 0}>
            <Print id={id} />
          </div>
          {project.plates.map(([, file, alt], i) => (
            <div key={file} className="th-folio-view th-folio-shot" data-active={plate === i + 1 || undefined} aria-hidden={plate !== i + 1}>
              <img src={platePath(id, file)} alt={alt} draggable={false} />
            </div>
          ))}
        </div>
        <div className="th-folio-tabs" role="group" aria-label={labels[id] + ' views'}>
          <button type="button" aria-pressed={plate === 0} onClick={() => setPlate(0)}>Print</button>
          {project.plates.map(([label], i) => (
            <button key={label} type="button" aria-pressed={plate === i + 1} onClick={() => setPlate(i + 1)}>{label}</button>
          ))}
        </div>
      </div>

      <div className="th-folio-essay">
        <p className="th-folio-kicker">{project.kind} · {row.year}</p>
        <h2 id={'folio-title-' + id} data-handover-title={id}>{row.name}</h2>
        <p className="th-folio-thesis">{project.thesis}</p>
        <p className="th-folio-summary">{project.summary}</p>
        <ul className="th-folio-facts" aria-label="Key facts">
          {project.facts.map(fact => <li key={fact}>{fact}</li>)}
        </ul>
        <div className="th-folio-actions">
          <a className="th-folio-primary" href={row.href}>
            {ACTION[id]} <Arrow dir="e" />
          </a>
          {project.links.map(([name, href]) => (
            <a key={name} className="th-folio-ext" href={href} target="_blank" rel="noreferrer">
              {name} <Arrow dir="ne" />
            </a>
          ))}
        </div>
      </div>
    </div>
  </section>;
}

/** Archive index for the other five builds: quiet borderless rows that dim siblings on hover, paired with one proof
 *  frame beside them. */
function MoreFolio({ initialId, onClose }: { initialId?: string; onClose: () => void }) {
  const start = Math.max(0, REST.findIndex(p => p.id === initialId));
  const [at, setAt] = useState(start);
  const active = REST[at] ?? REST[0];

  return <section className="th-folio th-folio-more" id="work-more" aria-labelledby="folio-more-title" tabIndex={-1}>
    <div className="th-folio-tools">
      <CloseButton onClose={onClose} />
    </div>
    <div className="th-more-grid">
      <div className="th-more-preview">
        <p className="th-folio-kicker">Archive · 5 builds</p>
        <h2 id="folio-more-title">More work</h2>
        <figure className="th-more-proof">
          <div className="th-more-img">
            {REST.map((p, i) => (
              <Pic key={p.id} src={p.img} alt={i === at ? p.alt : ''} sizes="(min-width: 900px) 460px, 90vw"
                data-handover={p.id} data-on={i === at || undefined} />
            ))}
          </div>
          <figcaption>
            <span className="th-more-cap-name">{active.name}</span>
            <span className="th-more-cap-status">{active.status}</span>
          </figcaption>
        </figure>
      </div>

      <ul className="th-more-list" aria-label="More projects">
        {REST.map((p, i) => {
          const row = <>
            <span className="th-more-name" data-handover-title={p.id}>{p.name}</span>
            <span className="th-more-line">{p.line}</span>
            <span className="th-more-go">{p.href ? <>Read <Arrow dir="e" /></> : p.status}</span>
          </>;
          return <li key={p.id} id={'more-' + p.id} data-current={i === at || undefined}
            onPointerEnter={() => setAt(i)} onFocus={() => setAt(i)}>
            {p.href
              ? <a href={p.href}>{row}</a>
              : <button type="button" aria-pressed={i === at} onClick={() => setAt(i)}>{row}</button>}
          </li>;
        })}
      </ul>
    </div>
  </section>;
}

/** About Bryce: concise bio, Sierra portrait, and direct links. */
function AboutFolio({ onClose, onContact }: { onClose: () => void; onContact: () => void }) {
  return <section className="th-folio th-folio-about" id="about" aria-labelledby="th-about" tabIndex={-1}>
    <div className="th-folio-tools">
      <CloseButton onClose={onClose} />
    </div>
    <div className="th-about-grid">
      <div className="th-about-copy">
        <p className="th-folio-kicker">Lake Tahoe · Irvine</p>
        <h2 id="th-about">About me</h2>
        <p className="th-about-lead">I like owning everything from the API to the words on the buttons.</p>
        <p>I’m a Founding Engineer at <BenchmarkMotion /> in Irvine. Lake Tahoe is home.</p>
        <p>I also started <a href={VELENIC.href} target="_blank" rel="noreferrer">Velenic</a> to build custom AI teammates for small teams.</p>
        <div className="th-about-links">
          <div className="th-about-mail">
            <a id="th-about-email" href={'mailto:' + EMAIL}>{EMAIL}</a>
            <CopyEmail targetId="th-about-email" />
          </div>
          <div className="th-about-social">
            {SOCIAL.map(s => <a key={s.href} href={s.href} target="_blank" rel="noreferrer">{s.label}</a>)}
            <button type="button" className="th-about-night" onClick={onContact}>Nightfall</button>
          </div>
        </div>
      </div>
      <figure className="th-portrait">
        <div className="th-ridge" aria-hidden="true" />
        <img src="/home/headshot.webp" alt={NAME} width="480" height="480" />
      </figure>
    </div>
  </section>;
}

/** Nightfall on Lake Tahoe: turns the sunset shore into midnight lake water for direct contact. */
export function NightContact({ onClose }: { onClose: () => void }) {
  const { root, canvas, print } = useLake('night');
  return <section ref={root} className="th-night-stage" id="contact" aria-labelledby="th-contact" tabIndex={-1}>
    <div className="th-night-bg" aria-hidden="true">
      <img ref={print} src="/tahoe/night.webp" alt="" />
      <canvas ref={canvas} className="th-lake" />
    </div>
    <div className="th-night-inner">
      <h2 className="av-vh" id="th-contact">Contact</h2>
      <p className="th-contact-title">Tell me what you’re building.</p>
      <div className="th-mail">
        <a id="th-email" href={'mailto:' + EMAIL}>{EMAIL}</a>
        <CopyEmail />
      </div>
      <div className="th-night-foot">
        <div className="th-signoff">{NAME} <span>Founding Engineer at <BenchmarkMotion /></span></div>
        <div className="th-night-links">
          <nav aria-label="Elsewhere">
            {SOCIAL.map(s => <a key={s.href} href={s.href} target="_blank" rel="noreferrer">{s.label}</a>)}
          </nav>
          <button type="button" className="th-daylight-btn" onClick={onClose}>Back to daylight</button>
        </div>
      </div>
    </div>
  </section>;
}

export default function Folio({
  view,
  moreId,
  onClose,
  onStep,
  onOpenContact,
}: {
  view: Exclude<ShoreView, 'contact'>;
  moreId?: string;
  onClose: () => void;
  onStep: (dir: -1 | 1) => void;
  onOpenContact: () => void;
}) {
  if (view === 'motion') {
    return <div className="th-folio th-folio-motion">
      <div className="th-folio-tools">
        <div className="th-folio-step" role="group" aria-label="Switch project">
          <button type="button" className="th-step-btn" aria-label="Previous work" onClick={() => onStep(-1)}>
            <Arrow dir="w" />
          </button>
          <button type="button" className="th-step-btn" aria-label="Next work" onClick={() => onStep(1)}>
            <Arrow dir="e" />
          </button>
        </div>
        <CloseButton onClose={onClose} />
      </div>
      <Benchmark embedded />
    </div>;
  }
  if (view === 'more') return <MoreFolio initialId={moreId} onClose={onClose} />;
  if (view === 'about') return <AboutFolio onClose={onClose} onContact={onOpenContact} />;
  return <ProjectFolio key={view} id={view} onClose={onClose} onStep={onStep} />;
}
