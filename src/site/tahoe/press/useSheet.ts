import { useLayoutEffect, useRef } from 'react';
import { finePointer } from '../../avenue/feel';
import { leavePress, takePress, type Print } from './press';

/* A finished print, holding still. With a pointer over it the low light follows the hand across the ink, and what would
   move in the picture does: wind in the field, fog, lit windows, the swell. When the hand leaves, all of it slows to a
   stop where it is. */

function run(id: Print, piece: HTMLElement, box: HTMLElement, canvas: HTMLCanvasElement) {
  const ctx = canvas.getContext('2d', { alpha: false });
  const press = ctx && takePress();
  if (!ctx || !press) return;
  const bed = box.querySelector<HTMLElement>('.th-plate')!;
  const hand = { x: -1e4, y: -1e4, on: false };
  let ready = false, over = false, raf = 0, last = 0, clock = 3, stir = 0, angle = .95;
  let across = 1, down = 1, crop: [number, number, number, number] = [0, 0, 1, 1];

  function fail() {
    over = true;
    cancelAnimationFrame(raf);
    delete box.dataset.press;
  }
  const near = new IntersectionObserver(([entry]) => {
    if (!entry.isIntersecting) return;
    near.disconnect();
    press.load(id).then(() => { if (!over) { ready = true; measure(); } }, fail);
  }, { rootMargin: '120% 0px' });
  near.observe(piece);

  function measure() {
    if (over || !ready) return;
    // Whole pixels, rounded up, so the picture is never stretched to fit. The sheet trims what's over.
    const sheet = getComputedStyle(box), plate = getComputedStyle(bed);
    across = Math.ceil(parseFloat(sheet.width));
    down = Math.ceil(parseFloat(sheet.height));
    if (!across || !down) return;
    canvas.style.width = `${across}px`;
    canvas.style.height = `${down}px`;
    const wide = parseFloat(plate.width), tall = parseFloat(plate.height);
    crop = [-parseFloat(plate.left) / wide, -parseFloat(plate.top) / tall, across / wide, down / tall];
    const scale = Math.min(devicePixelRatio, 2, Math.sqrt(2_400_000 / (across * down)));
    canvas.width = Math.round(across * scale);
    canvas.height = Math.round(down * scale);
    draw();
  }
  function draw() {
    const ok = press!.draw(ctx!, id, {
      width: canvas.width, height: canvas.height, across, down, crop, time: clock,
      rake: [Math.cos(angle), Math.sin(angle)], hand: [hand.x, hand.y],
    });
    if (ok) box.dataset.press = 'on'; else fail();
  }
  function frame(now: number) {
    raf = 0;
    const dt = last ? Math.min(.05, (now - last) / 1000) : 1 / 60;
    last = now;
    stir += ((hand.on ? 1 : 0) - stir) * (1 - Math.exp(-dt * (hand.on ? 7 : 3.2)));
    const aim = hand.on ? .25 + 1.5 * hand.x / across : .95;
    angle += (aim - angle) * (1 - Math.exp(-dt * 9));
    clock += dt * stir;
    draw();
    if (!over && !document.hidden && (hand.on || stir > .004 || Math.abs(aim - angle) > .002)) raf = requestAnimationFrame(frame);
    else last = 0;
  }
  const wake = () => { if (ready && !over && !raf) raf = requestAnimationFrame(frame); };

  const size = new ResizeObserver(measure);
  size.observe(box);
  function move(e: PointerEvent) {
    if (e.pointerType !== 'mouse' || !finePointer()) return;
    const r = box.getBoundingClientRect();
    hand.x = e.clientX - r.left;
    hand.y = e.clientY - r.top;
    hand.on = true;
    wake();
  }
  const leave = () => { hand.on = false; hand.x = hand.y = -1e4; wake(); };
  // The link covers the print, so the piece around both is what hears the pointer.
  piece.addEventListener('pointermove', move);
  piece.addEventListener('pointerleave', leave);

  return () => {
    fail();
    near.disconnect();
    size.disconnect();
    piece.removeEventListener('pointermove', move);
    piece.removeEventListener('pointerleave', leave);
    leavePress();
  };
}

/** Without WebGL, or with reduced motion, the picture itself is there and nothing plays. */
export function useSheet(id: Print) {
  const art = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  useLayoutEffect(() => {
    if (!window.matchMedia || !window.WebGL2RenderingContext || !window.createImageBitmap || !window.IntersectionObserver || !window.ResizeObserver) return;
    const motion = matchMedia('(prefers-reduced-motion: reduce)');
    const piece = art.current!.closest<HTMLElement>('.th-piece') ?? art.current!;
    let stop: (() => void) | undefined;
    function start() {
      stop?.();
      stop = motion.matches ? undefined : run(id, piece, art.current!, canvas.current!);
    }
    start();
    motion.addEventListener?.('change', start);
    return () => {
      stop?.();
      motion.removeEventListener?.('change', start);
    };
  }, [id]);
  return { art, canvas };
}
