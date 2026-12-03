import { useEffect, useRef, useState } from 'react';
import { markSeen, seenBefore } from '../navigate';
import { Logos, TopBar, useAvenuePage } from '../avenue/Chrome';
import { AVENUE, HERO, NAME, VELENIC } from '../avenue/copy';
import { A } from '../cobalt/parts';
import { clamp, onScroll, reduced, testing } from '../avenue/feel';
import { About, Board, Contact, More } from '../avenue/sections';
import Spreads from '../avenue/Spreads';
import { useScrollTone } from '../avenue/tone';
import Tune, { TUNE } from '../avenue/Tune';
import Dial from './Dial';
import { holidayNow, openingYear } from './holiday';
import Lamp from './Lamp';
import Scene, { type Control } from './Scene';
import { keptTint, tintOf, wear } from './tint';
import { WORLD } from './copy';
import '../avenue/fonts';
import '../avenue/avenue.css';
import './world.css';

/* The home page in the living world. The whole site stands on the lakeside (src/site/lakeside): a willow on a hill
   above a lake, drawn in small glowing dots, turning through the year. It fills the first screen, the name is lit over
   it in the same dots, and a row of dots under the line turns the year by hand. Through the holidays winter brings a
   night with lights in the willow.

   Everything under it is the same panel, unlit: the night of the lake's backdrop with a faint grid of dots, which the
   pointer lights as it passes (Lamp.tsx). The sections are the avenue's (sections.tsx, Spreads.tsx), set in the
   night and lit by whatever the lake is showing: the page takes the scene's light, accent and sky as it turns
   (tint.ts), so a section read in autumn is lit amber and in the holiday lamp warm. The numbers are lit on dots
   (DotDigits.tsx) and the pictures come up out of dots (DotPic.tsx). At the end of the page the lake comes back, later
   that night. */

/** The line, with "feel good to use" set in the serif italic. It opens the motion sandbox (Tune.tsx). */
function Line({ text }: { text: string }) {
  const at = text.indexOf(TUNE);
  if (at < 0) return <>{text}</>;
  return <>{text.slice(0, at)}<Tune />{text.slice(at + TUNE.length)}</>;
}

/** The name, letter by letter. Each letter arrives after the wave of dots passes it, which runs out from the sun in the
 *  top right, so the letters light right to left. */
function Name() {
  const words = NAME.split(' ');
  const total = NAME.length;
  let at = 0;
  return <h1 className="wd-name" id="wd-name" aria-label={NAME}>
    <span aria-hidden="true">{words.map((w, wi) => {
      const from = at;
      at += w.length + 1;
      return <span key={wi} className="wd-word">{[...w].map((ch, i) => <span key={i} className="ch" style={{ ['--d' as string]: total - (from + i) }}>{ch}</span>)}</span>;
    })}</span>
  </h1>;
}

/** The words take the lower part of the first screen, so the world stands higher in it: more on a phone, where they take
 *  nearly half. */
const heroLift = (aspect: number) => (aspect < 0.8 ? 0.17 : aspect < 1.2 ? 0.1 : 0.04);

export default function Home() {
  const root = useRef<HTMLDivElement>(null), hero = useRef<HTMLElement>(null), inner = useRef<HTMLDivElement>(null);
  const control = useRef<Control | null>(null), back = useRef<Control | null>(null);
  const [holiday, setHoliday] = useState(holidayNow);
  const [start] = useState(() => openingYear(holiday));
  const [again] = useState(() => seenBefore('home'));
  useEffect(() => markSeen('home'), []);
  useAvenuePage();
  useScrollTone(root);

  // The page wears what the lake shows: the last tint the visit saw until the scene reports its own.
  useEffect(() => { if (root.current) wear(root.current, keptTint()); }, []);
  const onTint = (t: Parameters<typeof tintOf>[0]) => { if (root.current) wear(root.current, tintOf(t)); };

  // The hero as the page leaves it: the lake dims to rest, the words drift up a little faster than the page, and the
  // name comes into the bar once the big one has gone under it.
  useEffect(() => {
    const r = root.current, h = hero.current, i = inner.current;
    const bar = r?.querySelector<HTMLElement>('.av-bar');
    if (!r || !h || !i || !bar) return;
    if (testing()) { bar.style.setProperty('--dock', '1'); return; }
    const still = reduced();
    let last = '';
    return onScroll((y, vh) => {
      const H = Math.max(1, h.offsetHeight), p = clamp(y / H);
      const name = r.querySelector<HTMLElement>('.wd-name');
      const gone = name ? name.getBoundingClientRect().bottom < bar.offsetHeight + 8 : y > vh * 0.6;
      const key = `${p.toFixed(3)}|${gone}`;
      if (key === last) return;
      last = key;
      return () => {
        control.current?.sleep(p);
        if (!still) i.style.transform = `translate3d(0, ${(-p * H * 0.18).toFixed(1)}px, 0)`;
        i.style.opacity = String(Math.max(0, 1 - p * 1.6).toFixed(3));
        bar.style.setProperty('--dock', gone ? '1' : '0');
        r.classList.toggle('docked', gone);
        r.classList.toggle('scrolled', y > 8);
      };
    });
  }, []);

  useEffect(() => {
    const hash = window.location.hash.slice(1);
    if (hash && ['work', 'about', 'contact'].includes(hash)) document.getElementById(hash)?.scrollIntoView();
  }, []);

  const night = holiday ? 0.82 : 0.4;
  return <div className={`av wd wd-home${again ? ' again' : ''}`} ref={root} data-tone="dark">
    <TopBar home />
    <Lamp />
    <main id="main">
      <section className="wd-hero" ref={hero} id="top" data-tone="dark" aria-labelledby="wd-name">
        <Scene className="wd-world" label={WORLD.art} start={start} holiday={holiday} play hud control={control} onTint={onTint} lift={heroLift} />
        <div className="wd-hero-in av-wrap" ref={inner}>
          <p className="wd-meta av-mono"><span>{AVENUE.role}</span><span className="open">{AVENUE.open}</span></p>
          <Name />
          <div className="wd-hero-foot">
            <div className="wd-hero-words">
              <p className="wd-line"><Line text={HERO.line} /></p>
              <p className="wd-now">{HERO.now[0]} <A href={VELENIC.href} className="wd-velenic">{VELENIC.name}</A>{HERO.now[1]}</p>
              <Logos className="av-logos wd-logos" />
            </div>
            <Dial control={control} holiday={holiday} onHoliday={setHoliday} />
          </div>
        </div>
      </section>
      <Spreads />
      <Board />
      <More />
      <About />
    </main>
    <Contact scene={<Scene className="wd-later" label={WORLD.later} start={night} holiday={holiday} pace={0} play control={back} lazy />} />
  </div>;
}
