import { useLayoutEffect, useRef } from 'react';
import { clamp, finePointer, nudge, onScroll, soft } from '../avenue/feel';
import { settlePrint } from './soundscape';
import type { DrawLight } from './ScrollLight';
import './parallax.css';

export const postcard = typeof location === 'undefined' || new URLSearchParams(location.search).get('cut') !== 'quiet';

// Exact critically damped step. The spring keeps its speed through a reversal.
export function damped(rate: number) {
  let value = 0, speed = 0;
  return (target: number, dt: number) => {
    const delta = value - target;
    const c = speed + rate * delta;
    const decay = Math.exp(-rate * dt);
    value = target + (delta + c * dt) * decay;
    speed = (speed - rate * c * dt) * decay;
    if (Math.abs(value-target) + Math.abs(speed)/rate < .0001) {
      value = target;
      speed = 0;
    }
    return value;
  };
}

export function useParallax(page: string) {
  const light = useRef<DrawLight | null>(null);
  useLayoutEffect(() => {
    if (!page || !window.matchMedia) return;
    const motion = matchMedia('(prefers-reduced-motion: reduce)');
    const panels = [...document.querySelectorAll<HTMLElement>(
      '.th :is(.th-edition,.th-other li,.th-portrait,.pg-cover-in,.pg-fig,.pg-next)'
    )];
    const prints = panels.filter(panel => panel.matches('.th-edition'));
    const home = page === 'home';
    const heading = document.querySelector<HTMLElement>('.th-series .th-heading');
    const anchors = home ? ['#motion','#work','#about','.th-dusk','#contact'].map(
      selector => document.querySelector<HTMLElement>(selector)!
    ) : [];

    function start() {
      if (motion.matches) return;
      const velocity = damped(20), pan = damped(13), tilt = damped(13);
      let x = 0, y = 0, changed = false;
      let last = 0, prev = window.scrollY, focused = -1;
      let dirty = true, bounds: DOMRect[], marks: number[], end = 1, hinge = 0;
      function aim(event: PointerEvent) {
        if (event.pointerType !== 'mouse' || !finePointer()) return;
        x = 2*event.clientX/innerWidth - 1;
        y = 2*event.clientY/innerHeight - 1;
        nudge();
      }
      function rest() {
        x = y = 0;
        nudge();
      }
      function invalidate() {
        dirty = true;
        nudge();
      }
      const resize = typeof ResizeObserver !== 'undefined' && new ResizeObserver(invalidate);
      for (const el of anchors) if (resize) resize.observe(el);
      document.addEventListener('visibilitychange',invalidate);
      window.addEventListener('resize', invalidate);
      window.addEventListener('site:settle', invalidate);
      window.addEventListener('pointermove', aim, { passive: true });
      document.documentElement.addEventListener('pointerleave', rest);
      window.addEventListener('blur', rest);

      // Join the header and swing's read pass. A stationary camera only needs
      // the light uniforms, so idle frames never measure or restyle the deck.
      const stop = onScroll((scroll, vh) => {
        if (document.hidden) return;
        const now = performance.now();
        const dt = last ? clamp((now-last)/1000, .001, .064) : 1/60;
        const width = innerWidth;
        const moved = dirty || prev !== scroll || !home;
        const forward = !dirty && scroll > prev && scroll-prev < vh;
        const vel = clamp(velocity(clamp((scroll-prev)/(dt*1850), -1, 1),dt), -1, 1);
        const mx = pan(x,dt), my = tilt(y,dt);
        const settling = vel !== 0 || mx !== x || my !== y;
        last = now;
        prev = scroll;
        if (moved) {
          bounds = panels.map(panel => panel.getBoundingClientRect());
          marks = anchors.map(el => el.getBoundingClientRect().top);
          end = Math.max(1, document.documentElement.scrollHeight - vh);
          if (dirty && prints.length) hinge = parseFloat(getComputedStyle(prints[0]).top) || 0;
          if (postcard && prints.length && hinge) {
            // All four sticky boxes eventually share a top. Only the newest
            // arrival is in focus. Leave a little room for trackpad rebound.
            let next = -1;
            for (let i=0; i<prints.length; i++) {
              if (bounds[i].top <= hinge+(i === focused ? 16 : 1)) next = i;
            }
            if (forward && next > focused && bounds[next].bottom > hinge) settlePrint();
            focused = next;
          }
          dirty = false;
        }
        // The sticky heading exits at the same speed as the final print.
        const lastPrint = bounds[prints.length-1];
        const exit = heading && lastPrint && hinge && vh > 725
          ? clamp(lastPrint.top - hinge,-hinge,0) : 0;
        const draw = light.current;
        return () => {
          if (draw) draw({ now, width, vh, scroll, progress: clamp(scroll/end), marks, vel, mx, my });
          // Contact normally starts just below the pinned header, at 64px.
          // The night lake keeps its own clock while the field is stationary.
          const midnight = home && (marks[4] <= 0 || scroll >= end-1);
          if (settling || (draw && !midnight)) nudge();
          if (!moved && !settling && !changed) return;
          changed = settling;
          if (moved && heading) heading.style.setProperty('--exit',exit+'px');
          panels.forEach((panel, i) => {
            const { top, height, bottom } = bounds[i];
            if (bottom < -80 || top > vh+80 || !height) return;
            const pass = clamp((vh - 2*top - height)/(vh + height), -1, 1);
            const set = (key: string, value: number) => panel.style.setProperty(key, value.toFixed(4));
            set('--pass',pass);
            set('--mx',mx);
            set('--my',my);
            if (postcard && prints.includes(panel)) {
              const next = i+1 < prints.length ? bounds[i+1] : null;
              const overlap = next ? (bottom-next.top)/height : 0;
              set('--vel',vel);
              set('--recede',soft(overlap));
            }
          });
        };
      });
      return () => {
        stop();
        heading?.style.removeProperty('--exit');
        if (resize) resize.disconnect();
        document.removeEventListener('visibilitychange',invalidate);
        window.removeEventListener('resize', invalidate);
        window.removeEventListener('site:settle', invalidate);
        window.removeEventListener('pointermove', aim);
        document.documentElement.removeEventListener('pointerleave', rest);
        window.removeEventListener('blur', rest);
        for (const panel of panels) {
          for (const key of ['--mx','--my','--pass','--vel','--recede']) panel.style.removeProperty(key);
        }
      };
    }
    let end = start();
    const change = () => { end?.(); end = start(); };
    motion.addEventListener?.('change', change);
    return () => {
      end?.();
      motion.removeEventListener?.('change', change);
    };
  }, [page]);
  return light;
}
