import { memo, useState, type CSSProperties } from 'react';
import { Arrow } from '../avenue/Chrome';
import { NAME, VELENIC } from '../avenue/copy';
import { clamp } from '../avenue/feel';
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

function Light({value, change}: {value:number; change:(value:number) => void}) {
  const time = 12 * 60 + value * 15;
  const clock = `${Math.floor(time / 60) % 12 || 12}:${String(time%60).padStart(2,'0')} ${value === 48 ? 'AM' : 'PM'}`;
  return <div className="th-light">
    <button type="button" aria-label="Daylight" onClick={() => change(0)}>
      <svg viewBox="0 0 24 24" aria-hidden="true">
        <circle cx="12" cy="12" r="4.5" />
        <path d="M12 1v3m0 16v3M1 12h3m16 0h3M4.2 4.2l2.1 2.1m11.4 11.4 2.1 2.1M4.2 19.8l2.1-2.1M17.7 6.3l2.1-2.1" />
      </svg>
    </button>
    <div className="th-scale">
      <div aria-hidden="true">{Array.from({length:33},(_,i) => <i key={i} />)}</div>
      <div className="th-thumb" style={{left:value/48*100+'%'}}><span>{clock}</span></div>
      <input type="range" aria-label="Time of day" aria-valuetext={clock} min="0" max="48" value={value}
        onChange={e => change(e.currentTarget.valueAsNumber)} />
    </div>
    <button type="button" aria-label="Moonlight" onClick={() => change(48)}>
      <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M20.9 14.4A9.3 9.3 0 0 1 9.6 3.1 9.2 9.2 0 1 0 20.9 14.4Z" /></svg>
    </button>
  </div>;
}

// Keep the visitor's choice when they return from a story. First visit opens at golden hour.
let lastLight = 24;
export default function Hero({onNight}: {onNight:(night:boolean) => void}) {
  const [light, setLight] = useState(lastLight);
  const day = clamp((24 - light)/20);
  const night = clamp((light - 24)/16);
  const change = (v: number) => {
    if (light !== v && v % 4 === 0) tick('soft');
    setLight(v);
    lastLight = v;
    onNight(v >= 33);
  };
  return <section id="top" className="th-hero" aria-labelledby="th-name"
    style={{'--day':day, '--night':night} as CSSProperties}>
    <div className="th-view">
      <div className="th-print">
        <img className="th-gold" fetchPriority="high" src="/tahoe/sunset.webp" alt="A green 911 on a winding road above Lake Tahoe, the Sierra lit up across the water." />
        <img className="th-day" fetchPriority="low" src="/tahoe/day.webp" alt="" />
        <img className="th-night" fetchPriority="low" src="/tahoe/night.webp" alt="" />
        <Air />
        <button className="th-sun" type="button" onClick={() => change(light === 24 ? 48 : 24)}
          aria-label={light === 24 ? 'Switch to moonlight' : 'Return to sunset'}/>
        <a className="th-drive" href="/drive" aria-label="Drive the 911">
          <span className="th-tip">Take the wheel <Arrow /></span>
        </a>
      </div>
    </div>
    <div className="th-intro">
      <h1 id="th-name" aria-label={NAME}>Bryce <em>Rambach</em></h1>
      <p>Product engineer and founder of <a href={VELENIC.href} target="_blank" rel="noreferrer">Velenic<Arrow /></a><br/>
        I build AI systems that feel good to use.</p>
    </div>
    <div className="th-controls">
      <a href="#work" className="th-down"><span><Arrow dir="s" /></span>Selected work</a>
      <Light value={light} change={change}/>
    </div>
  </section>;
}

export const atNight = () => lastLight >= 33;
