import { useEffect } from 'react';
import { clamp, onScroll } from '../avenue/feel';

/** Moves the planes in planes.css for a browser that can't run them off the scroll itself. */
export function usePlanes() {
  useEffect(() => {
    if (!window.CSS?.supports || CSS.supports('animation-timeline: view()')) return;
    const passes = [...document.querySelectorAll<HTMLElement>('.th-pass')];
    return onScroll((_, height) => {
      const at = passes.map(el => {
        const r = el.getBoundingClientRect();
        return clamp((height - r.top) / (height + r.height));
      });
      return () => passes.forEach((el, i) => el.style.setProperty('--by', at[i].toFixed(4)));
    });
  }, []);
}
