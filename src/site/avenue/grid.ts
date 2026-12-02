/* The drawing behind the name: a street grid in thin ink. Long blocks run between the avenues, the avenues sit on the
   page's own columns, and one older street cuts across the lot on a diagonal, the way one does through the grid it
   predates. Nothing is labeled. It draws itself in once (avenues down, streets across, then the diagonal), then holds
   still, and a soft light moves over it: it follows the pointer on a computer, and when there's no pointer it drifts
   up the diagonal like traffic.

   Every line is its own hairline element that grows from its start with a transform, so the drawing in costs the
   browser nothing but compositing: no frame repaints anything. The light is the same lines a shade darker, seen
   through a round window. The window moves and the lines inside it move the other way by the same amount, so they
   stay put under it; both are transforms, so the light moves without a repaint too. On a phone the drift is handed to
   the browser as one animation and the page's own thread does nothing at all.

   On a computer, a small ring sits on the street corner nearest the pointer, with where that corner is in the
   drawing, the way a design tool reads out a position. It snaps from corner to corner on the detent spring. */

import { finePointer, reduced } from './feel';
import { Motion } from './spring';

export type Grid = { destroy: () => void; relayout: () => void };

/** Where the avenues and streets fall: avenues at `first + i * span`, streets at `y0 + j * street`. */
export type Streets = { span: number; first: number; street: number; y0: number };

/** The corner nearest a point, and which avenue and street it's on. */
export function nearest(g: Streets, x: number, y: number) {
  const i = Math.round((x - g.first) / g.span), j = Math.max(0, Math.round((y - g.y0) / g.street));
  return { x: g.first + i * g.span, y: g.y0 + j * g.street, i, j };
}

const TAN = Math.tan((29 * Math.PI) / 180);
/** The light's radius, in pixels. */
const R = 260;
/** One pass of the drift up the diagonal, in milliseconds. */
const PASS = 14000;

type Line = { x1: number; y1: number; x2: number; y2: number; at: number; dur: number; w: number; a: number };

/** Where the diagonal has to pass, in the drawing's own pixels. */
export type Anchor = () => { x: number; y: number } | null;

export function streets(w: number, pad: number): Streets {
  // Avenues on every other column of the twelve, carried out past the margins at the same spacing.
  const span = (w - pad * 2) / (w < 700 ? 3 : 6);
  // Streets: short blocks, about three and a half to the long one.
  const street = span / 3.6;
  return { span, first: pad - Math.ceil(pad / span) * span, street, y0: street * 0.55 };
}

function layout(w: number, h: number, pad: number, at: { x: number; y: number } | null) {
  const lines: Line[] = [];
  const g = streets(w, pad), { span, street } = g;
  let i = 0;
  for (let x = g.first; x <= w + 1; x += span, i++) {
    lines.push({ x1: x, y1: 0, x2: x, y2: h, at: 0.05 + i * 0.07, dur: 1.15, w: 1, a: 1.25 });
  }
  let j = 0;
  for (let y = g.y0; y <= h; y += street, j++) {
    // Every fifth street is a wide one, a touch darker.
    const wide = j % 5 === 2;
    lines.push({ x1: 0, y1: y, x2: w, y2: y, at: 0.3 + j * 0.035, dur: 1.05, w: 1, a: wide ? 1.15 : 0.7 });
  }
  // The diagonal: 29 degrees off the avenues, in at the bottom and out at the top, through the anchor when there is one.
  const xb = at ? at.x + (h - at.y) * TAN : w * (w < 700 ? 1.02 : 0.93);
  lines.push({ x1: xb, y1: h, x2: xb - h * TAN, y2: 0, at: 1.05, dur: 1.25, w: 1.4, a: 2.6 });
  return { lines, xb, g };
}

/** Where the drift has the light at a point `g` (0 to 1) of its pass: in below the bottom, out above the top. */
const glideAt = (g: number, h: number, xb: number) => {
  const y = h * (1.1 - g * 1.25);
  return { x: xb - (h - y) * TAN, y };
};

const px = (n: number) => `${n.toFixed(2)}px`;

export function mountGrid(host: HTMLElement, anchor?: Anchor): Grid {
  const base = document.createElement('div'), spot = document.createElement('div'), lit = document.createElement('div');
  base.className = 'av-grid-base';
  spot.className = 'av-grid-spot';
  lit.className = 'av-grid-lit';
  spot.append(lit);
  host.append(base, spot);
  const still = reduced(), fine = finePointer();
  if (still) host.classList.add('still');
  let w = 0, h = 0, xb = 0, alive = true, g: Streets = { span: 1, first: 0, street: 1, y0: 0 };
  const born = performance.now();

  /** One hairline. With `grow` it draws in, picking up wherever the drawing in has got to by `t` seconds; the light's
   *  copies are already drawn. */
  const hairline = (l: Line, grow: boolean, t: number, dpr: number) => {
    const el = document.createElement('i');
    const s = el.style;
    s.setProperty('--a', String(l.a));
    const snap = (v: number) => Math.round(v * dpr) / dpr;
    if (l.x1 === l.x2) {
      el.className = 'v';
      s.left = px(snap(l.x1));
    } else if (l.y1 === l.y2) {
      el.className = 'h';
      s.top = px(snap(l.y1));
    } else {
      // The diagonal: laid along the x axis from its start, then turned to its angle.
      const dx = l.x2 - l.x1, dy = l.y2 - l.y1;
      el.className = 'd';
      s.left = px(l.x1); s.top = px(l.y1 - l.w / 2);
      s.width = px(Math.hypot(dx, dy)); s.height = px(l.w);
      s.setProperty('--r', `${Math.atan2(dy, dx).toFixed(5)}rad`);
    }
    if (grow) { s.animationDelay = `${(l.at - t).toFixed(3)}s`; s.animationDuration = `${l.dur.toFixed(3)}s`; }
    return el;
  };

  const build = () => {
    const r = host.getBoundingClientRect();
    w = Math.max(1, Math.round(r.width)); h = Math.max(1, Math.round(r.height));
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const pad = parseFloat(getComputedStyle(host).getPropertyValue('--pad')) || 24;
    let lines: Line[];
    ({ lines, xb, g } = layout(w, h, pad, anchor?.() ?? null));
    // A rebuild while it's still drawing in (the name's face arriving, say) carries on from the same moment.
    const t = (performance.now() - born) / 1000, grow = !still && t < 2.6;
    base.replaceChildren(...lines.map(l => hairline(l, grow, t, dpr)));
    lit.replaceChildren(...lines.map(l => hairline(l, false, 0, dpr)));
    lit.style.width = `${w}px`; lit.style.height = `${h}px`;
    base.classList.toggle('grow', grow);
    if (!still && !fine) drift();
  };

  /* The light. */
  let lx = 0, ly = 0, seen = false;
  const place = (x: number, y: number) => {
    spot.style.transform = `translate3d(${px(x - R)}, ${px(y - R)}, 0)`;
    lit.style.transform = `translate3d(${px(R - x)}, ${px(R - y)}, 0)`;
  };

  // No pointer: the drift is two endless linear animations, the window up the diagonal and the lines down it, started
  // together so they stay locked. The browser runs them off the page's thread.
  let anims: Animation[] = [];
  const drift = () => {
    anims.forEach(a => a.cancel());
    anims = [];
    if (typeof spot.animate !== 'function') return;
    const a = glideAt(0, h, xb), b = glideAt(1, h, xb);
    const opts: KeyframeAnimationOptions = { duration: PASS, iterations: Infinity, easing: 'linear' };
    const t = (x: number, y: number, s: number) => `translate3d(${px(s * (x - R))}, ${px(s * (y - R))}, 0)`;
    anims = [
      spot.animate([{ transform: t(a.x, a.y, 1) }, { transform: t(b.x, b.y, 1) }], opts),
      lit.animate([{ transform: t(a.x, a.y, -1) }, { transform: t(b.x, b.y, -1) }], opts),
    ];
    // Both at the same point of the pass, picked up from the clock so a rebuild doesn't send the light back to the start.
    const at = (performance.now() % PASS);
    anims.forEach(an => { an.currentTime = at; });
  };

  // A pointer: the light eases after it, and back onto the diagonal a while after it stops.
  let mx = -1, my = -1, lastMove = -1e9, raf = 0, visible = true;
  const follow = (now: number) => {
    raf = 0;
    if (!alive) return;
    const idle = now - lastMove > 2600 || mx < 0;
    const t = idle ? glideAt((now / PASS) % 1, h, xb) : { x: mx, y: my };
    if (!seen) { lx = t.x; ly = t.y; seen = true; }
    const k = idle ? 0.04 : 0.14;
    lx += (t.x - lx) * k; ly += (t.y - ly) * k;
    place(lx, ly);
    if (!document.hidden && visible) raf = requestAnimationFrame(follow);
  };
  const kick = () => { if (alive && fine && !still && !raf && visible && !document.hidden) raf = requestAnimationFrame(follow); };
  const io = typeof IntersectionObserver === 'function' ? new IntersectionObserver(([e]) => {
    visible = e.isIntersecting;
    if (visible) kick();
    // Off screen, the drift pauses too, so a phone isn't compositing a light nobody can see.
    anims.forEach(a => (visible ? a.play() : a.pause()));
  }) : null;
  io?.observe(host);

  const move = (e: PointerEvent) => {
    if (e.pointerType !== 'mouse' && e.pointerType !== 'pen') return;
    const r = host.getBoundingClientRect();
    mx = e.clientX - r.left; my = e.clientY - r.top;
    lastMove = performance.now();
    kick();
  };
  const leave = () => { mx = -1; };

  /* The ring on the nearest corner. */
  const ring = document.createElement('div');
  ring.className = 'av-coord';
  ring.setAttribute('aria-hidden', 'true');
  const label = document.createElement('span');
  ring.append(document.createElement('i'), label);
  let rx = 0, ry = 0, corner = '', shown = false;
  const write = () => { ring.style.transform = `translate3d(${px(rx)}, ${px(ry)}, 0)`; };
  const ringX = new Motion(0, 'detent', v => { rx = v; write(); }), ringY = new Motion(0, 'detent', v => { ry = v; write(); });
  const aim = (e: PointerEvent) => {
    if (e.pointerType !== 'mouse' && e.pointerType !== 'pen') return;
    const r = host.getBoundingClientRect(), x = e.clientX - r.left, y = e.clientY - r.top;
    // Out of the way of anything to read or press: the list, the line, the links, the sandbox.
    const busy = !!(e.target as Element | null)?.closest?.('a, button, [role="slider"], .av-cover ol, .av-tune-panel');
    const inside = !busy && x >= 0 && y >= 0 && x <= r.width && y <= r.height && e.clientY > 0;
    if (inside !== shown) {
      shown = inside;
      ring.classList.toggle('on', inside);
      // It appears on the corner, not travelling from the last one it was on.
      if (inside) corner = '';
    }
    if (!inside) return;
    const c = nearest(g, x, y), key = `${c.i},${c.j}`;
    if (key === corner) return;
    const fresh = !corner;
    corner = key;
    label.textContent = `${Math.round(c.x)}, ${Math.round(c.y)}`;
    if (fresh) { ringX.jump(c.x); ringY.jump(c.y); } else { ringX.to(c.x); ringY.to(c.y); }
  };
  const away = () => { shown = false; corner = ''; ring.classList.remove('on'); };

  build();
  host.classList.add('on');
  if (fine) {
    host.append(ring);
    addEventListener('pointermove', aim, { passive: true });
    document.documentElement.addEventListener('pointerleave', away);
  }

  const ro = new ResizeObserver(() => {
    const r = host.getBoundingClientRect();
    if (Math.round(r.width) === w && Math.abs(Math.round(r.height) - h) < 2) return;
    build();
  });
  ro.observe(host);
  // The anchor moves once the name's face arrives and the name is fitted to it.
  void document.fonts?.ready.then(() => { if (alive) build(); });
  if (fine && !still) {
    addEventListener('pointermove', move, { passive: true });
    document.documentElement.addEventListener('pointerleave', leave);
    document.addEventListener('visibilitychange', kick);
    kick();
  }

  return {
    relayout() { if (alive) build(); },
    destroy() {
      alive = false;
      cancelAnimationFrame(raf);
      anims.forEach(a => a.cancel());
      ro.disconnect(); io?.disconnect();
      removeEventListener('pointermove', move);
      removeEventListener('pointermove', aim);
      document.documentElement.removeEventListener('pointerleave', leave);
      document.documentElement.removeEventListener('pointerleave', away);
      ringX.stop(); ringY.stop(); ring.remove();
      document.removeEventListener('visibilitychange', kick);
      base.remove(); spot.remove();
      host.classList.remove('on', 'still');
    },
  };
}
