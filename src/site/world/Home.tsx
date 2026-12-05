import { useEffect, useRef, useState } from 'react';
import { markSeen, seenBefore } from '../navigate';
import { Logos, TopBar, useAvenuePage } from '../avenue/Chrome';
import { AVENUE, HERO, NAME, VELENIC } from '../avenue/copy';
import { A } from '../cobalt/parts';
import { clamp, finePointer, onScroll, reduced, testing } from '../avenue/feel';
import { About, Board, Contact, More } from '../avenue/sections';
import Spreads from '../avenue/Spreads';
import { paintPage, TONES } from '../avenue/tone';
import Tune, { TUNE } from '../avenue/Tune';
import Dial from './Dial';
import { holidayNow, openingYear } from './holiday';
import Field from './Field';
import type { Field as FieldApi } from '../lakeside/field';
import type { YearControl } from '../lakeside/engine';
import { keptTint, tintOf, wear } from './tint';
import { BUTTERFLY, WORLD } from './copy';
import FieldNote from './FieldNote';
import { liveNow, opening, withArticle, type Opening } from './specimenStore';
import { awayTitle, tabIcon } from './favicon';
import type { BfEvent } from '../lakeside/butterfly';
import '../avenue/fonts';
import '../avenue/avenue.css';
import './world.css';

/* The home page in the living world. The whole page stands on one panel of glowing dots (Field.tsx, lakeside/field.ts):
   a willow on a hill above a lake fills the first screen, turning through the year; down the middle the panel is the
   night air, with the season drifting through it (petals, fireflies, leaves, snow); and at the end the lake comes
   back, later in the evening, behind the email. It's one canvas and one grid of dots from top to bottom, blended in
   the shader, so there is no edge anywhere between the three.

   The words sit on it. The dots under them dim (data-quiet), and the page's rules are rows of the same dots, lit
   (data-rule), lighting up under a hover (data-glow). The page wears the lake's light as the year turns (tint.ts),
   so a section read in autumn is lit amber and in the holiday lamp warm. The numbers are lit on dots (DotDigits.tsx)
   and the portrait comes up out of dots (DotPic.tsx). */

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
  const hud = useRef<HTMLSpanElement>(null);
  const control = useRef<YearControl | null>(null), field = useRef<FieldApi | null>(null);
  const [state, setState] = useState<'wait' | 'on' | 'off'>('wait');
  const [holiday, setHoliday] = useState(holidayNow);
  const [start] = useState(() => openingYear(holiday));
  const [again] = useState(() => seenBefore('home'));
  // The visitor's butterfly: a new one hatches on the first visit, the same one sleeps on the willow after that.
  const [meet] = useState<Opening | null>(() => (testing() ? null : opening()));
  // While it hatches the name waits, and arrives on its first wingbeat.
  const [hatching, setHatching] = useState(() => !!meet?.hatch && !reduced());
  const [hint, setHint] = useState<'wait' | 'on' | 'gone'>('wait');
  const [born, setBorn] = useState(false);
  const [said, setSaid] = useState('');
  const onHand = useRef(false);
  const onButterfly = (e: BfEvent, name: string) => {
    // The tab's icon turns into the butterfly while it rides the cursor.
    if (e === 'hand') { onHand.current = true; tabIcon(true, liveNow().specimen); }
    if ((e === 'fly' || e === 'startle' || e === 'drink' || e === 'rest') && onHand.current) { onHand.current = false; if (!document.hidden) tabIcon(false, null); }
    if (e === 'born') { setHatching(false); setBorn(true); setHint(h => (h === 'wait' ? 'on' : h)); }
    if (e === 'hand') { setHint('gone'); setSaid(`${withArticle(name)} settled on the flower.`); }
    if (e === 'drink') setSaid(`${withArticle(name)} is drinking from the lake.`);
    if (e === 'hatch' && !hatching) setSaid(`Hatched a new ${name.replace(/^rare /, '')}.`);
  };
  // On another tab, the title says where the butterfly is and the icon is the butterfly; back, both as they were.
  useEffect(() => {
    if (!meet) return;
    let kept: string | null = null;
    const vis = () => {
      if (document.hidden) { kept = document.title; document.title = awayTitle(onHand.current, NAME); tabIcon(true, liveNow().specimen); }
      else { if (kept !== null) document.title = kept; kept = null; tabIcon(onHand.current, liveNow().specimen); }
    };
    document.addEventListener('visibilitychange', vis);
    return () => { document.removeEventListener('visibilitychange', vis); if (kept !== null) document.title = kept; tabIcon(false, null); };
  }, [meet]);
  // Never longer than this behind a hatch, whatever happens to it; and no wait at all without the field.
  useEffect(() => { if (!hatching) return; const t = setTimeout(() => setHatching(false), 6000); return () => clearTimeout(t); }, [hatching]);
  useEffect(() => { if (state === 'off') setHatching(false); }, [state]);
  // A returning visitor's hint shows once the page is in; the first scroll or a landing on the flower puts it away.
  useEffect(() => { if (meet && !meet.hatch && state === 'on') { const t = setTimeout(() => setHint(h => (h === 'wait' ? 'on' : h)), 2600); return () => clearTimeout(t); } }, [meet, state]);
  useEffect(() => {
    if (hint !== 'on') return;
    const off = () => { if (scrollY > 60) setHint('gone'); };
    addEventListener('scroll', off, { passive: true });
    return () => removeEventListener('scroll', off);
  }, [hint]);
  useEffect(() => markSeen('home'), []);
  useAvenuePage();
  // The page is night all the way down; the panel under it does the rest.
  useEffect(() => {
    const r = root.current;
    if (!r) return;
    r.style.setProperty('--bgc', TONES.dark.bg);
    r.style.setProperty('--fgc', TONES.dark.fg);
    paintPage(1);
  }, []);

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
        field.current?.sleep(p);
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

  return <div className={`av wd wd-home${again ? ' again' : ''}${hatching ? ' hatching' : ''}${born ? ' born' : ''}`} ref={root} data-tone="dark" data-field={state}>
    <Field host={root} hud={hud} start={start} holiday={holiday} lift={heroLift} year={control} field={field} onTint={onTint} onState={setState}
      meet={meet} onButterfly={onButterfly} />
    <TopBar home />
    <main id="main">
      <section className="wd-hero" ref={hero} id="top" data-tone="dark" aria-labelledby="wd-name">
        <div className="wd-world" role="img" aria-label={WORLD.art} />
        <span className="wd-hud av-mono" ref={hud} aria-hidden="true" data-quiet="0.86" />
        <div className="wd-hero-in av-wrap" ref={inner}>
          <p className="wd-meta av-mono"><span data-quiet="0.8">{AVENUE.role}</span><span className="open" data-quiet="0.8">{AVENUE.open}</span></p>
          <Name />
          <div className="wd-hero-foot">
            <div className="wd-hero-words">
              <p className="wd-line" data-quiet="0.45"><Line text={HERO.line} /></p>
              <p className="wd-now" data-quiet="0.45">{HERO.now[0]} <A href={VELENIC.href} className="wd-velenic">{VELENIC.name}</A>{HERO.now[1]}</p>
              <Logos className="av-logos wd-logos" />
            </div>
            <Dial control={control} holiday={holiday} onHoliday={setHoliday} />
          </div>
        </div>
        {meet && state === 'on' && !reduced() && <p className={`wd-hint av-mono${hint === 'on' ? ' on' : ''}`} aria-hidden="true">{finePointer() ? BUTTERFLY.hint.fine : BUTTERFLY.hint.touch}</p>}
        <p className="av-vh" aria-live="polite">{said}</p>
      </section>
      <Spreads />
      <Board />
      <More />
      <About />
    </main>
    <Contact field note={state === 'on' ? <FieldNote /> : null} />
  </div>;
}
