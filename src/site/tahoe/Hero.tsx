import { memo, useState, useEffect, useRef } from 'react';

import { NAME, VELENIC } from '../avenue/copy';
import { Arrow } from '../avenue/Chrome';
import { clamp, onScroll, reduced, soft } from '../avenue/feel';
import { tick } from '../avenue/tick';
import './hero.css';

const Air = memo(function Air() {
  return <>
    <div className="th-flock" aria-hidden="true">
      {[[0,44,18,9], [29,18,25,-10], [62,34,16,12], [84,0,20,5], [110,26,12,-10]].map(([x,y,w,a],i) =>
        <svg key={i} style={{left:x+'%',top:y+'%',width:w+'%',rotate:a+'deg',animationDelay:-i*.43+'s'}} viewBox="0 0 32 14">
          <path d="M0 1Q10 1 16 9Q22 2 32 2Q21 5 17 12L15 12Q12 6 0 1Z" />
        </svg>)}
    </div>
    <svg className="th-water" viewBox="0 0 280 120" aria-hidden="true">
      {Array.from({length:43}, (_,i) => {
        const x = 127 + Math.sin(i * 24.6) * (40 + (i * 33) % 69);
        return <path key={i} d={`M${x} ${i*2.65+3}h${5+(i*21)%32}`} style={{animationDelay:-i*.63+'s'}}/>;
      })}
    </svg>
  </>;
});

// Scrolling lets dusk fall behind the reader. Tap the sun for the other prints.
const lights = ['sunset', 'moonlight', 'daylight'] as const;
let lastLight = 0;
export const atNight = () => lastLight === 1;

export default function Hero({onNight}: {onNight:(night:boolean) => void}) {
  const [light, setLight] = useState(lastLight);
  const root = useRef<HTMLElement>(null);
  const next = (light + 1) % lights.length;
  function choose(index: number) {
    if (index === light) return;
    tick('soft');
    lastLight = index;
    setLight(index);
    onNight(index === 1);
  }
  useEffect(() => {
    const el = root.current!;
    let last = -1;
    return onScroll(y => {
      const progress = reduced() ? 0 : clamp(y / Math.max(el.offsetHeight, 1));
      if (progress === last) return;
      last = progress;
      return () => {
        el.style.setProperty('--fall', String(soft((progress - .38) / .34)));
        el.style.setProperty('--drift', 10 * progress + '%');
      };
    });
  }, []);
  return <section ref={root} id="top" className="th-hero" aria-labelledby="th-name" data-light={lights[light]} tabIndex={-1}>
    <div className="th-view">
      <div className="th-print">
        <img className="th-gold" fetchPriority="high" src="/tahoe/sunset.webp" alt="A green 911 on a winding road above Lake Tahoe, the Sierra lit up across the water." />
        <img className="th-day" fetchPriority="low" src="/tahoe/day.webp" alt="" />
        <img className="th-night" fetchPriority="low" src="/tahoe/night.webp" alt="" />
        <Air />
        <div className="th-stars" aria-hidden="true"><i/><i/><i/></div>
        <button className="th-sun" type="button" onClick={() => choose(next)} aria-label={'Switch to ' + lights[next]}>
          <span className="th-tip">{lights[next]}</span>
        </button>
        <a className="th-drive" href="/drive" aria-label="Drive the 911">
          <span className="th-tip">Take the wheel</span>
        </a>
      </div>
    </div>
    <div className="th-intro">
      <div className="th-role">Product engineer &amp; founder of <a href={VELENIC.href} target="_blank" rel="noreferrer">Velenic</a></div>
      <h1 id="th-name" aria-label={NAME}><span>Bryce</span> <em>Rambach</em></h1>
      <p>I build AI tools around how people already work. I took a Slack prototype to a live pilot with small businesses in three weeks.</p>
      <div className="th-actions">
        <a className="th-primary" href="/projects/ai-teammate">
          <svg aria-hidden="true" viewBox="0 0 24 24"><path d="M12 6C9.4 4 6 4 2 5.5V19c4-1.6 7.4-1.6 10 .5 2.6-2.1 6-2.1 10-.5V5.5C18 4 14.6 4 12 6v13.5" /></svg>
          Read the case study
        </a>
        <a className="th-more" href="#work">Selected work <Arrow dir="s" /></a>
      </div>
    </div>
    <div className="th-controls">
      <a className="th-wheel" href="/drive">
        <svg viewBox="0 0 32 32" aria-hidden="true"><circle cx="16" cy="16" r="13"/><circle cx="16" cy="16" r="3"/><path d="M3.4 13q12.6-3.5 25.2 0M3.1 15q10.5 0 11.1 13.8M28.9 15q-10.5 0-11.1 13.8"/></svg>
        Drive the 911
      </a>
      <div className="th-dial" role="group" aria-label="Lake light">
        {([2,0,1] as const).map((n,i) => <button key={n} type="button" aria-label={lights[n]} aria-pressed={light === n} onClick={() => choose(n)}>
          <svg viewBox="0 0 24 24" aria-hidden="true">
            {i === 0 ? <><circle cx="12" cy="12" r="4"/><path d="M12 1v3m0 16v3M1 12h3m16 0h3M4 4l2.3 2.3m11.4 11.4L20 20M4 20l2.3-2.3M17.7 6.3L20 4"/></> :
             i === 1 ? <path d="M1 16h22M4 20h16M6 16a6 6 0 0 1 12 0M12 3v3M3 7l2.4 2.4M21 7l-2.4 2.4"/> :
             <path d="M21.4 15a9.8 9.8 0 1 1-12.6-12A9.8 9.8 0 0 0 21.4 15Z"/>}
          </svg>
        </button>)}
      </div>
    </div>
  </section>;
}
