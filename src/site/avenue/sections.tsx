import { useEffect, useRef, useState, type ReactNode } from 'react';
import { A } from '../cobalt/parts';
import { LOOK } from '../look';
import DotDigits from '../world/DotDigits';
import DotPic from '../world/DotPic';
import { Arrow, Logos, Roll } from './Chrome';
import { ABOUT, AVENUE, EMAIL, FEATURED, FOOTER, NAME, NUMBERS, OFF, VELENIC } from './copy';
import { clamp, finePointer, onScroll, reduced, soft, testing } from './feel';
import Odo from './Odo';
import Sketch from './Sketch';
import { tick as sound } from './tick';
import { nn, WORK, workById } from './work';

/* The home's sections under the name. Each one moves as it arrives and holds still under reduced motion. In the living
   world (LOOK 'world') the numbers are lit on dots and the portrait comes up out of dots. */

const WORLD = LOOK === 'world';
const LATER = 'The same willow and lake later in the evening, drawn in glowing dots.';
const Figure = WORLD ? DotDigits : Odo;

/** Adds "in" the first time an element is mostly on screen. */
export function useArrive<T extends HTMLElement>(threshold = 0.25, enabled = true) {
  const ref = useRef<T>(null);
  const [inView, setIn] = useState(false);
  useEffect(() => {
    if (!enabled) return;
    const el = ref.current;
    if (!el || typeof IntersectionObserver !== 'function') { setIn(true); return; }
    const io = new IntersectionObserver(([e]) => { if (e.isIntersecting) { setIn(true); io.disconnect(); } }, { threshold, rootMargin: '0px 0px -6% 0px' });
    io.observe(el);
    return () => io.disconnect();
  }, [threshold, enabled]);
  return [ref, !enabled || inView] as const;
}

/** Words that ink in one by one as the page scrolls through them. Each word comes up gradually across the two before it
 *  finish, so the ink runs along the line like a wave instead of ticking word by word, and stops when the scroll does. */
export function Scrub({ text, className, as: Tag = 'p', quiet }: { text: string; className?: string; as?: 'p' | 'blockquote'; quiet?: string }) {
  const ref = useRef<HTMLElement>(null);
  const words = text.split(' ');
  useEffect(() => {
    const el = ref.current;
    if (!el || LOOK === 'tahoe' || reduced() || testing()) return;
    const n = el.querySelectorAll('.w').length;
    el.classList.add('scrub');
    let last = -1;
    return onScroll((_, vh) => {
      const r = el.getBoundingClientRect();
      const p = clamp((vh * 0.9 - r.top) / (r.height + vh * 0.45));
      const k = Math.round(p * (n + 2.5) * 100) / 100;
      if (k === last) return;
      last = k;
      return () => el.style.setProperty('--k', String(k));
    });
  }, [text]);
  return <Tag ref={ref as never} className={className} data-quiet={quiet}>
    {words.map((w, i) => <span key={i} className="w" style={{ ['--i' as string]: i }}>{w}{i < words.length - 1 ? ' ' : ''}</span>)}
  </Tag>;
}

/** The round number at the head of each project, like the bullet on a line's sign. */
export const Bullet = ({ n }: { n: number }) => <span className="av-bullet" aria-hidden="true">{n}</span>;

/* --- the numbers, on a station board --------------------------------------------------------------------------- */

/** The big numbers. Each one turns onto its value when the board comes into view, and the story behind it takes the
 *  label's place on hover on a computer or on a tap on a phone, with a link to the page it comes from. One story shows
 *  at a time. */
export function Board() {
  const [ref, inView] = useArrive<HTMLElement>(0.3);
  const [open, setOpen] = useState<number | null>(null);
  const over = useRef(-1), wait = useRef(0);
  useEffect(() => () => clearTimeout(wait.current), []);
  return <section className={inView ? 'av-board in' : 'av-board'} ref={ref} data-tone="dark" aria-labelledby="av-num">
    <div className="av-wrap">
      <div className="av-sec" data-rule=""><h2 data-quiet="0.7" id="av-num" className="av-label">{AVENUE.numbers}</h2></div>
      <ul className="av-board-grid">
        {NUMBERS.map((x, i) => {
          const shown = x.n.toLocaleString('en-US'), on = open === i, name = workById(x.href.split('/').pop()!)?.name;
          // What the button says out loud: the number as it reads on the board, then what it counts.
          const said = `${shown}${x.plus ? '+' : ''}${x.unit ? ` ${x.unit}` : ''}`;
          return <li key={x.k} className={on ? 'on' : undefined} style={{ ['--i' as string]: i }} data-rule="" data-glow="" data-quiet="0.6"
            // A pointer resting on a number opens its story; one passing over on its way somewhere else doesn't.
            onPointerEnter={e => { if (e.pointerType !== 'mouse') return; over.current = i; clearTimeout(wait.current); wait.current = window.setTimeout(() => setOpen(i), 80); }}
            onPointerLeave={e => { if (e.pointerType !== 'mouse') return; over.current = -1; clearTimeout(wait.current); setOpen(o => (o === i ? null : o)); }}
            onBlur={e => { if (over.current !== i && !e.currentTarget.contains(e.relatedTarget as Node | null)) setOpen(o => (o === i ? null : o)); }}
            onKeyDown={e => { if (e.key === 'Escape' && on) { setOpen(null); e.currentTarget.querySelector('button')?.focus(); } }}>
            <button type="button" className="cell" aria-expanded={on} aria-controls={`av-note-${i}`} aria-label={`${said}, ${x.k}`}
              onClick={() => setOpen(o => (o === i && over.current !== i ? null : i))}>
              <span className="big" aria-hidden="true"><Figure value={shown} go={inView} delay={i * 90} />{x.plus && <span className="plus">+</span>}{x.unit && <span className="unit">{x.unit}</span>}</span>
              <i className="mk" aria-hidden="true" />
            </button>
            <div className="txt">
              <p className="k" id={`av-k-${i}`} aria-hidden="true">{x.k}</p>
              <p className="note" id={`av-note-${i}`} inert={!on}>{x.note} <a href={x.href} aria-label={name ? `${AVENUE.read}: ${name}` : undefined}>{AVENUE.read}<Arrow dir="e" /></a></p>
            </div>
          </li>;
        })}
      </ul>
    </div>
  </section>;
}

/* --- the rest of the work, as a list ----------------------------------------------------------------------------- */

/** Every other project as a row, each with a small drawing of what it does. On a computer the drawing acts itself out
 *  while its row is under the pointer or has focus; on a phone, once, when the row comes into view. */
export function More() {
  const list = useRef<HTMLUListElement>(null);
  const [hover, setHover] = useState<number | null>(null);
  const [seen, setSeen] = useState<ReadonlySet<number>>(() => new Set());
  const [ref, inView] = useArrive<HTMLElement>(0.1);
  const rest = WORK.filter(w => w.id !== 'arro' && !(FEATURED as readonly string[]).includes(w.id));
  const still = reduced();

  useEffect(() => {
    const ul = list.current;
    if (!ul || finePointer() || testing() || typeof IntersectionObserver !== 'function') return;
    const io = new IntersectionObserver(es => {
      for (const e of es) {
        if (!e.isIntersecting) continue;
        const i = Number((e.target as HTMLElement).dataset.i);
        setSeen(s => new Set(s).add(i));
        io.unobserve(e.target);
      }
    }, { threshold: 0.6 });
    for (const li of ul.children) io.observe(li);
    return () => io.disconnect();
  }, []);

  return <section className={inView ? 'av-more in' : 'av-more'} ref={ref} data-tone="light" aria-labelledby="av-more">
    <div className="av-wrap">
      <div className="av-sec" data-rule=""><h2 data-quiet="0.7" id="av-more" className="av-label">{AVENUE.more}</h2><span className="av-label">{nn(rest.length - 1)}</span></div>
      <div className="av-more-box" onPointerLeave={() => setHover(null)}>
        <ul className="av-rows" ref={list} data-rule="" data-quiet="0.55">
          {rest.map((w, i) => {
            const body = <>
              <span className="n av-mono">{nn(i + FEATURED.length)}</span>
              <span className="th" aria-hidden="true" data-handover={w.href ? w.id : undefined}><Sketch id={w.id} play={still || hover === i || seen.has(i)} /></span>
              <span className="nm"><span data-handover-title={w.href ? w.id : undefined}>{w.name}</span></span>
              <span className="ln">{w.line}</span>
              <span className="kd av-mono">{w.kind}{!w.href && <span className="kd-st"><span className="av-vh">, </span>{w.status}</span>}</span>
              <span className="st av-mono">{w.status}</span>
              <span className="go" aria-hidden="true">{w.href ? <Arrow dir="e" /> : null}</span>
            </>;
            return <li key={w.id} id={`more-${w.id}`} data-i={i} style={{ ['--i' as string]: i }} data-rule="" data-glow="" onPointerEnter={e => { if (e.pointerType === 'mouse') setHover(i); }}
              onFocus={() => setHover(i)} onBlur={() => setHover(h => (h === i ? null : h))}>
              {w.href ? <a href={w.href} className="row">{body}</a> : <div className="row">{body}</div>}
            </li>;
          })}
        </ul>
      </div>
    </div>
  </section>;
}

/* --- about ------------------------------------------------------------------------------------------------------ */

const ICON: Record<(typeof OFF)[number]['k'], ReactNode> = {
  run: <><path d="M4 17.5c3 .6 5.5-.2 7.2-2.6L14 11l3.2 1.6c1 .5 2.1.7 2.8.4" /><path d="M4 20.5h16" /><path d="M10.5 9.5L13 7l3 1" /><circle cx="15.5" cy="4.5" r="1.5" /></>,
  tennis: <><circle cx="12" cy="12" r="8" /><path d="M6.4 6.4c3 2.5 3 8.7 0 11.2M17.6 6.4c-3 2.5-3 8.7 0 11.2" /></>,
  coffee: <><path d="M4.5 9h11v5.5a4.5 4.5 0 0 1-4.5 4.5h-2a4.5 4.5 0 0 1-4.5-4.5z" /><path d="M15.5 10.5h1.5a2.5 2.5 0 0 1 0 5h-1.6" /><path d="M8 3.5c-.8 1 .8 2-.1 3M11.5 3.5c-.8 1 .8 2-.1 3" /></>,
  car: <><path d="M3 15.5v-2.2c0-.8.5-1.5 1.2-1.8l2.6-1c1-1.7 2.8-3 5-3h1.4c2.3 0 4.3 1.3 5.3 3.4l1.3.5c.8.3 1.2 1 1.2 1.8v2.3" /><circle cx="7" cy="16" r="2" /><circle cx="17" cy="16" r="2" /><path d="M9 16h6" /></>,
  board: <><path d="M5.5 18.5L18.5 5.5" strokeWidth="3.2" /><path d="M8 13.5l2.5 2.5M13.5 8l2.5 2.5" /></>,
};

/** The portrait: black and white while it's coming up the screen, warming into color as it settles into view. The same
 *  on a phone and a computer, and set from the scroll, so it never changes on its own. */
function Portrait() {
  const ref = useRef<HTMLElement>(null);
  useEffect(() => {
    const el = ref.current;
    if (!el || testing()) return;
    let last = '';
    return onScroll((_, vh) => {
      const r = el.getBoundingClientRect();
      const c = soft((vh * 0.95 - r.top) / Math.max(1, vh * 0.5)).toFixed(3);
      if (c === last) return;
      last = c;
      return () => { el.style.setProperty('--c', c); };
    });
  }, []);
  return <figure className="av-portrait" ref={ref} data-quiet="0.92">
    {WORLD
      ? <DotPic src="/home/headshot.webp" alt={`${NAME}, smiling, in a dark green polo`} sizes="(max-width: 760px) 100vw, 25vw" mode="manual" pitch={6} />
      : <img src="/home/headshot.webp" alt={`${NAME}, smiling, in a dark green polo`} width={480} height={480} loading="lazy" decoding="async" />}
  </figure>;
}

/** A paragraph with its first "Velenic" linked to velenic.com. */
function withVelenic(text: string) {
  const at = text.indexOf(VELENIC.name);
  if (at < 0) return text;
  return <>{text.slice(0, at)}<A href={VELENIC.href} className="av-velenic">{VELENIC.name}</A>{text.slice(at + VELENIC.name.length)}</>;
}

export function About() {
  const [ref, inView] = useArrive<HTMLElement>(0.15);
  return <section id="about" className={inView ? 'av-about in' : 'av-about'} ref={ref} data-tone="light" aria-labelledby="av-about">
    <div className="av-wrap av-about-grid">
      <div className="av-sec" data-rule=""><h2 data-quiet="0.7" id="av-about" className="av-label">{ABOUT.title}</h2></div>
      <Scrub text={ABOUT.body[0]} className="av-about-lead" quiet="0.55" />
      <Portrait />
      <div className="av-about-text" data-quiet="0.72">
        {ABOUT.body.slice(1).map((p, i) => <p key={p}>{i === 0 ? withVelenic(p) : p}</p>)}
        <div className="av-off">
          <p className="av-label">{AVENUE.off}</p>
          <ul>
            {OFF.map((o, i) => <li key={o.k} style={{ ['--i' as string]: i }}>
              <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">{ICON[o.k]}</svg><span>{o.label}</span>
            </li>)}
          </ul>
        </div>
      </div>
    </div>
  </section>;
}

/* --- hello ------------------------------------------------------------------------------------------------------ */

/** The name across the very bottom. Its letters thicken toward the pointer, and breathe on their own on a phone. */
function Wordmark() {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = ref.current;
    if (!el || reduced() || testing()) return;
    const letters = [...el.querySelectorAll<HTMLElement>('span')];
    const fine = finePointer();
    let px = -1e4, raf = 0, visible = false;
    const cur = letters.map(() => 500);
    const io = new IntersectionObserver(([e]) => { visible = e.isIntersecting; if (visible) kick(); });
    io.observe(el);
    const tick = (t: number) => {
      raf = 0;
      if (!visible) return;
      // Where each letter sits is read for the pointer only, and all at once before any weight changes: a read between
      // two writes would lay the line out again for every letter, every frame.
      const r = fine ? el.getBoundingClientRect() : null;
      const at = r ? letters.map(s => { const b = s.getBoundingClientRect(); return b.left + b.width / 2; }) : null;
      let moving = false;
      letters.forEach((s, i) => {
        const want = r && at
          ? 420 + 480 * Math.exp(-Math.pow((at[i] - px) / (r.width * 0.1), 2))
          : 420 + 480 * (0.5 + 0.5 * Math.sin(t / 1000 - i * 0.5)) ** 3;
        cur[i] += (want - cur[i]) * 0.12;
        if (Math.abs(want - cur[i]) > 0.5) moving = true;
        const w = cur[i].toFixed(0);
        if (s.style.fontWeight !== w) s.style.fontWeight = w;
      });
      if (moving || !fine) raf = requestAnimationFrame(tick);
    };
    function kick() { if (!raf) raf = requestAnimationFrame(tick); }
    const move = (e: PointerEvent) => { px = e.clientX; kick(); };
    if (fine) addEventListener('pointermove', move, { passive: true });
    return () => { io.disconnect(); removeEventListener('pointermove', move); cancelAnimationFrame(raf); };
  }, []);
  return <div className="av-word" ref={ref} aria-hidden="true">
    {[...NAME].map((ch, i) => {
      const o = i - (NAME.length - 1) / 2;
      return <span key={i} style={{ ['--o' as string]: o, ['--a' as string]: Math.abs(o) }}>{ch === ' ' ? ' ' : ch}</span>;
    })}
  </div>;
}

/** The footer. With `scene`, a lakeside of its own behind it; with `field`, the page's field draws the lake there
 *  (world/Field.tsx), so the footer only leaves room for it. */
export function Contact({ scene, field = false, note }: { scene?: ReactNode; field?: boolean; note?: ReactNode } = {}) {
  const [copied, setCopied] = useState(false);
  const timer = useRef(0);
  useEffect(() => () => clearTimeout(timer.current), []);
  const [ref, inView] = useArrive<HTMLElement>(0.2);
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(EMAIL);
      sound('detent');
      setCopied(true);
      clearTimeout(timer.current);
      timer.current = window.setTimeout(() => setCopied(false), 1900);
    } catch { window.location.href = `mailto:${EMAIL}`; }
  };
  return <footer id="contact" className={`av-contact${scene ? ' has-scene' : ''}${field ? ' has-field' : ''}${inView ? ' in' : ''}`} ref={ref} data-tone="dark" aria-labelledby="av-hello">
    {scene && <div className="av-contact-scene">{scene}</div>}
    {field && <div className="wd-later" role="img" aria-label={LATER} />}
    <div className="av-wrap">
      <div className="av-sec" data-rule=""><h2 data-quiet="0.7" id="av-hello" className="av-label">{AVENUE.hello}</h2></div>
      <div className="av-mailrow">
        <a className="av-mail" href={`mailto:${EMAIL}`} data-quiet="0.5"><span>{EMAIL.split('@')[0]}<wbr />@{EMAIL.split('@')[1]}</span></a>
        <button type="button" className={copied ? 'av-copy done' : 'av-copy'} onClick={copy} aria-live="polite" title={AVENUE.copy} data-magnet="">
          {copied
            ? <><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7.5" /></svg><span className="av-vh">{AVENUE.copied}</span></>
            : <><svg viewBox="0 0 24 24" aria-hidden="true"><rect x="8" y="8" width="12" height="12" rx="2.5" /><path d="M16 8V6.5A2.5 2.5 0 0 0 13.5 4h-7A2.5 2.5 0 0 0 4 6.5v7A2.5 2.5 0 0 0 6.5 16H8" /></svg><span className="av-vh">{AVENUE.copy}</span></>}
        </button>
        <span className={copied ? 'av-copied on' : 'av-copied'} aria-hidden="true">{AVENUE.copied}</span>
      </div>
      <div className="av-foot-row">
        <Logos label="More ways to reach me" quiet="0.75" />
        <div className="av-fine" data-quiet="0.78">
          {note}
          <p>{FOOTER.quests.label}: {FOOTER.quests.links.map((l, i) => <span key={l.href}>{i > 0 && ' · '}<A href={l.href}>{l.label}</A></span>)}</p>
          <p>{AVENUE.sign}</p>
          <a href="#top" className="av-totop"><Arrow dir="n" /><Roll text={AVENUE.top} /></a>
        </div>
      </div>
    </div>
    <Wordmark />
  </footer>;
}
