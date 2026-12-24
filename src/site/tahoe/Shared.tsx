import { useEffect, useRef, useState } from 'react';
import { NAME, SOCIAL } from '../avenue/copy';
import { Arrow } from '../avenue/Chrome';
import { onScroll } from '../avenue/feel';
import { onSound, setSound, soundOn, tick } from '../avenue/tick';
import { mountSoundscape } from './soundscape';
import { useLake } from './lake/useLake';
import '@fontsource/instrument-serif/latin-400.css';
import '@fontsource/instrument-serif/latin-400-italic.css';
import '../avenue/avenue.css';
import { usePlanes } from './planes';
import './planes.css';
import './shared.css';

const EMAIL = 'bryce.rambach@gmail.com';

/** His initials, the way he writes them. In the header, and signed in pencil under each print. */
export function Monogram() {
  return <svg viewBox="0 0 68 49" fill="currentColor" aria-hidden="true">
    <path d="M3 12C9 6 26 2 36 4c7 1 8 6 4 11-3 4-10 7-16 9 11-1 13 6 6 12-5 5-16 9-23 9-6 0-7-4-3-9 1-2 5-5 7-6l3-5C19 14 22 10 25 10c2 1 2 2 1 3l-8 13c7-2 18-8 21-13 4-6-8-6-16-4-7 1-16 5-19 7-3 1-4-1-1-4ZM15 31l-4 8c-1 1-3 1-3-1l1-3c-9 8-1 8 9 4 10-4 18-14 2-10l-5 2Z" fillRule="evenodd"/>
    <path d="M37 19C44 12 58 6 64 8c5 1 5 7-1 12-5 4-12 7-19 9 4 5 12 11 20 13 3 1 2 3-2 3-8-1-17-7-22-12l-6 11c-1 2-4 1-4-1 0-3 7-15 13-23 1-2 4-3 5-2 1 1 0 3-3 7 8-3 21-11 19-13-3-2-18 5-25 10-3 2-5 0-2-3Z"/>
  </svg>;
}

export function BenchmarkMotion() {
  return <a href="https://www.benchmarksports.com/" target="_blank" rel="noreferrer">Benchmark Motion</a>;
}

function Sound() {
  const [on, setOn] = useState(soundOn);
  const track = useRef<HTMLAudioElement>(null);
  useEffect(() => onSound(setOn), []);
  useEffect(() => {
    if (!on) return;
    const audio = track.current!;
    const play = () => {
      if (document.hidden) { audio.pause(); return; }
      audio.volume = .26;
      void audio.play().catch(() => { /* Playback may need the first gesture of a visit. */ });
    };
    play();
    document.addEventListener('visibilitychange', play);
    document.addEventListener('pointerdown', play, { once: true });
    return () => {
      audio.pause();
      document.removeEventListener('visibilitychange', play);
      document.removeEventListener('pointerdown', play);
    };
  }, [on]);
  return <button className="th-sound" type="button" aria-label="Forest sounds" aria-pressed={on} onClick={() => setSound(!on)}>
    <audio ref={track} src="/audio/forest-drive/forest.mp3" preload="none" loop />
    <svg viewBox="0 0 25 24" aria-hidden="true">
      {[5, 11, 18, 9, 14, 5].map((h,i) => <path key={i} d={`M${2.5+i*4} ${12-h/2}v${h}`} style={{animationDelay: `${-i*.23}s`}} />)}
    </svg>
    <span className="th-tip" aria-hidden="true">Sound {on ? 'on' : 'off'}</span>
  </button>;
}

export function Header({ home = false }: {home?: boolean}) {
  useEffect(() => { if (home) return mountSoundscape(); }, [home]);
  const base = home ? '' : '/';
  const [pinned, setPinned] = useState(false);
  const [active, setActive] = useState('');
  useEffect(() => {
    const sections = home ? ['contact', 'about', 'work', 'motion'].map(id => document.getElementById(id)) : [];
    return onScroll((y, height) => {
      const current = sections.find(el => el && (el.getBoundingClientRect().top <= height * .3 ||
        (el.id === 'contact' && el.getBoundingClientRect().bottom <= height + 2)));
      return () => {
        setPinned(y > 24);
        setActive(current?.id ?? '');
      };
    });
  }, [home]);
  const night = active === 'contact';
  return <header className={`th-header${pinned ? ' pinned' : ''}${night ? ' night' : ''}`} data-night={night || undefined}>
    <a className="av-skip" href="#main">Skip to content</a>
    <a href={home ? '#top' : '/'} className="th-logo" aria-label={NAME + ', home'}>
      <Monogram />
    </a>
    <nav aria-label="Site">
      <a className="th-now" href={base+'#motion'} aria-current={active === 'motion' ? 'location' : undefined}>
        <span>Benchmark </span>Motion
      </a>
      {['Work', 'About', 'Contact'].map(label => {
        const id = label.toLowerCase();
        return <a key={id} href={base+'#'+id} aria-current={active === id ? 'location' : undefined}>{label}</a>;
      })}
      <Sound />
    </nav>
  </header>;
}

function Copy() {
  const [result, set] = useState('');
  const timer = useRef<number>(0);
  useEffect(() => () => clearTimeout(timer.current), []);
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(EMAIL);
      set('Copied');
      tick('detent');
    } catch {
      const text = document.getElementById('th-email');
      if (text) window.getSelection()?.selectAllChildren(text);
      set('Select and copy');
    }
    clearTimeout(timer.current);
    timer.current = window.setTimeout(() => set(''), 2100);
  };
  return <button type="button" className="th-copy" aria-label="Copy email" onClick={copy}>
    <svg viewBox="0 0 24 24" aria-hidden="true">{result === 'Copied' ?
      <path d="M4 12l5 5L20 6" /> : <><rect x="8" y="8" width="12" height="13" rx="2" /><path d="M4 15V5q0-2 2-2h9" /></>}</svg>
    <span aria-live="polite" className="th-tip" data-confirmed={!!result}>{result || 'Copy email'}</span>
  </button>;
}

export function Footer() {
  const { root, canvas, print } = useLake('night');
  usePlanes();
  return <footer ref={root} className="th-contact" id="contact" aria-labelledby="th-contact" tabIndex={-1}>
    <div className="th-dusk th-pass" aria-hidden="true">
      <img className="th-plane far" src="/tahoe/planes/dusk-far.webp" alt="" width="2200" height="546" loading="lazy" decoding="async" />
      <img className="th-plane mid" src="/tahoe/planes/dusk-mid.webp" alt="" width="2200" height="366" loading="lazy" decoding="async" />
      <img className="th-plane near" src="/tahoe/planes/dusk-near.webp" alt="" width="2400" height="772" loading="lazy" decoding="async" />
    </div>
    <div className="th-night" aria-hidden="true">
      <img ref={print} src="/tahoe/night.webp" alt="" loading="lazy" />
      <canvas ref={canvas} className="th-lake" />
    </div>
    <div className="th-wrap">
      <h2 className="av-vh" id="th-contact">Contact</h2>
      <p className="th-contact-title th-rise">Tell me what you’re building.</p>
      <div className="th-mail">
        <a id="th-email" href={'mailto:'+EMAIL}>{EMAIL}</a>
        <Copy />
      </div>
      <div className="th-signoff">Bryce Rambach <span>Founding Engineer at <BenchmarkMotion /></span></div>
      <div className="th-baseline">
        <nav aria-label="Elsewhere">{SOCIAL.map(s => <a key={s.href} href={s.href} target="_blank" rel="noreferrer">{s.label}</a>)}</nav>
        <div><a href="#top">Back to top <Arrow dir="n" /></a></div>
      </div>
    </div>
  </footer>;
}
