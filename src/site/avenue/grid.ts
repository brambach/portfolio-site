/* The drawing behind the name: a street grid in thin ink. Long blocks run between the avenues, the avenues sit on the
   page's own columns, and one older street cuts across the lot on a diagonal, the way one does through the grid it
   predates. Nothing is labeled. It draws itself in once (avenues down, streets across, then the diagonal), then holds
   still, and a soft light moves over it: it follows the pointer on a computer, and when there's no pointer it drifts
   up the diagonal like traffic.

   Two canvases with the same lines: a faint one, and a darker one shown only through a round mask where the light is
   (avenue.css). The masks move; the canvases are only drawn while the lines draw in and when the size changes. */

import { clamp, out, reduced } from './feel';

export type Grid = { destroy: () => void; relayout: () => void };

const TAN = Math.tan((29 * Math.PI) / 180);

type Line = { x1: number; y1: number; x2: number; y2: number; at: number; dur: number; w: number; a: number };

/** Where the diagonal has to pass, in the drawing's own pixels. */
export type Anchor = () => { x: number; y: number } | null;

function layout(w: number, h: number, pad: number, at: { x: number; y: number } | null) {
  const lines: Line[] = [];
  // Avenues on every other column of the twelve, carried out past the margins at the same spacing.
  const span = (w - pad * 2) / (w < 700 ? 3 : 6);
  const first = pad - Math.ceil(pad / span) * span;
  let i = 0;
  for (let x = first; x <= w + 1; x += span, i++) {
    lines.push({ x1: x, y1: 0, x2: x, y2: h, at: 0.05 + i * 0.07, dur: 1.15, w: 1, a: 1.25 });
  }
  // Streets: short blocks, about three and a half to the long one.
  const street = span / 3.6;
  let j = 0;
  for (let y = street * 0.55; y <= h; y += street, j++) {
    // Every fifth street is a wide one, a touch darker.
    const wide = j % 5 === 2;
    lines.push({ x1: 0, y1: y, x2: w, y2: y, at: 0.3 + j * 0.035, dur: 1.05, w: 1, a: wide ? 1.15 : 0.7 });
  }
  // The diagonal: 29 degrees off the avenues, in at the bottom and out at the top, through the anchor when there is one.
  const xb = at ? at.x + (h - at.y) * TAN : w * (w < 700 ? 1.02 : 0.93);
  lines.push({ x1: xb, y1: h, x2: xb - h * TAN, y2: 0, at: 1.05, dur: 1.25, w: 1.4, a: 2.6 });
  return { lines, xb };
}

export function mountGrid(host: HTMLElement, anchor?: Anchor): Grid {
  const base = document.createElement('canvas'), lit = document.createElement('canvas');
  base.className = 'av-grid-base';
  lit.className = 'av-grid-lit';
  host.append(base, lit);
  const still = reduced();
  let w = 0, h = 0, dpr = 1, lines: Line[] = [], xb = 0, start = 0, raf = 0, alive = true;
  let ink = '17, 17, 17';

  const draw = (t: number) => {
    for (const [c, alpha] of [[base, 0.075], [lit, 0.34]] as const) {
      const g = c.getContext('2d');
      if (!g) continue;
      g.setTransform(dpr, 0, 0, dpr, 0, 0);
      g.clearRect(0, 0, w, h);
      for (const l of lines) {
        const p = still ? 1 : out(clamp((t - l.at) / l.dur));
        if (p <= 0) continue;
        g.strokeStyle = `rgba(${ink}, ${Math.min(1, alpha * l.a)})`;
        g.lineWidth = l.w;
        g.beginPath();
        // Crisp one pixel lines: sit them on the half pixel.
        const sx = l.x1 === l.x2 ? Math.round(l.x1 * dpr) / dpr + 0.5 / dpr : l.x1;
        const sy = l.y1 === l.y2 ? Math.round(l.y1 * dpr) / dpr + 0.5 / dpr : l.y1;
        const ex = l.x1 === l.x2 ? sx : l.x1 + (l.x2 - l.x1) * p;
        const ey = l.y1 === l.y2 ? sy : l.y1 + (l.y2 - l.y1) * p;
        g.moveTo(sx, sy);
        g.lineTo(ex, ey);
        g.stroke();
      }
    }
  };

  const size = () => {
    const r = host.getBoundingClientRect();
    w = Math.max(1, Math.round(r.width)); h = Math.max(1, Math.round(r.height));
    dpr = Math.min(2, window.devicePixelRatio || 1);
    for (const c of [base, lit]) { c.width = Math.round(w * dpr); c.height = Math.round(h * dpr); }
    const pad = parseFloat(getComputedStyle(host).getPropertyValue('--pad')) || 24;
    ink = getComputedStyle(host).getPropertyValue('--grid-ink').trim() || ink;
    ({ lines, xb } = layout(w, h, pad, anchor?.() ?? null));
  };

  // Drawing in.
  const frame = (now: number) => {
    raf = 0;
    if (!alive) return;
    const t = (now - start) / 1000;
    draw(t);
    if (t < 2.4) raf = requestAnimationFrame(frame);
  };

  // The light: where the pointer is, or gliding up the diagonal when there isn't one.
  let px = -1, py = -1, lx = 0, ly = 0, seen = false, lastMove = 0, glide = 0, lraf = 0;
  const light = (now: number) => {
    lraf = 0;
    if (!alive) return;
    const idle = now - lastMove > 2600 || px < 0;
    let tx: number, ty: number;
    if (idle) {
      // Up the diagonal from the bottom, a pass every fourteen seconds.
      glide = (now / 14000) % 1;
      ty = h * (1.1 - glide * 1.25);
      tx = xb - (h - ty) * TAN;
    } else { tx = px; ty = py; }
    if (!seen) { lx = tx; ly = ty; seen = true; }
    const k = idle ? 0.04 : 0.14;
    lx += (tx - lx) * k; ly += (ty - ly) * k;
    host.style.setProperty('--gx', `${lx.toFixed(1)}px`);
    host.style.setProperty('--gy', `${ly.toFixed(1)}px`);
    if (!document.hidden && visible) lraf = requestAnimationFrame(light);
  };
  let visible = true;
  const io = typeof IntersectionObserver === 'function' ? new IntersectionObserver(([e]) => {
    visible = e.isIntersecting;
    if (visible && !lraf && !still) lraf = requestAnimationFrame(light);
  }) : null;
  io?.observe(host);

  const move = (e: PointerEvent) => {
    if (e.pointerType !== 'mouse' && e.pointerType !== 'pen') return;
    const r = host.getBoundingClientRect();
    px = e.clientX - r.left; py = e.clientY - r.top;
    lastMove = performance.now();
  };
  const leave = () => { px = -1; };
  const vis = () => { if (!document.hidden && !lraf && !still) lraf = requestAnimationFrame(light); };

  size();
  if (still) draw(99);
  else { start = performance.now(); raf = requestAnimationFrame(frame); lraf = requestAnimationFrame(light); }
  host.classList.add('on');

  const ro = new ResizeObserver(() => {
    const r = host.getBoundingClientRect();
    if (Math.round(r.width) === w && Math.abs(Math.round(r.height) - h) < 2) return;
    size();
    if (!raf) draw(99);
  });
  ro.observe(host);
  // The anchor moves once the name's face arrives and the name is fitted to it.
  void document.fonts?.ready.then(() => { if (!alive) return; size(); if (!raf) draw(99); });
  addEventListener('pointermove', move, { passive: true });
  document.documentElement.addEventListener('pointerleave', leave);
  document.addEventListener('visibilitychange', vis);

  return {
    relayout() { if (!alive) return; size(); if (!raf) draw(99); },
    destroy() {
      alive = false;
      cancelAnimationFrame(raf); cancelAnimationFrame(lraf);
      ro.disconnect(); io?.disconnect();
      removeEventListener('pointermove', move);
      document.documentElement.removeEventListener('pointerleave', leave);
      document.removeEventListener('visibilitychange', vis);
      base.remove(); lit.remove();
      host.classList.remove('on');
    },
  };
}
