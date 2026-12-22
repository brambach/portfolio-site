import { useLayoutEffect, useRef, useState } from 'react';
import { clamp, finePointer, nudge, onScroll } from '../../avenue/feel';
import { leavePress, prints, takePress, type Print } from './press';

/* A sheet on its way through the press. The scroll turns the cylinder: a sheet comes in as bare colored paper with its
   lettering on it, the inks follow it up the screen, and the last one is down as it reaches the top. Scrolling back
   takes them off again. Once it's there it holds still, apart from what would move in the picture, at twelve frames a
   second. */

/** Prints that have had their moment this visit. Back from a project's page, they're simply done. */
const seen = new Set<Print>();
export type Act = 'on' | 'done' | undefined;

const FRAME = 1000 / 12;
/** How far past the bottom edge a squeegee goes before the sheet counts as dry, in CSS pixels. */
const DRY = 300;

function run(id: Print, row: HTMLElement, box: HTMLElement, canvas: HTMLCanvasElement, printed: () => void) {
  const ctx = canvas.getContext('2d', { alpha: false });
  const press = ctx && takePress();
  if (!ctx || !press) return;
  const bed = box.querySelector<HTMLElement>('.th-plate')!;
  const pulls = prints[id].pulls.length;
  const fronts = new Float32Array(pulls);
  const hand = { x: -1e4, y: -1e4 };
  let ready = false, over = false, done = false, dirty = true;
  let at = NaN, beat = -1, top = 0, height = 1, covered = 0, hinge = 0;
  let budget = 2_700_000, slow = 0, last = 0;
  let across = 1, down = 1, crop: [number, number, number, number] = [0, 0, 1, 1];
  box.dataset.press = 'wait';

  function fail() {
    if (over) return;
    over = true;
    delete box.dataset.press;
    printed();
  }
  const near = new IntersectionObserver(([entry]) => {
    if (!entry.isIntersecting) return;
    near.disconnect();
    press.load(id).then(() => { ready = dirty = true; nudge(); }, fail);
  }, { rootMargin: '170% 0px' });
  near.observe(row);

  function measure(vh: number) {
    // Whole pixels, rounded up, so the picture is never stretched to fit. The sheet trims what's over.
    const sheet = getComputedStyle(box), plate = getComputedStyle(bed);
    across = Math.ceil(parseFloat(sheet.width));
    down = Math.ceil(parseFloat(sheet.height));
    canvas.style.width = `${across}px`;
    canvas.style.height = `${down}px`;
    const wide = parseFloat(plate.width), tall = parseFloat(plate.height);
    crop = [-parseFloat(plate.left) / wide, -parseFloat(plate.top) / tall, across / wide, down / tall];
    const style = getComputedStyle(row);
    hinge = style.position === 'sticky' ? parseFloat(style.top) || 0 : vh * .2;
    const scale = Math.min(devicePixelRatio, 2, Math.sqrt(budget / Math.max(1, across * down)));
    const w = Math.round(across * scale), h = Math.round(down * scale);
    if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; }
  }

  const stop = onScroll((scroll, vh) => {
    if (over || !ready || document.hidden) return;
    const moved = dirty || scroll !== at;
    if (moved) {
      if (dirty) measure(vh);
      const rect = row.getBoundingClientRect();
      const next = row.nextElementSibling?.getBoundingClientRect();
      top = rect.top;
      height = rect.height;
      covered = next ? clamp((rect.bottom - next.top) / height) : 0;
      at = scroll;
      dirty = false;
    }
    if (top >= vh || top + height <= 0 || covered > .985 || !across) return;
    const now = performance.now(), tick = Math.floor(now / FRAME);
    if (!moved && tick === beat) return nudge;
    beat = tick;
    // While the inks are moving every frame counts. If they keep coming late, print a little softer.
    if (moved && now - last < 120) slow = slow * .9 + (now - last) * .1;
    last = now;
    if (slow > 27 && budget > 700_000) { budget *= .6; slow = 16; dirty = true; }
    const p = clamp((vh - top) / Math.max(1, vh - hinge) / .95);
    // They all set off together and all arrive together. The later ones hang back and then catch up.
    for (let k = 0; k < pulls; k++) fronts[k] = p ** (1.12 + 2.5 * k / (pulls - 1)) * (1 + DRY / down);
    const angle = .7 + .95 * top / vh + (hand.x > 0 ? .7 * (hand.x / across - .5) : 0);
    return () => {
      const ok = press.draw(ctx, id, {
        width: canvas.width, height: canvas.height, across, down, crop, fronts, done: p >= 1, time: tick * FRAME / 1000 % 1000,
        rake: [Math.cos(angle), Math.sin(angle)], hand: [hand.x, hand.y],
      });
      if (!ok) { fail(); return; }
      if (box.dataset.press !== 'on') box.dataset.press = 'on';
      if (p >= 1 && !done) { done = true; printed(); }
      nudge();
    };
  });

  const again = () => { dirty = true; nudge(); };
  const size = new ResizeObserver(again);
  size.observe(box);
  addEventListener('resize', again);
  addEventListener('site:settle', again);
  document.addEventListener('visibilitychange', again);
  function move(e: PointerEvent) {
    if (e.pointerType !== 'mouse' || !finePointer()) return;
    const r = box.getBoundingClientRect();
    hand.x = (e.clientX - r.left) * across / r.width;
    hand.y = (e.clientY - r.top) * down / r.height;
  }
  const leave = () => { hand.x = hand.y = -1e4; };
  box.addEventListener('pointermove', move);
  box.addEventListener('pointerleave', leave);

  return () => {
    over = true;
    stop();
    near.disconnect();
    size.disconnect();
    removeEventListener('resize', again);
    removeEventListener('site:settle', again);
    document.removeEventListener('visibilitychange', again);
    box.removeEventListener('pointermove', move);
    box.removeEventListener('pointerleave', leave);
    delete box.dataset.press;
    leavePress();
  };
}

/** Without WebGL, or with reduced motion, the finished picture is there from the start and nothing plays. */
export function useSheet(id: Print) {
  const art = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const [act, setAct] = useState<Act>(() => seen.has(id) ? 'done' : undefined);
  useLayoutEffect(() => {
    if (!window.matchMedia || !window.WebGL2RenderingContext || !window.createImageBitmap || !window.IntersectionObserver) {
      setAct('done');
      return;
    }
    const motion = matchMedia('(prefers-reduced-motion: reduce)');
    const row = art.current!.closest<HTMLElement>('.th-edition')!;
    const finish = () => {
      setAct(was => was ?? (seen.has(id) ? 'done' : 'on'));
      seen.add(id);
    };
    let stop: (() => void) | undefined;
    function start() {
      stop?.();
      stop = motion.matches ? undefined : run(id, row, art.current!, canvas.current!, finish);
      if (!stop) setAct('done');
    }
    start();
    motion.addEventListener?.('change', start);
    return () => {
      stop?.();
      motion.removeEventListener?.('change', start);
    };
  }, [id]);
  return { art, canvas, act };
}
