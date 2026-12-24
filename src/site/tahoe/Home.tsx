import { useCallback, useEffect, useRef, useState } from 'react';
import { useAvenuePage } from '../avenue/Chrome';
import { NAME, VELENIC } from '../avenue/copy';
import { tick } from '../avenue/tick';
import Folio, { NightContact, SHORE_WORK, type ShoreProjectId, type ShoreView } from './Folio';
import { sendShoreRipple } from './lake/impulse';
import { useShore } from './lake/useShore';
import { BenchmarkMotion, CopyEmail, EMAIL, Monogram, Sound } from './Shared';
import { mountSoundscape } from './soundscape';
import './shore-home.css';

type DockItem = { id: Exclude<ShoreView, 'about' | 'contact'>; label: string; u: number };

const DOCK: readonly DockItem[] = [
  { id: 'motion', label: 'Benchmark Motion', u: 0.14 },
  { id: 'ai-teammate', label: 'AI teammate', u: 0.30 },
  { id: 'dervo', label: 'Dervo', u: 0.43 },
  { id: 'psyche', label: 'Psyche', u: 0.54 },
  { id: 'trace', label: 'Trace', u: 0.65 },
  { id: 'more', label: 'More', u: 0.75 },
];

const SEQUENCE: readonly DockItem['id'][] = DOCK.map(d => d.id);
const FEATURED_SET = new Set<string>(SHORE_WORK);
const MORE_SET = new Set(['receipts', 'tastepack', 'easeprint', 'dryline', 'comehome']);

function viewFromHash(hash: string): ShoreView | null {
  const clean = hash.replace(/^#/, '').toLowerCase();
  if (clean === 'motion') return 'motion';
  if (clean === 'work') return 'ai-teammate';
  if (clean === 'about') return 'about';
  if (clean === 'contact') return 'contact';
  if (clean === 'more') return 'more';
  if (FEATURED_SET.has(clean)) return clean as ShoreProjectId;
  return null;
}

export default function Home() {
  useAvenuePage(NAME);
  const { root, canvas } = useShore();
  const [view, setView] = useState<ShoreView | null>(() =>
    typeof window === 'undefined' ? null : viewFromHash(window.location.hash),
  );
  const [moreId, setMoreId] = useState<string | undefined>(undefined);
  const opener = useRef<HTMLElement | null>(null);
  const stageRef = useRef<HTMLDivElement>(null);
  const hoverAt = useRef(0);

  useEffect(() => mountSoundscape(), []);

  // Return from a project case study (`All work` -> `/#work`) opens the exact project you came from.
  useEffect(() => {
    const onLand = (event: Event) => {
      const detail = (event as CustomEvent<{ id?: string | null; hash?: string }>).detail;
      if (!detail) return;
      if (detail.id && FEATURED_SET.has(detail.id)) {
        event.preventDefault();
        setView(detail.id as ShoreProjectId);
      } else if (detail.id && MORE_SET.has(detail.id)) {
        event.preventDefault();
        setMoreId(detail.id);
        setView('more');
      } else if (detail.hash) {
        const next = viewFromHash(detail.hash);
        if (next) {
          event.preventDefault();
          setView(next);
        }
      }
    };
    const onHash = () => setView(viewFromHash(window.location.hash));
    window.addEventListener('site:land', onLand);
    window.addEventListener('hashchange', onHash);
    return () => {
      window.removeEventListener('site:land', onLand);
      window.removeEventListener('hashchange', onHash);
    };
  }, []);

  const close = useCallback((restoreFocus = false) => {
    setView(null);
    if (window.location.hash) {
      history.replaceState(history.state, '', window.location.pathname + window.location.search);
    }
    if (restoreFocus) {
      requestAnimationFrame(() => opener.current?.focus({ preventScroll: true }));
    }
  }, []);

  const open = useCallback((next: ShoreView, trigger?: HTMLElement | null, rippleU?: number) => {
    if (trigger) opener.current = trigger;
    if (next === view) {
      close(false);
      return;
    }
    if (rippleU !== undefined) sendShoreRipple(rippleU, 0.78, 0.68);
    tick('detent');
    setView(next);
  }, [close, view]);

  const step = useCallback((dir: -1 | 1) => {
    setView(current => {
      const i = current ? SEQUENCE.indexOf(current as DockItem['id']) : -1;
      const next = SEQUENCE[(i + dir + SEQUENCE.length) % SEQUENCE.length];
      const item = DOCK.find(d => d.id === next);
      if (item) sendShoreRipple(item.u, 0.78, 0.55);
      return next;
    });
  }, []);

  // Keyboard navigation: Escape returns to the calm lake; Left/Right step between work folios.
  useEffect(() => {
    if (!view) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        close(true);
        return;
      }
      if (view === 'about' || view === 'contact') return;
      if (e.target instanceof Element && (e.target.tagName === 'INPUT' || e.target.closest('[role="slider"]'))) return;
      if (e.key === 'ArrowRight') { e.preventDefault(); step(1); }
      else if (e.key === 'ArrowLeft') { e.preventDefault(); step(-1); }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [close, step, view]);

  // Focus the newly opened folio region so keyboard users land inside it cleanly.
  useEffect(() => {
    if (!view) return;
    const region = stageRef.current?.querySelector<HTMLElement>('[tabindex="-1"]');
    region?.focus({ preventScroll: true });
  }, [view]);

  const night = view === 'contact';
  const active = view !== null;

  const hoverRipple = (u: number) => {
    const now = performance.now();
    if (now - hoverAt.current < 150) return;
    hoverAt.current = now;
    sendShoreRipple(u, 0.82, 0.32);
  };

  return (
    <div
      ref={root as React.RefObject<HTMLDivElement>}
      className={`av th th-shell${active ? ' is-open' : ''}${night ? ' is-night' : ''}`}
      data-view={view ?? 'shore'}
    >
      {/* Full-viewport living Lake Tahoe shore */}
      <div className="th-shore-canvas" role="region" aria-label="Lake Tahoe">
        <picture>
          <source media="(max-aspect-ratio: 82/100)" srcSet="/tahoe/shore-tall.webp" />
          <img
            src="/tahoe/shore.webp"
            fetchPriority="high"
            alt="Lake Tahoe from the water’s edge at sunset. The Sierra is lit up across the lake, and granite boulders show through the clear shallows."
          />
        </picture>
        <canvas ref={canvas} aria-hidden="true" />
      </div>

      {/* Subtle atmospheric veil when a folio rises over the water */}
      <div
        className="th-veil"
        aria-hidden="true"
        onClick={() => { if (active) close(false); }}
      />

      {/* Quiet top bar */}
      <header className={`th-topbar${night ? ' night' : ''}`} data-night={night || undefined}>
        <a className="av-skip" href="#main">Skip to content</a>
        <button
          type="button"
          className="th-logo"
          aria-label={NAME + ', home'}
          onClick={() => close(false)}
        >
          <Monogram />
        </button>
        <nav aria-label="Site">
          <button
            type="button"
            aria-pressed={view === 'about'}
            onClick={e => open('about', e.currentTarget, 0.78)}
          >
            About
          </button>
          <button
            type="button"
            aria-pressed={view === 'contact'}
            onClick={e => open('contact', e.currentTarget)}
          >
            Contact
          </button>
          <Sound />
        </nav>
      </header>

      {/* Main viewport stage: calm resting sky + interactive folio */}
      <main id="main" className="th-stage" tabIndex={-1} ref={stageRef}>
        <section
          id="top"
          className="th-resting"
          aria-labelledby="th-name"
          aria-hidden={active || undefined}
          inert={active || undefined}
        >
          <h1 id="th-name">{NAME}</h1>
          <p className="th-role">Founding Engineer at <BenchmarkMotion /></p>
          <p>I work on 3D swing tracking in Irvine. I also founded <a href={VELENIC.href} target="_blank" rel="noreferrer">Velenic</a>.</p>
        </section>

        {view && view !== 'contact' && (
          <div
            className="th-stage-backdrop"
            onClick={e => { if (e.target === e.currentTarget) close(false); }}
          >
            <Folio
              view={view}
              moreId={moreId}
              onClose={() => close(true)}
              onStep={step}
              onOpenContact={() => open('contact', opener.current)}
            />
          </div>
        )}

        {night && <NightContact onClose={() => close(true)} />}
      </main>

      {/* Shoreline index rail along the bottom cotton paper edge */}
      <footer className="th-dock">
        <nav className="th-dock-nav" aria-label="Selected work">
          {DOCK.map(item => {
            const current = view === item.id;
            return (
              <button
                key={item.id}
                type="button"
                className="th-dock-item"
                aria-pressed={current}
                data-active={current || undefined}
                onPointerEnter={e => { if (e.pointerType === 'mouse') hoverRipple(item.u); }}
                onClick={e => open(item.id, e.currentTarget, item.u)}
              >
                {item.label}
              </button>
            );
          })}
        </nav>
        <div className="th-dock-contact">
          <a id="th-shore-email" href={'mailto:' + EMAIL}>{EMAIL}</a>
          <CopyEmail targetId="th-shore-email" />
        </div>
      </footer>
    </div>
  );
}
