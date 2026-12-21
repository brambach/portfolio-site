import { useRef, useState, type KeyboardEvent } from 'react';
import { Arrow } from '../avenue/Chrome';
import { nn } from '../avenue/work';
import { tick } from '../avenue/tick';
import './pastimes.css';

const cards = [
  {
    name: 'Running', photo: 'running',
    alt: 'Sunlight crosses a winding granite trail with Lake Tahoe beyond the pines.',
    caption: 'Out at first light',
    note: 'I started running every day on a bet with myself.',
  },
  {
    name: 'Tennis', photo: 'tennis',
    alt: 'A vintage racket and two tennis balls cast long shadows across a clay court.',
    caption: 'One more set?',
    note: 'I played almost every day when I lived in Brisbane.',
  },
  {
    name: 'Coffee', photo: 'coffee',
    alt: 'A ceramic coffee mug sits on a wooden sill above a hazy mountain lake.',
    caption: 'Before the laptop',
    note: 'Coffee first. Then I’ll open the laptop.',
  },
  {
    name: 'Snowboarding', photo: 'snowboarding',
    alt: 'The tip of a snowboard looks out over a snowy slope and lake at sunset.',
    caption: 'Last run of the day',
    note: 'When it snows in Tahoe, I like to get a few runs in on my board.',
  },
] as const;
const wrap = (n: number) => (n + cards.length) % cards.length;

// Positions are relative to the square illustration, including when the map stacks on a phone.
function Basin({ index, choose }: { index: number; choose: (next: number) => void }) {
  function move(e: KeyboardEvent<HTMLDivElement>) {
    if (e.altKey || e.ctrlKey || e.metaKey) return;
    const next = e.key === 'Home' ? 0 : e.key === 'End' ? cards.length - 1 :
      ['ArrowLeft','ArrowUp'].includes(e.key) ? wrap(index - 1) :
      ['ArrowRight','ArrowDown'].includes(e.key) ? wrap(index + 1) : null;
    if (next === null) return;
    e.preventDefault();
    choose(next);
    e.currentTarget.querySelectorAll('button')[next].focus({ preventScroll: true });
  }
  return <div className="th-basin" role="group" aria-label="Explore the Tahoe map" onKeyDown={move}>
    <div className="th-map"><img src="/tahoe/basin.webp" alt="" width="1254" height="1254" loading="lazy" draggable={false}/></div>
    <div className="th-lake-name" aria-hidden="true">Lake<br/>Tahoe
      <svg viewBox="0 0 70 16" fill="none" stroke="currentColor" strokeWidth="2">
        <path d="M1 5q6-5 12 0t12 0t12 0t12 0t12 0M8 12q6-5 12 0t12 0t12 0t12 0"/>
      </svg>
    </div>
    {cards.map((card, i) =>
      <button key={card.photo} className="th-stop" data-place={card.photo} type="button"
        aria-pressed={i === index} aria-controls="th-field-note" onClick={() => choose(i)}>
        <span className="th-gear" aria-hidden="true"/>
        <span>{card.name}</span>
      </button>)}
  </div>;
}

export default function Pastimes() {
  const [index, setIndex] = useState(0);
  const start = useRef<number | null>(null);
  const active = cards[index];
  function choose(next: number) {
    if (next === index) return;
    setIndex(next);
    tick(cards[next].photo === 'coffee' ? 'sip' : 'flutter');
  }

  return <section id="th-postcards" tabIndex={-1} className="th-pastimes" aria-labelledby="th-map-title" data-arrive="">
    <h3 id="th-map-title">Off the <em>clock</em></h3>
    <Basin index={index} choose={choose}/>
    <div className="th-notes">
      <div id="th-field-note" aria-live="polite" aria-atomic="true"
        onPointerDown={e => {
          if (!e.isPrimary || e.button !== 0) return;
          start.current = e.clientX;
          e.currentTarget.setPointerCapture(e.pointerId);
        }}
        onPointerUp={e => {
          if (!e.isPrimary || start.current === null) return;
          const dx = e.clientX - start.current;
          start.current = null;
          if (Math.abs(dx) > 42) choose(wrap(index + (dx < 0 ? 1 : -1)));
        }}
        onPointerCancel={() => { start.current = null; }}>
        <figure key={active.photo}>
          <div className="th-photo"><img src={'/tahoe/postcards/' + active.photo + '.webp'} alt={active.alt} loading="lazy" draggable={false} width="768" height="512"/></div>
          <figcaption>{active.caption}</figcaption>
        </figure>
        <p key={active.name}><span className="av-vh">{active.name}. </span>{active.note}</p>
      </div>
      <div className="th-page-turn">
        <button type="button" aria-label="Previous note" onClick={() => choose(wrap(index - 1))}><Arrow dir="w"/></button>
        <span>{nn(index)} <span>/</span> {nn(cards.length - 1)}</span>
        <button type="button" aria-label="Next note" onClick={() => choose(wrap(index + 1))}><Arrow dir="e"/></button>
      </div>
    </div>
  </section>;
}
