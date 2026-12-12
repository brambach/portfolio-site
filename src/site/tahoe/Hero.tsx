import { memo, useState, useEffect, useRef } from 'react';
import { Arrow } from '../avenue/Chrome';
import { NAME, VELENIC } from '../avenue/copy';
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
  useEffect(() => {
    const el = root.current!;
    let last = -1;
    return onScroll(y => {
      const progress = reduced() ? 0 : clamp(y / Math.max(el.offsetHeight, 1));
      if (progress === last) return;
      last = progress;
      return () => {
        el.style.setProperty('--fall', String(soft((progress - .17) / .30)));
        el.style.setProperty('--drift', 14 * progress + '%');
      };
    });
  }, []);
  return <section ref={root} id="top" className="th-hero" aria-labelledby="th-name" data-light={lights[light]}>
    <div className="th-view">
      <div className="th-print">
        <img className="th-gold" fetchPriority="high" src="/tahoe/sunset.webp" alt="A green 911 on a winding road above Lake Tahoe, the Sierra lit up across the water." />
        <img className="th-day" fetchPriority="low" src="/tahoe/day.webp" alt="" />
        <img className="th-night" fetchPriority="low" src="/tahoe/night.webp" alt="" />
        <Air />
        <div className="th-stars" aria-hidden="true"><i/><i/><i/></div>
        <button className="th-sun" type="button" onClick={() => {
          tick('soft');
          lastLight = next;
          setLight(next);
          onNight(next === 1);
        }} aria-label={'Switch to ' + lights[next]} />
        <a className="th-drive" href="/drive" aria-label="Drive the 911">
          <span className="th-tip">Take the wheel <Arrow /></span>
        </a>
      </div>
    </div>
    <div className="th-intro">
      <h1 id="th-name" aria-label={NAME}><span>Bryce</span> <em>Rambach</em></h1>
      <p>Product engineer and founder of <a href={VELENIC.href} target="_blank" rel="noreferrer">Velenic<Arrow /></a><br/>
        I build AI systems that feel good to use.</p>
    </div>
    <div className="th-controls">
      <a href="#work" className="th-down"><span><Arrow dir="s" /></span>Selected work</a>
    </div>
  </section>;
}
