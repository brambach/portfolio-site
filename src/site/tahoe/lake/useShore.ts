import { useLayoutEffect, useRef } from 'react';

/** Runs the live water on a canvas over its still. `data-lake` says which one is showing. */
export function useShore() {
  const root = useRef<HTMLElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  useLayoutEffect(() => {
    if (!window.WebGL2RenderingContext || !window.matchMedia || !window.ResizeObserver || !window.IntersectionObserver) return;
    const el = root.current!, motion = matchMedia('(prefers-reduced-motion: reduce)');
    let run: AbortController | undefined;
    const still = () => { delete el.dataset.lake; };
    function start() {
      run?.abort();
      still();
      if (motion.matches) return;
      const { signal } = run = new AbortController();
      void import('./shore').then(({ mountShore }) => {
        if (!signal.aborted) return mountShore(el, canvas.current!, signal, () => { el.dataset.lake = 'live'; }, still);
      }).catch(still);
    }
    start();
    motion.addEventListener('change', start);
    return () => {
      motion.removeEventListener('change', start);
      run?.abort();
    };
  }, []);
  return { root, canvas };
}
