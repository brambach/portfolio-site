import { useEffect, useRef, useState, type ReactNode } from 'react';
import { A } from '../cobalt/parts';
import { Arrow, Logos, Roll } from './Chrome';
import { ABOUT, AVENUE, EMAIL, FEATURED, FOOTER, NAME, NUMBERS, OFF } from './copy';
import { clamp, finePointer, onScroll, reduced, soft, testing } from './feel';
import Flap from './Flap';
import Pic from './Pic';
import { tick as sound } from './tick';
import { nn, WORK, workById, type Work } from './work';

/* The home's sections under the name. Each one moves as it arrives and holds still under reduced motion. */

/** Adds "in" the first time an element is mostly on screen. */
export function useArrive<T extends HTMLElement>(threshold = 0.25) {
  const ref = useRef<T>(null);
  const [inView, setIn] = useState(false);
  useEffect(() => {
    const el = ref.current;
    if (!el || typeof IntersectionObserver !== 'function') { setIn(true); return; }
    const io = new IntersectionObserver(([e]) => { if (e.isIntersecting) { setIn(true); io.disconnect(); } }, { threshold, rootMargin: '0px 0px -6% 0px' });
    io.observe(el);
    return () => io.disconnect();
  }, [threshold]);
  return [ref, inView] as const;
}

/** Words that ink in one by one as the page scrolls through them. Each word comes up gradually across the two before it
 *  finish, so the ink runs along the line like a wave instead of ticking word by word, and stops when the scroll does. */
export function Scrub({ text, className, as: Tag = 'p' }: { text: string; className?: string; as?: 'p' | 'blockquote' }) {
  const ref = useRef<HTMLElement>(null);
  const words = text.split(' ');
  useEffect(() => {
    const el = ref.current;
    if (!el || reduced() || testing()) return;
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
  return <Tag ref={ref as never} className={className}>
    {words.map((w, i) => <span key={i} className="w" style={{ ['--i' as string]: i }}>{w}{i < words.length - 1 ? ' ' : ''}</span>)}
  </Tag>;
}

/** The round number at the head of each project, like the bullet on a line's sign. */
export const Bullet = ({ n }: { n: number }) => <span className="av-bullet" aria-hidden="true">{n}</span>;

/* --- the work, big --------------------------------------------------------------------------------------------- */

/** One project, big: its words hold still on the left while its picture passes on the right. The picture opens from a
 *  slit as it arrives and drifts inside its frame as it passes. Words and picture come up to full ink and full color as
 *  the picture nears the middle of the screen and go back down as it leaves, by the scroll, so one project is always
 *  the one in front and the hand between them is never a switch. */
function Feature({ w, i }: { w: Work; i: number }) {
  const li = useRef<HTMLLIElement>(null), pic = useRef<HTMLDivElement>(null);
  const [inView, setIn] = useState(false);

  useEffect(() => {
    const el = li.current, p = pic.current;
    if (!el || !p) return;
    if (testing() || typeof IntersectionObserver !== 'function') { setIn(true); return; }
    const io = new IntersectionObserver(([e]) => { if (e.isIntersecting) { setIn(true); io.disconnect(); } }, { threshold: 0.08 });
    io.observe(p);
    const still = reduced();
    let lp = -1, lf = -1;
    const stop = onScroll((_, vh) => {
      const r = p.getBoundingClientRect();
      const at = clamp((vh - r.top) / (vh + r.height));
      // How far the picture's middle is from the screen's, 0 there and 1 at the top or bottom edge.
      const off = Math.abs((r.top + r.height / 2) / vh - 0.5) * 2;
      // Two pictures in a row cross over: the one leaving is at half as the next one comes in at half.
      const f = 1 - soft((off - 0.6) / 0.52);
      const moveP = !still && Math.abs(at - lp) > 0.0005, moveF = Math.abs(f - lf) > 0.002;
      if (!moveP && !moveF) return;
      if (moveP) lp = at;
      if (moveF) lf = f;
      return () => {
        if (moveP) el.style.setProperty('--p', at.toFixed(4));
        if (moveF) el.style.setProperty('--f', f.toFixed(3));
      };
    });
    return () => { io.disconnect(); stop(); };
  }, []);

  const body = <>
    <span className="av-f-frame"><Pic src={w.img} alt={w.alt} sizes="(max-width: 760px) calc(100vw - 40px), 64vw" loading="lazy" decoding="async" data-handover={w.href ? w.id : undefined} /></span>
  </>;
  return <li ref={li} className={`av-f${inView ? ' in' : ''}`}>
    <div className="av-f-text">
      <p className="av-f-head"><Bullet n={i + 1} /><span className="av-mono">{w.kind}</span></p>
      <h3 className="av-f-name">{w.href ? <a href={w.href}>{w.name}</a> : w.name}</h3>
      <p className="av-f-line">{w.line}</p>
      <p className="av-f-meta av-mono"><span>{w.status}</span><span>{w.year}</span></p>
      {w.href && <a href={w.href} className="av-link" tabIndex={-1} aria-hidden="true"><span>{AVENUE.read}</span><Arrow dir="e" /></a>}
    </div>
    <div className="av-f-pic" ref={pic}>
      {w.href ? <a href={w.href} tabIndex={-1}>{body}</a> : body}
    </div>
  </li>;
}

export function Featured() {
  const list = FEATURED.map(id => workById(id)!);
  return <section id="work" className="av-work" data-tone="dark" aria-labelledby="av-work">
    <div className="av-wrap">
      <div className="av-sec"><h2 id="av-work" className="av-label">{AVENUE.work}</h2><span className="av-label">{nn(list.length - 1)}</span></div>
      <ol className="av-feat">{list.map((w, i) => <Feature key={w.id} w={w} i={i} />)}</ol>
    </div>
  </section>;
}

/* --- the numbers, on a station board --------------------------------------------------------------------------- */

export function Board() {
  const [ref, inView] = useArrive<HTMLElement>(0.3);
  return <section className={inView ? 'av-board in' : 'av-board'} ref={ref} data-tone="dark" aria-labelledby="av-num">
    <div className="av-wrap">
      <div className="av-sec"><h2 id="av-num" className="av-label">{AVENUE.numbers}</h2></div>
      <ul className="av-board-grid">
        {NUMBERS.map((x, i) => {
          const shown = x.n.toLocaleString('en-US');
          return <li key={x.k} style={{ ['--i' as string]: i }}>
            <a href={x.href} className="cell">
              <span className="big"><Flap value={shown} go={inView} delay={i * 140} />{x.plus && <span className="plus">+</span>}{x.unit && <span className="unit">{x.unit}</span>}</span>
              <span className="av-vh">{shown}{x.plus ? '+' : ''}{x.unit ? ` ${x.unit}` : ''}</span>
              <span className="k">{x.k}</span>
            </a>
          </li>;
        })}
      </ul>
    </div>
  </section>;
}

/* --- the rest of the work, as a list ----------------------------------------------------------------------------- */

/** Every other project as a row. On a computer its picture follows the pointer down the list and leans into the turn. */
export function More() {
  const box = useRef<HTMLDivElement>(null), float = useRef<HTMLDivElement>(null);
  const [hover, setHover] = useState<number | null>(null);
  const [ref, inView] = useArrive<HTMLElement>(0.1);
  const rest = WORK.filter(w => !(FEATURED as readonly string[]).includes(w.id));

  useEffect(() => {
    const el = box.current, f = float.current;
    if (!el || !f || !finePointer() || testing()) return;
    let x = 0, y = 0, fx = 0, fy = 0, vx = 0, raf = 0, on = false;
    const still = reduced();
    const tick = () => {
      raf = 0;
      const dx = x - fx;
      fx += dx * (still ? 1 : 0.15); fy += (y - fy) * (still ? 1 : 0.15);
      vx = vx * 0.8 + dx * 0.2;
      f.style.transform = `translate3d(${fx}px, ${fy}px, 0) translate(-50%, -50%) rotate(${clamp(vx * 0.1, -8, 8).toFixed(2)}deg)`;
      if (on && (Math.abs(dx) > 0.1 || Math.abs(vx) > 0.05)) raf = requestAnimationFrame(tick);
    };
    const move = (e: PointerEvent) => {
      const r = el.getBoundingClientRect();
      x = e.clientX - r.left; y = e.clientY - r.top;
      if (!on) { on = true; fx = x; fy = y; }
      if (!raf) raf = requestAnimationFrame(tick);
    };
    const leave = () => { on = false; };
    el.addEventListener('pointermove', move);
    el.addEventListener('pointerleave', leave);
    return () => { el.removeEventListener('pointermove', move); el.removeEventListener('pointerleave', leave); cancelAnimationFrame(raf); };
  }, []);

  return <section className={inView ? 'av-more in' : 'av-more'} ref={ref} data-tone="light" aria-labelledby="av-more">
    <div className="av-wrap">
      <div className="av-sec"><h2 id="av-more" className="av-label">{AVENUE.more}</h2><span className="av-label">{nn(rest.length - 1)}</span></div>
      <div className="av-more-box" ref={box} onPointerLeave={() => setHover(null)}>
        <div className={hover === null ? 'av-float' : 'av-float on'} ref={float} aria-hidden="true">
          {rest.map((w, i) => <Pic key={w.id} src={w.img} alt="" sizes="420px" loading="lazy" decoding="async" className={hover === i ? 'on' : undefined} data-handover={w.href ? w.id : undefined} />)}
        </div>
        <ul className="av-rows">
          {rest.map((w, i) => {
            const body = <>
              <span className="n av-mono">{nn(i + FEATURED.length)}</span>
              <span className="th" aria-hidden="true"><Pic src={w.img} alt="" sizes="96px" loading="lazy" decoding="async" data-handover={w.href ? w.id : undefined} /></span>
              <span className="nm"><span data-handover-title={w.href ? w.id : undefined}>{w.name}</span></span>
              <span className="ln">{w.line}</span>
              <span className="kd av-mono">{w.kind}{!w.href && <span className="kd-st"><span className="av-vh">, </span>{w.status}</span>}</span>
              <span className="st av-mono">{w.status}</span>
              <span className="go" aria-hidden="true">{w.href ? <Arrow dir="e" /> : null}</span>
            </>;
            return <li key={w.id} style={{ ['--i' as string]: i }} onPointerEnter={() => setHover(i)}>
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
  return <figure className="av-portrait" ref={ref}>
    <img src="/home/headshot.webp" alt={`${NAME}, smiling, in a dark green polo`} width={480} height={480} loading="lazy" decoding="async" />
  </figure>;
}

export function About() {
  const [ref, inView] = useArrive<HTMLElement>(0.15);
  return <section id="about" className={inView ? 'av-about in' : 'av-about'} ref={ref} data-tone="light" aria-labelledby="av-about">
    <div className="av-wrap av-about-grid">
      <div className="av-sec"><h2 id="av-about" className="av-label">{ABOUT.title}</h2></div>
      <Scrub text={ABOUT.body[0]} className="av-about-lead" />
      <Portrait />
      <div className="av-about-text">
        {ABOUT.body.slice(1).map(p => <p key={p}>{p}</p>)}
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

export function Contact() {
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
  return <footer id="contact" className={inView ? 'av-contact in' : 'av-contact'} ref={ref} data-tone="dark" aria-labelledby="av-hello">
    <div className="av-wrap">
      <div className="av-sec"><h2 id="av-hello" className="av-label">{AVENUE.hello}</h2></div>
      <div className="av-mailrow">
        <a className="av-mail" href={`mailto:${EMAIL}`}><span>{EMAIL.split('@')[0]}<wbr />@{EMAIL.split('@')[1]}</span></a>
        <button type="button" className={copied ? 'av-copy done' : 'av-copy'} onClick={copy} aria-live="polite" title={AVENUE.copy} data-magnet="">
          {copied
            ? <><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7.5" /></svg><span className="av-vh">{AVENUE.copied}</span></>
            : <><svg viewBox="0 0 24 24" aria-hidden="true"><rect x="8" y="8" width="12" height="12" rx="2.5" /><path d="M16 8V6.5A2.5 2.5 0 0 0 13.5 4h-7A2.5 2.5 0 0 0 4 6.5v7A2.5 2.5 0 0 0 6.5 16H8" /></svg><span className="av-vh">{AVENUE.copy}</span></>}
        </button>
        <span className={copied ? 'av-copied on' : 'av-copied'} aria-hidden="true">{AVENUE.copied}</span>
      </div>
      <div className="av-foot-row">
        <Logos label="More ways to reach me" />
        <div className="av-fine">
          <p>{FOOTER.quests.label}: {FOOTER.quests.links.map((l, i) => <span key={l.href}>{i > 0 && ' · '}<A href={l.href}>{l.label}</A></span>)}</p>
          <p>{AVENUE.sign}</p>
          <a href="#top" className="av-totop"><Arrow dir="n" /><Roll text={AVENUE.top} /></a>
        </div>
      </div>
    </div>
    <Wordmark />
  </footer>;
}
