import { useEffect, useRef, useState, type KeyboardEvent, type PointerEvent } from 'react';
import { Arrow } from '../avenue/Chrome';
import { NAME, VELENIC } from '../avenue/copy';
import { reduced } from '../avenue/feel';
import { tick } from '../avenue/tick';
import { clock } from './clock';
import { createLake, type Lake } from './lake';
import { bodies, layoutFor } from './layout';
import { clockFor, css, lightAt, partOfDay, wrap24 } from './sky';
import './hero.css';

// The lights worth stopping at, in the order a day gives them. A tap on the sun goes to the next one.
const STOPS = [6.25, 9.5, 12, 15.5, 17.35, 18.15, 19.05, 22.5];
const nextStop = (hs: number) => { const h = wrap24(hs); return STOPS.find(s => s > h + .25) ?? STOPS[0]; };

export default function Hero({ onNight, hot }: { onNight: (night: boolean) => void; hot: number }) {
  const root = useRef<HTMLElement>(null), canvas = useRef<HTMLCanvasElement>(null), handle = useRef<HTMLButtonElement>(null), car = useRef<HTMLAnchorElement>(null);
  const lake = useRef<Lake | null>(null);
  const [live, setLive] = useState(true);
  const [label, setLabel] = useState(() => ({ time: clockFor(clock.get()), part: partOfDay(clock.get()), held: clock.held() }));

  useEffect(() => { lake.current?.hot(hot); }, [hot]);

  useEffect(() => {
    const el = root.current!, cv = canvas.current!;
    const engine = createLake(cv, clock.get(), { still: reduced() });
    lake.current = engine;
    if (!engine) setLive(false);
    engine?.ready.then(() => el.classList.add('printed'), () => setLive(false));
    const fail = () => setLive(false);
    cv.addEventListener('lake:lost', fail);

    let night = lightAt(clock.get()).night > .5, shown = '';
    const theme = document.querySelector('meta[name="theme-color"]');
    onNight(night);
    const paint = (hs: number) => {
      engine?.set(hs);
      const light = lightAt(hs);
      el.style.setProperty('--sky-ink', css(light.ink));
      el.style.setProperty('--sky-top', css(light.top));
      if (window.scrollY < 40) theme?.setAttribute('content', css(light.top));
      // Where the handle goes: on the sun while it's up, on the moon after.
      const lay = engine?.layout() ?? layoutFor(el.clientWidth, el.clientHeight);
      const b = bodies(lay, light), body = light.sunAlt > -.1 ? b.sun : b.moon;
      const h = handle.current!;
      h.style.transform = `translate(${body[0] * el.clientWidth}px, ${Math.min(body[1], lay.orbit.cy) * el.clientHeight}px) translate(-50%, -50%)`;
      h.dataset.body = light.sunAlt > -.1 ? 'sun' : 'moon';
      const c = car.current!;
      c.style.left = lay.car[0] * 100 + '%'; c.style.top = lay.car[1] * 100 + '%'; c.style.width = lay.car[2] * 100 + '%'; c.style.height = lay.car[3] * 100 + '%';
      const dark = night ? light.night > .42 : light.night > .58;
      if (dark !== night) { night = dark; onNight(dark); }
      const time = clockFor(hs);
      if (time + clock.held() !== shown) { shown = time + clock.held(); setLabel({ time, part: partOfDay(hs), held: clock.held() }); }
    };
    paint(clock.get());
    const off = clock.subscribe(paint);
    const resize = new ResizeObserver(() => paint(clock.get())); resize.observe(el);
    const move = (e: globalThis.PointerEvent) => {
      if (e.pointerType !== 'mouse' || reduced()) return;
      const r = el.getBoundingClientRect();
      engine?.lean(((e.clientX - r.left) / r.width) * 2 - 1, ((e.clientY - r.top) / r.height) * 2 - 1);
    };
    el.addEventListener('pointermove', move);
    return () => { off(); resize.disconnect(); el.removeEventListener('pointermove', move); cv.removeEventListener('lake:lost', fail); engine?.destroy(); };
  }, [onNight]);

  // Dragging the sun. Across the sky it stays under the finger; past the ridge the hour keeps turning.
  // The sky is a wheel with its hub on the ridge. Take the sun or the moon and turn it: the hand's angle
  // about the hub is the hour, so the disc stays under the finger and a full turn is a full day.
  const drag = useRef<{ x: number; y: number; a: number; hs: number; t: number; v: number; moved: boolean } | null>(null);
  const angle = (e: { clientX: number; clientY: number }) => {
    const el = root.current!, r = el.getBoundingClientRect(), o = (lake.current?.layout() ?? layoutFor(r.width, r.height)).orbit;
    return Math.atan2((o.cy - (e.clientY - r.top) / r.height) / o.ry, (o.cx - (e.clientX - r.left) / r.width) / o.rx);
  };
  const down = (e: PointerEvent<HTMLButtonElement>) => {
    if (e.button !== 0) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    drag.current = { x: e.clientX, y: e.clientY, a: angle(e), hs: clock.get(), t: e.timeStamp, v: 0, moved: false };
    clock.hold(clock.get());
  };
  const moving = (e: PointerEvent<HTMLButtonElement>) => {
    const d = drag.current; if (!d) return;
    if (Math.hypot(e.clientX - d.x, e.clientY - d.y) > 4 && !d.moved) { d.moved = true; e.currentTarget.classList.add('turning'); }
    if (!d.moved) return;
    const a = angle(e);
    let turn = a - d.a; if (turn > Math.PI) turn -= 2 * Math.PI; if (turn < -Math.PI) turn += 2 * Math.PI;
    const hours = (turn * 12) / Math.PI, dt = Math.max(1, e.timeStamp - d.t) / 1000;
    d.v = d.v * .55 + (hours / dt) * .45; d.a = a; d.t = e.timeStamp; d.hs += hours;
    clock.hold(d.hs);
  };
  const up = (e: PointerEvent<HTMLButtonElement>) => {
    const d = drag.current; if (!d) return; drag.current = null;
    e.currentTarget.classList.remove('turning');
    if (!d.moved) { tick('soft'); clock.go(nextStop(clock.get()), true); return; }
    if (e.timeStamp - d.t < 90 && !reduced()) clock.fling(d.v);
  };
  const key = (e: KeyboardEvent) => {
    const by: Record<string, number> = { ArrowRight: .25, ArrowUp: .25, ArrowLeft: -.25, ArrowDown: -.25, PageUp: 1, PageDown: -1 };
    if (e.key in by) { e.preventDefault(); clock.hold(wrap24(clock.get() + by[e.key])); }
    else if (e.key === 'Home') { e.preventDefault(); clock.go(6.25); }
    else if (e.key === 'End') { e.preventDefault(); clock.go(18.15); }
    else if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); clock.go(nextStop(clock.get()), true); }
  };

  return <section ref={root} id="top" className={'pl-hero' + (live ? '' : ' still')} aria-labelledby="pl-name">
    <canvas ref={canvas} className="pl-lake" aria-hidden="true" />
    <img className="pl-poster" src="/plates/poster.webp" loading="lazy" alt="A green 911 on a winding road above Lake Tahoe, a tall pine at the roadside and the snow-covered Sierra across the water." />
    <button ref={handle} type="button" className="pl-sun" role="slider" aria-label="Time of day at the lake"
      aria-valuemin={0} aria-valuemax={24} aria-valuenow={Math.round(wrap24(clock.get()) * 4) / 4} aria-valuetext={`${label.time}, ${label.part}`}
      onPointerDown={down} onPointerMove={moving} onPointerUp={up} onPointerCancel={up} onKeyDown={key}><span aria-hidden="true">{label.time}, Lake Tahoe</span></button>
    <a ref={car} className="pl-drive" href="/drive" aria-label="Drive the 911"><span className="pl-tip">Take the wheel <Arrow /></span></a>
    <div className="pl-intro">
      <h1 id="pl-name" aria-label={NAME}><span>Bryce</span> <em>Rambach</em></h1>
      <p>Product engineer and founder of <a href={VELENIC.href} target="_blank" rel="noreferrer">Velenic<Arrow /></a>.<br />I build AI systems that feel good to use.</p>
    </div>
    <div className="pl-foot">
      <a href="#work" className="pl-down"><Arrow dir="s" />Selected work</a>
      {label.held && <button type="button" className="pl-now" onClick={() => { tick('soft'); clock.now(); }}>Back to now</button>}
    </div>
  </section>;
}
