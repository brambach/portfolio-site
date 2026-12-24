import { useLayoutEffect, useRef } from 'react';
import { clamp, finePointer, onScroll } from '../../avenue/feel';
import { leavePress, PIVOT, takePress, type Print } from './press';

/* A print is a window. It goes down back to front as you reach it, and the far hills lag behind the page as it goes by.
   With a pointer over it you can look around inside: the picture leans, the low light follows the hand across the ink,
   and what would move does. Wind in the field, fog, lit windows, the swell. When the hand and the page both stop, so
   does everything here. */

/** The most the far side slides over a whole pass up the screen and across a hand, in plates. The CSS prints the plate a
 *  little bigger than the sheet to make room for it (--room in prints.css). */
const RISE = .046, SWAY = .020;
/** How deep the village is in Psyche's print, so the thread stays on its windows. */
const VILLAGE = .44;
/** How long the wind keeps up after the hand stops, in milliseconds. */
const REST = 3500;

function run(id: Print, piece: HTMLElement, box: HTMLElement, canvas: HTMLCanvasElement) {
  const ctx = canvas.getContext('2d', { alpha: false });
  const press = ctx && takePress();
  if (!ctx || !press) return;
  const bed = box.querySelector<HTMLElement>('.th-plate')!;
  const hand = { x: -1e4, y: -1e4, on: false, moved: 0 };
  let ready = false, over = false, raf = 0, last = 0, clock = 3, stir = 0, angle = .95;
  let pass = 0, goal = 0, side = 0, nod = 0, printed = 0, inked = 0, seen = false, late = 0, budget = 2_400_000;
  let across = 1, down = 1, crop: [number, number, number, number] = [0, 0, 1, 1];

  function fail() {
    over = true;
    cancelAnimationFrame(raf);
    delete box.dataset.press;
  }
  const near = new IntersectionObserver(([entry]) => {
    if (!entry.isIntersecting) return;
    near.disconnect();
    press.load(id).then(() => {
      if (over) return;
      ready = true;
      // Already being looked at: it's a finished picture, so it doesn't get taken away and printed again.
      if (piece.getBoundingClientRect().top < innerHeight) printed = inked = 1;
      pass = goal;
      measure();
    }, fail);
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
    const scale = Math.min(devicePixelRatio, 2, Math.sqrt(budget / (across * down)));
    canvas.width = Math.round(across * scale);
    canvas.height = Math.round(down * scale);
    draw();
  }
  function draw() {
    const ok = press!.draw(ctx!, id, {
      width: canvas.width, height: canvas.height, across, down, crop, time: clock,
      rake: [Math.cos(angle), Math.sin(angle)], hand: [hand.x, hand.y],
      lean: [side * SWAY, pass * RISE + nod * SWAY * .6], printed,
    });
    if (id === 'psyche') box.style.setProperty('--sway', `${(-side * SWAY * (VILLAGE - PIVOT) * across / crop[2]).toFixed(2)}px ${(-(pass * RISE + nod * SWAY * .6) * (VILLAGE - PIVOT) * down / crop[3]).toFixed(2)}px`);
    if (ok) box.dataset.press = 'on'; else fail();
  }
  function frame(now: number) {
    raf = 0;
    const gap = last ? now - last : 16, dt = Math.min(.05, gap / 1000);
    last = now;
    // Late frames get a softer print, not a slower page.
    late = gap < 120 ? late * .92 + gap * .08 : late;
    if (late > 25 && budget > 700_000) { budget *= .6; late = 0; measure(); }
    // A mouse left lying on a print isn't looking at it.
    const awake = hand.on && now - hand.moved < REST;
    stir += ((awake ? 1 : 0) - stir) * (1 - Math.exp(-dt * (awake ? 7 : 2.2)));
    const aim = hand.on ? .25 + 1.5 * hand.x / across : .95;
    angle += (aim - angle) * (1 - Math.exp(-dt * 9));
    clock += dt * stir;
    const follow = 1 - Math.exp(-dt * 16), look = 1 - Math.exp(-dt * 6);
    const x = hand.on ? clamp(2 * hand.x / across - 1, -1, 1) : 0, y = hand.on ? clamp(2 * hand.y / down - 1, -1, 1) : 0;
    pass += (goal - pass) * follow;
    side += (x - side) * look;
    nod += (y - nod) * look;
    printed += (inked - printed) * (1 - Math.exp(-dt * 7));
    if (inked - printed < .002) printed = inked;
    draw();
    if (!over && !document.hidden && seen && (awake || stir > .004 || Math.abs(aim - angle) > .002
      || Math.abs(goal - pass) > .0008 || Math.abs(x - side) + Math.abs(y - nod) > .002 || printed !== inked)) raf = requestAnimationFrame(frame);
    else last = 0;
  }
  const wake = () => { if (ready && !over && !raf) raf = requestAnimationFrame(frame); };

  // Where the sheet is on its way up the screen, -1 as it comes in to 1 as it goes. It only ever prints forward.
  const stop = onScroll((_, height) => {
    const r = box.getBoundingClientRect();
    return () => {
      seen = r.bottom > -40 && r.top < height + 40;
      goal = clamp((height / 2 - r.top - r.height / 2) / ((height + r.height) / 2), -1, 1);
      inked = Math.max(inked, clamp((height * .98 - r.top) / Math.min(height * .62, r.height * .95)));
      if (seen) wake();
    };
  });
  const size = new ResizeObserver(measure);
  size.observe(box);
  function move(e: PointerEvent) {
    if (e.pointerType !== 'mouse' || !finePointer()) return;
    const r = box.getBoundingClientRect();
    hand.x = e.clientX - r.left;
    hand.y = e.clientY - r.top;
    hand.on = true;
    hand.moved = performance.now();
    wake();
  }
  const leave = () => { hand.on = false; hand.x = hand.y = -1e4; wake(); };
  // The link covers the print, so the piece around both is what hears the pointer.
  piece.addEventListener('pointermove', move);
  piece.addEventListener('pointerleave', leave);

  return () => {
    fail();
    stop();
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
    const piece = art.current!.closest<HTMLElement>('.th-piece')!;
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
