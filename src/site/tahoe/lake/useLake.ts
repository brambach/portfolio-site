import { useLayoutEffect, useRef } from 'react';
import { landscape, nextFrame, prepareNight } from './landscape';
import { mountLake } from './camera';

export function useLake(light: 'sunset' | 'night') {
  const root = useRef<HTMLElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const print = useRef<HTMLImageElement>(null);

  useLayoutEffect(() => {
    if (!window.Path2D || !window.matchMedia || !window.ResizeObserver || !window.IntersectionObserver) return;
    const motion = matchMedia('(prefers-reduced-motion: reduce)');
    const el = root.current!;
    const image = print.current!;
    let dispose: (() => void) | undefined;
    let version = 0;

    async function setup() {
      const request = ++version;
      dispose?.();
      dispose = undefined;
      if (motion.matches) {
        delete el.dataset.lake;
        return;
      }
      el.dataset.lake = 'pending';
      try {
        const night = light === 'night';
        // Both prints share an outline. The bright sky gives us a clean mask
        // for the pine needles even when we're drawing the night scene.
        const mask = night ? document.querySelector<HTMLImageElement>('.th-print img') ?? new Image() : image;
        if (night && !mask.src) mask.src = '/tahoe/sunset.webp';
        // Yield before building the layers so Strict Mode can cancel its first mount.
        if (night) await Promise.all([image.decode(), mask.decode()]);
        else if (image.complete && image.naturalWidth) await Promise.resolve();
        else await image.decode();
        if (request !== version) return;
        const art = night ? await prepareNight(image,mask) : landscape(image,mask);
        if (night) await nextFrame();
        if (request !== version) return;
        dispose = mountLake(el, canvas.current!, { art, night });
        el.dataset.lake = dispose ? 'live' : 'still';
      } catch {
        if (request === version) delete el.dataset.lake;
      }
    }

    // Leave the second camera unallocated until Contact is approaching.
    let warmup: IntersectionObserver | undefined;
    function start() {
      warmup?.disconnect();
      void setup();
      motion.addEventListener('change', setup);
    }
    if (light === 'night') {
      warmup = new IntersectionObserver(([entry]) => {
        if (entry.isIntersecting) start();
      }, { rootMargin: '180% 0px' });
      warmup.observe(el);
    } else start();
    return () => {
      ++version;
      warmup?.disconnect();
      motion.removeEventListener('change', setup);
      dispose?.();
    };
  }, [light]);
  return { root, canvas, print };
}
