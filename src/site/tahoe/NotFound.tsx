import { useEffect, useRef } from 'react';
import './hero.css';
import './lost.css';
import { useAvenuePage } from '../avenue/Chrome';
import { reduced } from '../avenue/feel';
import { impulseEvent, type Impulse } from './lake/impulse';
import { useLake } from './lake/useLake';
import { Header } from './Shared';

/* The ball from the home page, hit a little too well. It comes in over the name, skips twice and goes under, and the
   lake takes it from there. Tap the water to skip a stone of your own. */

/** Where it touches, in the lake's own coordinates (lake/impulse.ts), and how long it's in the air before that. */
const SKIPS = [{ u: .43, v: .245, air: .62, high: 0 }, { u: .508, v: .165, air: .44, high: 7.2 }, { u: .562, v: .108, air: .31, high: 3.1 }];

/** The same point on the picture, in percent. The camera holds still here, so this is the scene's own math at rest. */
const place = (u: number, v: number) => [
  (u * 1586 * 1.025 - 19.75) / 15.86,
  ((621 + 450 * v) * 1.025 - 15.55) / 9.92,
] as const;

function throwIn(ball: HTMLElement) {
  let from: readonly [number, number] = [6, -12], start = 0, i = 0, raf = 0;
  const step = (now: number) => {
    start ||= now;
    const { u, v, air, high } = SKIPS[i];
    const to = place(u, v), t = Math.min(1, (now - start) / 1000 / air);
    // The first leg is a long fall. After that each hop is lower than the last.
    const drop = high ? t : t * t, lift = high * 4 * t * (1 - t);
    ball.style.left = from[0] + (to[0] - from[0]) * t + '%';
    ball.style.top = from[1] + (to[1] - from[1]) * drop - lift + '%';
    ball.style.scale = String(1.5 - .28 * (i + t));
    ball.style.opacity = '1';
    if (t === 1) {
      const last = i === SKIPS.length - 1;
      const detail: Impulse = { u, v, strength: last ? .92 : .5, radius: last ? .03 : .021, night: false };
      window.dispatchEvent(new CustomEvent(impulseEvent, { detail }));
      if (last) { ball.style.opacity = '0'; return; }
      from = to;
      start = now;
      i++;
    }
    raf = requestAnimationFrame(step);
  };
  raf = requestAnimationFrame(step);
  return () => cancelAnimationFrame(raf);
}

export default function NotFound() {
  useAvenuePage('Page not found, Bryce Rambach');
  const { root, canvas, print } = useLake('sunset');
  const ball = useRef<HTMLSpanElement>(null);
  useEffect(() => {
    const el = root.current!;
    if (reduced() || typeof MutationObserver !== 'function') return;
    let stop: (() => void) | undefined, timer = 0;
    // Wait for the water. There's no point hitting it before it can answer.
    const ready = () => {
      if (el.dataset.lake !== 'live') return;
      watch.disconnect();
      timer = window.setTimeout(() => { stop = throwIn(ball.current!); }, 900);
    };
    const watch = new MutationObserver(ready);
    watch.observe(el, { attributes: true, attributeFilter: ['data-lake'] });
    ready();
    return () => { watch.disconnect(); clearTimeout(timer); stop?.(); };
  }, [root]);
  return <div className="av th"><Header />
    <main id="main" tabIndex={-1}>
      <section ref={root} className="th-hero th-lost" aria-labelledby="th-lost">
        <div className="th-view"><div className="th-print">
          <img ref={print} src="/tahoe/sunset.webp" alt="" />
          <canvas ref={canvas} className="th-lake" aria-hidden="true" />
          <span ref={ball} className="th-lost-ball" aria-hidden="true" />
        </div></div>
        <div className="th-intro">
          <h1 id="th-lost">That one’s <em>in the lake.</em></h1>
          <p>This page doesn’t exist. Take your drop <a href="/">back home</a>.</p>
        </div>
      </section>
    </main>
  </div>;
}
