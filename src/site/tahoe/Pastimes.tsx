import { useRef, useState, type CSSProperties, type KeyboardEvent, type PointerEvent } from 'react';
import { clamp, reduced } from '../avenue/feel';
import { tick } from '../avenue/tick';
import './pastimes.css';

const cards = [
  {
    name: 'Running', label: 'Run', photo: 'running',
    alt: 'Sunlight crosses a winding granite trail with Lake Tahoe beyond the pines.',
    caption: 'Out at first light',
    note: 'I bet myself I could run every day. Somehow it turned into a family thing.',
  },
  {
    name: 'Tennis', label: 'Tennis', photo: 'tennis',
    alt: 'A vintage racket and two tennis balls cast long shadows across a clay court.',
    caption: 'One more set?',
    note: 'I played almost every day when I lived in Brisbane.',
  },
  {
    name: 'Coffee', label: 'Coffee', photo: 'coffee',
    alt: 'A ceramic coffee mug sits on a wooden sill above a hazy mountain lake.',
    caption: 'Before the laptop',
    note: 'Coffee first. Then I’ll open the laptop.',
  },
  {
    name: 'Snowboarding', label: 'Snow', photo: 'snowboarding',
    alt: 'The tip of a snowboard looks out over a snowy slope and lake at sunset.',
    caption: 'Last run of the day',
    note: 'When it snows in Tahoe, I like to get a few runs in on my board.',
  },
] as const;
const wrap = (n: number) => (n + cards.length) % cards.length;

// Curved lettering and a little Sierra skyline cut into the cancellation.
function Postmark({ id }: { id: string }) {
  return <svg aria-hidden="true" className="th-postmark" viewBox="0 0 224 120" fill="none">
    <defs>
      <path id={id + '-top'} d="M119 61a44 44 0 0 1 88 0"/>
      <path id={id + '-bottom'} d="M110 59a53 53 0 0 0 106 0"/>
    </defs>
    <g stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
      <circle cx="163" cy="60" r="57"/>
      <circle cx="163" cy="60" r="39" strokeWidth="1.3"/>
      {[42,54,66,78].map(y =>
        <path key={y} d={'M3 ' + y + 'q13 -8 26 0t26 0t26 0t20 -2'}/>
      )}
      <circle cx="179" cy="46" r="6"/>
      <path d="M130 67l11-13 6 5 13-20 16 25 8-9 12 12M140 68l7-9m7-10 6 4 5-5m5 22 6-6"/>
      <path d="M136 74h53m-46 6h18m5 0h12m-28 6h15"/>
    </g>
    <g fill="currentColor" fontSize="14" letterSpacing="2.6" textAnchor="middle">
      <text><textPath href={'#' + id + '-top'} startOffset="50%">LAKE TAHOE</textPath></text>
      <text><textPath href={'#' + id + '-bottom'} startOffset="50%">NEVADA</textPath></text>
      <circle cx="115" cy="61" r="2.6"/><circle cx="211" cy="61" r="2.6"/>
    </g>
  </svg>;
}

export default function Pastimes() {
  const [{ index, previous, direction, origin }, setCard] = useState({ index: 0, previous: -1, direction: 1, origin: 0 });
  const active = cards[index];
  const stamps = useRef<HTMLDivElement>(null);
  const drag = useRef<{ id: number; x: number; width: number } | null>(null);
  const skipClick = useRef(false);

  function choose(next: number, step = next - index, origin = 0) {
    if (next === index) return;
    setCard({ index: next, previous: index, direction: Math.sign(step), origin });
    tick('flutter');
  }

  function navigate(e: KeyboardEvent, onStamp = false) {
    const step = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 :
      e.key === 'Home' ? -index : e.key === 'End' ? cards.length - 1 - index : null;
    if (step === null || e.altKey || e.ctrlKey || e.metaKey) return;
    e.preventDefault();
    const next = wrap(index + step);
    choose(next, step);
    if (onStamp) stamps.current?.querySelectorAll('button')[next]?.focus({ preventScroll: true });
  }

  function move(e: PointerEvent<HTMLButtonElement>) {
    const start = drag.current;
    if (!start || start.id !== e.pointerId || reduced()) return;
    const dx = clamp((e.clientX - start.x) / start.width, -.42, .42);
    const deck = e.currentTarget;
    deck.setAttribute('data-dragging', '');
    deck.style.setProperty('--pull', dx * 75 + '%');
    deck.style.setProperty('--tilt', dx * 16 + 'deg');
  }

  function release(e: PointerEvent<HTMLButtonElement>) {
    const start = drag.current;
    if (!start || start.id !== e.pointerId) return;
    drag.current = null;
    const deck = e.currentTarget;
    deck.removeAttribute('data-dragging');
    deck.style.removeProperty('--pull');
    deck.style.removeProperty('--tilt');
    if (e.type !== 'pointerup') return;
    const dx = e.clientX - start.x;
    skipClick.current = Math.abs(dx) > 8;
    if (Math.abs(dx) < Math.min(54, start.width * .13)) return;
    const step = dx < 0 ? 1 : -1;
    // Start the last part of the turn where the finger left the print.
    choose(wrap(index + step), step, clamp(dx / start.width, -.42, .42));
  }

  return <section id="th-postcards" className="th-pastimes" aria-labelledby="th-postcards-title"
    data-postcard={active.name.toLowerCase()} data-arrive="">
    <h3 id="th-postcards-title">Postcards <em>from Tahoe</em></h3>

    <div className="th-postal-note" aria-live="polite" aria-atomic="true">
      <p key={active.name}>
        <span className="av-vh">{active.name}. {active.caption}. </span>
        {active.note}
      </p>
    </div>

    <div className="th-stamps" role="group" aria-label="Choose a postcard" ref={stamps} onKeyDown={e => navigate(e, true)}>
      {cards.map((c, i) =>
        <button key={c.name} type="button" className="th-stamp" aria-pressed={index === i} aria-label={c.name}
          data-stamp={c.name.toLowerCase()} aria-controls="th-postcard-deck" onClick={() => choose(i)}>
          <span className="th-perforations" aria-hidden="true">
            <span className="th-stamp-ink"><span className="th-stamp-art"/></span>
          </span>
          <span className="th-stamp-label">{c.label}</span>
          <svg aria-hidden="true" viewBox="0 0 76 11">
            <path d="M3 7Q30 1 73 4M19 9q18-3 39-2" pathLength="1"/>
          </svg>
        </button>)}
    </div>

    <button id="th-postcard-deck" className="th-postcard-deck" type="button" aria-label="Next postcard"
      aria-describedby="th-postcard-description" data-direction={direction}
      onKeyDown={e => navigate(e)}
      onPointerDown={e => {
        if (e.button !== 0 || !e.isPrimary) return;
        const deck = e.currentTarget;
        skipClick.current = false;
        drag.current = { id: e.pointerId, x: e.clientX, width: Math.max(1, deck.offsetWidth) };
        deck.setPointerCapture(e.pointerId);
      }}
      onPointerMove={move} onPointerUp={release} onPointerCancel={release} onLostPointerCapture={release}
      onClick={e => {
        if (!skipClick.current || e.detail === 0) choose(wrap(index + 1), 1);
        skipClick.current = false;
      }}>
      <span id="th-postcard-description" className="av-vh">{active.alt} {active.caption}. {index + 1} of {cards.length}.</span>
      {cards.map((c, i) =>
        <span key={c.name} className="th-postcard" aria-hidden="true"
          style={previous === i ? { '--start-x': origin * 75 + '%', '--start-tilt': origin * 16 + 'deg' } as CSSProperties : undefined}
          data-depth={wrap(i - index)} data-outgoing={previous === i || undefined}>
          <img src={'/tahoe/postcards/' + c.photo + '.webp'} alt="" loading="lazy" draggable={false} width="768" height="512"/>
          <span className="th-ink-caption">{c.caption}</span>
          <Postmark id={'th-seal-' + i}/>
        </span>)}
      <span className="th-tip" aria-hidden="true">Next postcard</span>
    </button>
  </section>;
}
