import { useEffect, useRef, type Dispatch, type SetStateAction } from 'react';
import { clamp, lerp, nudge, onScroll, soft } from '../avenue/feel';
import { trackFlight } from './soundscape';
import { impact } from './swing/pose';
import { splashBridge, landing } from './lake/impulse';
import { splashPoint } from './lake/scene';
import type { createFlight, Track } from './swing/flight';

export type BallFrame = (time:number, u:number, v:number) => void;

// The parameter is a distance down the page, in CSS pixels. Tangents are
// derivatives in those same units, shared by the two spans at each knot.
type Knot = { s:number; x:number; y:number; dx:number; dy:number };
const knot = (s:number,x:number,y:number):Knot => ({s,x,y,dx:0,dy:0});

function sample(path:Knot[], s:number, out:Float64Array, offset:number) {
  let i = 1;
  while (i < path.length-1 && path[i].s < s) i++;
  const a = path[i-1], b = path[i], length = b.s-a.s;
  const t = clamp((s-a.s)/length);
  const w = t*t*(3-2*t), left = t*(1-t)*(1-t)*length, right = -t*t*(1-t)*length;
  out[offset] = lerp(a.x,b.x,w) + left*a.dx + right*b.dx;
  out[offset+1] = lerp(a.y,b.y,w) + left*a.dy + right*b.dy;
}

// Harmonic means preserve the direction of each span. At a turning point
// the tangent of that coordinate is zero, so the curve can't overshoot.
function slope(a:number,b:number) {
  return a*b > 0 ? 2*a*b/(a+b) : 0;
}

function shape(path:Knot[]) {
  const [tee,apex] = path;
  tee.dx = 1.35*(apex.x-tee.x)/(apex.s-tee.s);
  tee.dy = 1.6*(apex.y-tee.y)/(apex.s-tee.s);
  for (let i=1;i<path.length-1;i++) {
    const a = path[i-1], p = path[i], b = path[i+1];
    p.dx = slope((p.x-a.x)/(p.s-a.s),(b.x-p.x)/(b.s-p.s));
    p.dy = slope((p.y-a.y)/(p.s-a.s),(b.y-p.y)/(b.s-p.s));
  }
  // Ease out of the apex into a steady glide relative to the moving page.
  path[2].dy = (path[3].y-path[2].y)/(path[3].s-path[2].s);
}

function follow(renderer: NonNullable<ReturnType<typeof createFlight>>, report: (callback: BallFrame) => void) {
  const stage = document.querySelector<HTMLElement>('.th-study')!;
  const motion = document.getElementById('motion');
  const frame = motion?.firstElementChild;
  const title = document.getElementById('th-motion');
  const work = document.getElementById('work')!;
  const grid = work.querySelector<HTMLElement>('.th-editions');
  const other = work.querySelector<HTMLElement>('.th-other');
  const prints = [...work.querySelectorAll<HTMLElement>('.th-edition')];
  const contact = document.getElementById('contact');
  const email = contact?.querySelector<HTMLElement>('.th-mail');
  const lake = document.querySelector<HTMLCanvasElement>('#contact .th-lake')!;
  const splash = splashBridge();
  const head = new Float64Array(2);
  const track: Track = {
    start:0, station:0, scroll:0,
    pointAt:(s,out,i) => sample(layout.path,s,out,i),
  };
  let swing = 0, u = .5, v = .9, teeU = u, teeV = v;
  let hit = -Infinity, landingSince: number | undefined;
  let dirty = true, replay = false, lastScroll = NaN;
  let layout: ReturnType<typeof measure>;

  function measure(scroll:number, vh:number, width:number) {
    const box = stage.getBoundingClientRect();
    const panel = frame?.getBoundingClientRect();
    const section = motion?.getBoundingClientRect();
    const pin = frame ? parseFloat(getComputedStyle(frame).top) || 0 : 0;
    const offset = panel ? pin-panel.top : 0;
    const top = box.top+offset;
    // Invert Benchmark's sticky timeline once, independently of its spring.
    const lead = .21*vh;
    const duration = section && panel ? section.height-panel.height+lead : vh;
    const start = section ? section.top+scroll-pin-lead+impact*duration : scroll;
    const end = Math.max(start+vh*1.5,document.documentElement.scrollHeight-vh);
    const boundary = work.getBoundingClientRect().top+scroll;
    const deck = grid?.getBoundingClientRect();
    const cardHeight = prints[0]?.getBoundingClientRect().height ?? 0;
    const hinge = prints.length ? parseFloat(getComputedStyle(prints[0]).top) : NaN;
    const margin = other?.getBoundingClientRect();
    const shore = lake?.getBoundingClientRect();
    const footer = (contact?.getBoundingClientRect().top ?? end-scroll)+scroll;
    const gutter = width-(deck?.right ?? width*.94);
    const rail = width-Math.min(56,(margin?.left ?? gutter)*.5);
    const lane = Math.min(rail,width-gutter+clamp(gutter*.34,12,58));
    const tee = knot(start,box.left+teeU*box.width,start+top+teeV*box.height);
    const rise = vh*(width < 900 ? .135 : .18);
    const clearance = width < 900 && title ? title.getBoundingClientRect().bottom+offset+42 : 0;
    const apex = knot(start+rise,lerp(tee.x,lane,width<900 ? .89 : .79),start+rise+Math.max(clearance,vh*.43));
    const glide = knot(start+rise+vh*.31,lane,apex.y+vh*.19);
    const archive = (margin?.top ?? end-scroll-vh*.7)+scroll;
    const turn = knot(Math.max(glide.s+1,archive-vh*.475),rail,archive);
    // Keep the entire shot to the right of the biography. On a phone the
    // last arc begins lower, clear of the two-line invitation and email.
    const descent = width < 900 && email
      ? email.getBoundingClientRect().bottom+scroll-vh*.09 : footer-vh*.36;
    const bend = clamp(descent-vh*.505,turn.s+1,end-1);
    const bank = knot(bend,rail,bend+vh*.505);
    const water = knot(end,width*landing.u,end+vh*.62);
    const path = [tee,apex,glide,turn,bank,water];
    shape(path);
    return {
      path,width,vh,box,top,start,end,duration,bank,water,shore,shoreTop:(shore?.top ?? 0)+scroll,
      away:boundary+top-pin+box.height-(panel?.height ?? 0), deck,hinge,cardHeight,
      first:(deck?.top ?? 0)+scroll, bottom:(deck?.bottom ?? 0)+scroll,
      stride:deck ? (deck.height-cardHeight)/Math.max(1,prints.length-1) : 0,
    };
  }

  // The lake camera projects the reflection as the view pushes in. Updating
  // just the endpoint leaves every earlier station and tangent unchanged.
  function aimAtWater() {
    const {bank,water,shore,shoreTop} = layout;
    const target = splashPoint.get(lake);
    if (shore) {
      water.x = shore.left+shore.width*(target?.x ?? landing.u);
      water.y = shoreTop+shore.height*(target?.y ?? .66);
    }
    const span = water.s-bank.s;
    water.dx = 2*(water.x-bank.x)/span;
    water.dy = Math.max(0,2*(water.y-bank.y)/span-bank.dy);
  }

  function clear(print:HTMLElement) {
    if (!print.style.getPropertyValue('--ball-glow')) return;
    for (const key of ['--ball-x','--ball-y','--ball-glow','--ball-nudge']) print.style.removeProperty(key);
  }
  function lightPrints(x:number,y:number,scroll:number) {
    const {deck,first,bottom,hinge,stride,cardHeight} = layout;
    if (!deck) return;
    // Sticky rows stack against one hinge and release at the grid's bottom.
    for (let i=0;i<prints.length;i++) {
      const row = first+i*stride-scroll;
      const top = Number.isFinite(hinge) ? Math.min(Math.max(row,hinge),bottom-cardHeight-scroll) : row;
      const fade = soft(1-Math.max(top-y,y-top-cardHeight,0)/160);
      const proximity = fade*soft(1-Math.max(0,x-deck.right-20)/184);
      if (!proximity) { clear(prints[i]); continue; }
      const style = prints[i].style;
      style.setProperty('--ball-glow',proximity.toFixed(3));
      style.setProperty('--ball-nudge',(proximity*clamp(1.3-(y-top)/cardHeight,.5,1)).toFixed(3));
      style.setProperty('--ball-x',clamp((x-deck.right)*.12,0,24).toFixed(1)+'px');
      style.setProperty('--ball-y',(y-top).toFixed(1)+'px');
    }
  }

  report((t,x,y) => {
    // The golfer hides its own ball on this very frame. Capture the tee
    // before the projected ball flies off the side of the golfer canvas.
    if (layout && swing < impact && t >= impact && scrollY < layout.away) {
      const {path,box,top,start,width,vh} = layout;
      const exact = t === impact || swing < impact-.06;
      teeU = exact ? x : u;
      teeV = exact ? y : v;
      const tee = path[0];
      tee.x = box.left+teeU*box.width;
      tee.y = start+top+teeV*box.height;
      path[1].x = lerp(tee.x,path[2].x,width<900 ? .89 : .79);
      shape(path);
      replay = scrollY < start-1;
      renderer.draw(width,vh,performance.now(),box.left+x*box.width,top+y*box.height,0,Infinity,true);
    }
    swing = t;
    u = x;
    v = y;
    nudge();
  });

  const invalidate = () => { dirty = true; nudge(); };
  const observer = window.ResizeObserver && new ResizeObserver(invalidate);
  for (const element of [motion,stage,grid,work,contact,lake]) if (element) observer?.observe(element);
  window.addEventListener('resize',invalidate);
  window.addEventListener('site:settle',invalidate);

  const stop = onScroll((scroll,vh) => {
    const now = performance.now(), width = innerWidth;
    const changed = dirty || lastScroll !== scroll;
    if (dirty || width !== layout.width || layout.vh !== vh) {
      layout = measure(scroll,vh,width);
      dirty = false;
    }
    lastScroll = scroll;
    const {path,start,end,duration,away} = layout;
    const launched = swing >= impact || scroll >= away;
    const cursor = clamp(scroll,start,end);
    let station = cursor;
    // During contact the golfer is pinned. Release its clock over only the
    // first part of the take. Once airborne, only native scroll sets position.
    if (launched && scroll < away) {
      const shown = start + Math.max(0,swing-impact)*duration;
      if (replay && scroll < start) station = shown;
      else {
        replay = false;
        const handoff = soft(Math.min((shown-start)/(.19*vh),1));
        station = lerp(Math.min(shown,cursor),cursor,handoff);
      }
    }
    if (station >= layout.bank.s) aimAtWater();
    track.start = start;
    track.station = station;
    track.scroll = station === cursor ? scroll : station;
    sample(path,station,head,0);
    const x = head[0], y = head[1]-track.scroll;
    const flight = clamp((station-start)/(end-start));
    return () => {
      if (changed) {
        lightPrints(x,y,scroll);
        if (flight < 1) trackFlight(launched ? flight : 0);
      }
      // A direct Contact jump can beat the lazy night camera. Keep the
      // impact together, with a bounded wait for the static fallback.
      if (flight >= 1) {
        landingSince ??= now;
        if (!splashPoint.get(lake)?.ready && now-landingSince < 450) {
          renderer.draw(width,vh,now,x,y,flight,Infinity,false);
          nudge();
          return;
        }
      } else {
        landingSince = undefined;
        hit = -Infinity;
      }
      if (splash(flight)) hit = now;
      const age = (now-hit)/850;
      renderer.draw(width,vh,now,x,y,flight,age,launched,track);
      if (age < 1) nudge();
    };
  });
  return () => {
    stop();
    observer?.disconnect();
    window.removeEventListener('resize',invalidate);
    window.removeEventListener('site:settle',invalidate);
    trackFlight(0);
    prints.forEach(clear);
  };
}

export default function BallFlight({ connect }: { connect: Dispatch<SetStateAction<BallFrame | undefined>> }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    if (!window.WebGL2RenderingContext || !window.matchMedia) return;
    const motion = matchMedia('(prefers-reduced-motion: reduce)');
    const element = canvas.current!;
    let dispose: (() => void) | undefined, version = 0;
    function stop() {
      ++version;
      dispose?.();
      dispose = undefined;
    }
    async function start() {
      stop();
      if (motion.matches) return;
      const current = version;
      const {createFlight} = await import('./swing/flight');
      if (current !== version) return;
      const renderer = createFlight(element);
      if (!renderer) return;
      const detach = follow(renderer, callback => connect(() => callback));
      dispose = () => {
        detach();
        connect(undefined);
        renderer.dispose();
      };
    }
    function lost(event:Event) {
      event.preventDefault();
      stop();
    }
    void start();
    motion.addEventListener('change',start);
    element.addEventListener('webglcontextlost',lost);
    element.addEventListener('webglcontextrestored',start);
    return () => {
      stop();
      motion.removeEventListener('change',start);
      element.removeEventListener('webglcontextlost',lost);
      element.removeEventListener('webglcontextrestored',start);
    };
  }, [connect]);
  return <canvas className="th-flight" ref={canvas} aria-hidden="true"/>;
}
