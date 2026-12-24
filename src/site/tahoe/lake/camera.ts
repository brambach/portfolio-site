import { clamp, finePointer, onScroll } from '../../avenue/feel';
import { SPRINGS } from '../../avenue/spring';
import { H, W } from './landscape';
import { scene, type Print } from './scene';
import { splash } from '../soundscape';

function axis() {
  const spring = SPRINGS.settle;
  let position = 0, velocity = 0;
  return (target: number, dt: number) => {
    // Bound the integration step even when a frame is delayed.
    const steps = Math.ceil(dt * 120);
    for (let i = 0; i < steps; i++) {
      velocity += ((target-position)*spring.stiffness - velocity*spring.damping) * dt/steps;
      position += velocity * dt/steps;
    }
    if (Math.abs(position-target) + Math.abs(velocity) < .001) {
      position = target;
      velocity = 0;
    }
    return position;
  };
}

export function mountLake(root: HTMLElement, canvas: HTMLCanvasElement, print: Print) {
  const ctx = canvas.getContext('2d', {alpha: false});
  if (!ctx) return;
  const lake = scene(ctx, print);
  const pan = axis(), tilt = axis();
  let x = 0, y = 0, clock = 0, last = 0, raf = 0;
  let width = 0, height = 0, left = 0, budget = 2_400_000, slow = 0;
  let visible = false;
  const view = {x:0,y:0,travel:0,left:0,rise:1};
  // At night you drive in as the footer comes up, and the moon clears the range as you get there.
  let arrived = print.night ? 0 : 1, shown = -1;
  const follow = print.night ? onScroll((_, vh) => {
    const top = root.getBoundingClientRect().top;
    return () => { arrived = clamp(1 - (top - vh*.06)/(vh*.94)); };
  }) : undefined;
  let trail = {x:0,y:0,at:0};
  let down: PointerEvent | null = null;

  function resize() {
    width = root.clientWidth;
    height = root.clientHeight;
    const w = canvas.clientWidth, h = canvas.clientHeight;
    const offset = canvas.getBoundingClientRect().left;
    left = Math.max(0, -offset * W/w);
    const scale = Math.min(2, devicePixelRatio, Math.sqrt(budget / Math.max(1,w*h)));
    const nextWidth = Math.round(w*scale), nextHeight = Math.round(h*scale);
    if (canvas.width === nextWidth && canvas.height === nextHeight) return;
    canvas.width = nextWidth;
    canvas.height = nextHeight;
    // Resizing clears the buffer. Redraw before this paint, even if paused.
    draw(0);
  }
  function move(e: PointerEvent) {
    if (!e.isPrimary || e.pointerType !== 'mouse' || !finePointer()) return;
    x = clamp(2*e.clientX/width - 1, -1, 1);
    y = clamp(2*(e.clientY-root.getBoundingClientRect().top)/height - 1, -1, 1);
    // At night a quick hand leaves separate rings, spaced and weighted the way the hero's are (shore.ts).
    const far = Math.hypot(e.clientX-trail.x,e.clientY-trail.y);
    if (print.night) {
      if (far < 26 || e.timeStamp-trail.at < 70) return;
      trail = {x:e.clientX,y:e.clientY,at:e.timeStamp};
    }
    const rect = canvas.getBoundingClientRect();
    lake.carve((e.clientX-rect.left)*W/rect.width,(e.clientY-rect.top)*H/rect.height,.024,clamp(far/260,.10,.26)*2.7);
  }
  function leave() {
    x = y = 0;
    down = null;
  }
  function press(e: PointerEvent) {
    if (e.isPrimary && e.button === 0 && !(e.target as HTMLElement).closest('button,a')) down = e;
  }
  function release(e: PointerEvent) {
    if (down && down.pointerId === e.pointerId && Math.hypot(down.clientX-e.clientX, down.clientY-e.clientY) < 9) {
      const rect = canvas.getBoundingClientRect();
      const u = (e.clientX-rect.left) / rect.width * W, v = (e.clientY-rect.top) / rect.height * H;
      if (lake.skip(u, v, clock)) splash();
    }
    down = null;
  }
  function frame(now: number) {
    const gap = last ? now-last : 16, dt = clamp(gap/1000, 0, .05);
    last = now;
    // If frames keep coming late, draw a little softer rather than a little slower.
    if (gap < 120) slow = slow*.95 + gap*.05;
    if (slow > 24 && budget > 700_000) { budget *= .65; slow = 0; resize(); }
    clock += dt;
    draw(dt);
    raf = requestAnimationFrame(frame);
  }
  function draw(dt: number) {
    view.x = pan(x,dt);
    view.y = tilt(y,dt);
    view.left = left;
    shown = shown < 0 || !dt ? arrived : shown + (arrived-shown)*(1-Math.exp(-dt*9));
    if (print.night) view.travel = .05 + .72*shown;
    view.rise = shown;
    lake.frame(clock,view);
  }
  function schedule() {
    cancelAnimationFrame(raf);
    last = slow = 0;
    if (visible && !document.hidden) raf = requestAnimationFrame(frame);
  }
  const size = new ResizeObserver(resize);
  size.observe(canvas);
  size.observe(root);
  const observer = new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting;
    schedule();
  });
  observer.observe(root);
  document.addEventListener('visibilitychange', schedule);
  root.addEventListener('pointermove', move);
  root.addEventListener('pointerdown', press);
  root.addEventListener('pointerup', release);
  root.addEventListener('pointerleave', leave);
  root.addEventListener('pointercancel', leave);
  resize();

  return () => {
    lake.dispose();
    follow?.();
    size.disconnect();
    observer.disconnect();
    document.removeEventListener('visibilitychange', schedule);
    root.removeEventListener('pointermove', move);
    root.removeEventListener('pointerdown', press);
    root.removeEventListener('pointerup', release);
    root.removeEventListener('pointerleave', leave);
    root.removeEventListener('pointercancel', leave);
    cancelAnimationFrame(raf);
  };
}
