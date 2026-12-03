import { useEffect, useRef } from 'react';
import { finePointer, reduced, testing } from '../avenue/feel';

/* The page under everything is the same panel the lake is drawn on, unlit: a faint grid of dots (world.css). On a
   computer the pointer carries a small lamp across it, lighting the dots near it in the season's light. The lamp is a
   small box that moves with the pointer, its dots kept on the page's grid, so a move is only ever a transform and a
   little repaint. */

const PITCH = 13;
const SIZE = 340;

export default function Lamp() {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = ref.current;
    if (!el || testing() || !finePointer()) return;
    let cx = -1e4, cy = -1e4, raf = 0, on = false;
    const mod = (v: number) => ((v % PITCH) + PITCH) % PITCH;
    const place = () => {
      raf = 0;
      const host = el.offsetParent as HTMLElement | null;
      const r = host?.getBoundingClientRect();
      if (!r) return;
      // In the page's own coordinates, so the lamp's dots sit on the page's dots.
      const x = cx - r.left - SIZE / 2, y = cy - r.top - SIZE / 2;
      el.style.transform = `translate3d(${x.toFixed(1)}px, ${y.toFixed(1)}px, 0)`;
      el.style.backgroundPosition = `${mod(-x).toFixed(1)}px ${mod(-y).toFixed(1)}px`;
    };
    const kick = () => { if (!raf) raf = requestAnimationFrame(place); };
    const move = (e: PointerEvent) => {
      cx = e.clientX; cy = e.clientY;
      if (!on) { on = true; el.classList.add('on'); }
      kick();
    };
    const gone = () => { on = false; el.classList.remove('on'); };
    addEventListener('pointermove', move, { passive: true });
    addEventListener('scroll', kick, { passive: true });
    document.documentElement.addEventListener('pointerleave', gone);
    if (reduced()) el.classList.add('still');
    return () => { removeEventListener('pointermove', move); removeEventListener('scroll', kick); document.documentElement.removeEventListener('pointerleave', gone); cancelAnimationFrame(raf); };
  }, []);
  return <div className="wd-lamp" ref={ref} aria-hidden="true" />;
}
